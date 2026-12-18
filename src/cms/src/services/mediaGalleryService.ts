import { asc, desc, eq, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { blogPosts, cmsMediaAssets, cmsMediaCollections } from '../db/schema';
import {
  computeContentMetrics,
  stripHtmlToText,
} from '../../../shared/cmsContracts';
import { analyzeArticleSeo } from '../../../shared/cmsPluginContracts';
import { sanitizeArticleHtml, serializeBlogRow } from '../utils/htmlSanitizer';
import {
  NO_COLLECTION_FILTER,
  normalizeCatalogSlug,
  type CmsMediaAssetDto,
  type CmsMediaCollectionDto,
  type R2StorageStatsDto,
} from '../../../shared/mediaAndCatalogContracts';
import type {
  WatermarkCheckReport,
  WatermarkRemovalOptions,
} from '../../../utils/cms-watermark';
import { checkAndRemoveWatermarkFromBytes } from './watermarkService';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/avif',
  'image/svg+xml',
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function sanitizeFilenameSlug(raw: string): string {
  const base = String(raw || 'image')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'image';
}

function extensionForMime(mime: string): string {
  switch (mime.toLowerCase()) {
    case 'image/webp':
      return 'webp';
    case 'image/png':
      return 'png';
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/gif':
      return 'gif';
    case 'image/avif':
      return 'avif';
    case 'image/svg+xml':
      return 'svg';
    default:
      return 'webp';
  }
}

function decodeBase64ToBytes(rawBase64: string): {
  bytes: Uint8Array;
  inferredMime?: string;
} {
  const trimmed = rawBase64.trim();
  let inferredMime: string | undefined;
  let b64 = trimmed;
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    inferredMime = dataUrlMatch[1].toLowerCase();
    b64 = dataUrlMatch[2];
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, inferredMime };
}

function rowToCollectionDto(
  row: typeof cmsMediaCollections.$inferSelect,
  itemCount = 0
): CmsMediaCollectionDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    color: row.color || '#38bdf8',
    itemCount,
    sourceType:
      row.sourceType === 'mcp_agent'
        ? 'mcp_agent'
        : row.sourceType === 'app_builtin'
          ? 'app_builtin'
          : 'admin_ui',
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToMediaDto(
  row: typeof cmsMediaAssets.$inferSelect
): CmsMediaAssetDto {
  return {
    id: row.id,
    objectKey: row.objectKey,
    publicUrl: row.publicUrl,
    filename: row.filename,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    originalMimeType: row.originalMimeType,
    convertedToWebp: Boolean(row.convertedToWebp),
    byteSize: row.byteSize,
    originalByteSize: row.originalByteSize,
    width: row.width ?? null,
    height: row.height ?? null,
    altText: row.altText,
    caption: row.caption,
    tags: safeJsonArray(row.tagsJson),
    collectionId: row.collectionId ?? null,
    conversionMethod: row.conversionMethod || 'browser_webp',
    sourceType: row.sourceType === 'mcp_agent' ? 'mcp_agent' : 'admin_ui',
    uploadedBy: row.uploadedBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listMediaCollections(
  d1: D1Database | undefined
): Promise<{ collections: CmsMediaCollectionDto[]; uncategorizedCount: number }> {
  if (!d1) return { collections: [], uncategorizedCount: 0 };
  try {
    const db = drizzle(d1);
    const [colRows, assetRows] = await Promise.all([
      db
        .select()
        .from(cmsMediaCollections)
        .orderBy(asc(cmsMediaCollections.name)),
      db.select({ collectionId: cmsMediaAssets.collectionId }).from(cmsMediaAssets),
    ]);

    const counts = new Map<string, number>();
    let uncategorizedCount = 0;
    for (const a of assetRows) {
      if (a.collectionId) {
        counts.set(a.collectionId, (counts.get(a.collectionId) ?? 0) + 1);
      } else {
        uncategorizedCount += 1;
      }
    }

    return {
      collections: colRows.map((c) => rowToCollectionDto(c, counts.get(c.id) ?? 0)),
      uncategorizedCount,
    };
  } catch {
    return { collections: [], uncategorizedCount: 0 };
  }
}

export async function createMediaCollection(
  d1: D1Database,
  input: {
    name: string;
    slug?: string;
    description?: string;
    color?: string;
  },
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' = 'admin_ui'
): Promise<CmsMediaCollectionDto> {
  const name = input.name.trim().slice(0, 80);
  if (!name) throw new Error('Collection name is required.');
  const slug = normalizeCatalogSlug(input.slug?.trim() || name);
  if (!slug) throw new Error('Collection slug could not be derived.');
  const db = drizzle(d1);

  const existing = await db
    .select()
    .from(cmsMediaCollections)
    .where(eq(cmsMediaCollections.slug, slug))
    .limit(1);
  if (existing[0]) {
    throw new Error(`A media collection with slug "${slug}" already exists.`);
  }

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  await db.insert(cmsMediaCollections).values({
    id,
    slug,
    name,
    description: (input.description ?? '').trim().slice(0, 300),
    color: /^#[0-9a-f]{6}$/i.test((input.color ?? '').trim())
      ? input.color!.trim()
      : '#38bdf8',
    sourceType,
    createdBy: actorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const rows = await db
    .select()
    .from(cmsMediaCollections)
    .where(eq(cmsMediaCollections.id, id))
    .limit(1);
  return rowToCollectionDto(rows[0], 0);
}

export async function updateMediaCollection(
  d1: D1Database,
  idOrSlug: string,
  patch: {
    name?: string;
    slug?: string;
    description?: string;
    color?: string;
  }
): Promise<CmsMediaCollectionDto | null> {
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(cmsMediaCollections)
    .where(
      or(
        eq(cmsMediaCollections.id, idOrSlug),
        eq(cmsMediaCollections.slug, idOrSlug)
      )
    )
    .limit(1);
  const current = rows[0];
  if (!current) return null;

  const nextName =
    patch.name !== undefined ? patch.name.trim().slice(0, 80) : current.name;
  if (!nextName) throw new Error('Collection name cannot be empty.');
  const nextSlug =
    patch.slug !== undefined
      ? normalizeCatalogSlug(patch.slug)
      : current.slug;
  if (!nextSlug) throw new Error('Invalid collection slug.');

  const nowIso = new Date().toISOString();
  await db
    .update(cmsMediaCollections)
    .set({
      name: nextName,
      slug: nextSlug,
      description:
        patch.description !== undefined
          ? patch.description.trim().slice(0, 300)
          : current.description,
      color:
        patch.color && /^#[0-9a-f]{6}$/i.test(patch.color.trim())
          ? patch.color.trim()
          : current.color,
      updatedAt: nowIso,
    })
    .where(eq(cmsMediaCollections.id, current.id));

  const updated = await db
    .select()
    .from(cmsMediaCollections)
    .where(eq(cmsMediaCollections.id, current.id))
    .limit(1);
  return rowToCollectionDto(updated[0], 0);
}

export async function deleteMediaCollection(
  d1: D1Database,
  idOrSlug: string
): Promise<boolean> {
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(cmsMediaCollections)
    .where(
      or(
        eq(cmsMediaCollections.id, idOrSlug),
        eq(cmsMediaCollections.slug, idOrSlug)
      )
    )
    .limit(1);
  if (!rows[0]) return false;
  await db
    .delete(cmsMediaCollections)
    .where(eq(cmsMediaCollections.id, rows[0].id));
  return true;
}

export interface UploadGalleryImageInput {
  bytes?: Uint8Array;
  base64Data?: string;
  sourceUrl?: string;
  filename: string;
  originalFilename?: string;
  mimeType?: string;
  originalMimeType?: string;
  convertedToWebp?: boolean;
  originalByteSize?: number;
  width?: number | null;
  height?: number | null;
  altText?: string;
  caption?: string;
  tags?: string[];
  collectionId?: string | null;
  conversionMethod?: string;
  sourceType?: 'admin_ui' | 'mcp_agent';
  skipWatermarkCheck?: boolean;
  clientWatermarkReport?: WatermarkCheckReport | null;
}

/**
 * Stores an uploaded or remote image in Cloudflare R2 block storage (`BUCKET`),
 * automatically running built-in AI watermark detection & replacement unless
 * skipped (e.g., already cleaned client-side via browser Canvas), and returns
 * both the D1 asset record and watermark inspection report.
 */
export async function uploadGalleryImageWithReport(
  d1: D1Database,
  bucket: R2Bucket | undefined,
  input: UploadGalleryImageInput,
  actorId: string | null
): Promise<{
  asset: CmsMediaAssetDto;
  watermarkReport: WatermarkCheckReport | null;
}> {
  if (!bucket) {
    throw new Error('Cloudflare R2 block storage (BUCKET) is not bound.');
  }

  let bytes: Uint8Array;
  let mimeType = (input.mimeType || '').toLowerCase();
  let originalMimeType = (
    input.originalMimeType ||
    mimeType ||
    'image/webp'
  ).toLowerCase();
  let convertedToWebp = Boolean(input.convertedToWebp);
  let originalByteSize = input.originalByteSize ?? 0;

  if (input.bytes && input.bytes.byteLength > 0) {
    bytes = input.bytes;
    if (!mimeType) mimeType = 'image/webp';
    if (!originalByteSize) originalByteSize = bytes.byteLength;
    if (mimeType === 'image/webp') convertedToWebp = true;
  } else if (input.base64Data) {
    const decoded = decodeBase64ToBytes(input.base64Data);
    bytes = decoded.bytes;
    mimeType = mimeType || decoded.inferredMime || 'image/png';
    originalMimeType = input.originalMimeType || mimeType;
    originalByteSize = input.originalByteSize || bytes.byteLength;
    if (mimeType === 'image/webp') convertedToWebp = true;
  } else if (input.sourceUrl) {
    const url = input.sourceUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      throw new Error('sourceUrl must be an http:// or https:// URL.');
    }
    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`Failed to fetch source image (${resp.status})`);
    }
    const contentType = (resp.headers.get('content-type') || 'image/webp')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const buf = new Uint8Array(await resp.arrayBuffer());
    bytes = buf;
    mimeType = contentType;
    originalMimeType = input.originalMimeType || contentType;
    originalByteSize = input.originalByteSize || buf.byteLength;
    convertedToWebp = contentType === 'image/webp';
  } else {
    throw new Error('Provide image bytes, base64Data, or sourceUrl.');
  }

  if (bytes.byteLength === 0) {
    throw new Error('Uploaded image is empty.');
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds maximum allowed size (10 MB).');
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw new Error(
      `Unsupported image MIME type "${mimeType}". Allowed: WebP, PNG, JPEG, GIF, AVIF, SVG.`
    );
  }

  let watermarkReport: WatermarkCheckReport | null =
    input.clientWatermarkReport ?? null;
  if (
    !input.skipWatermarkCheck &&
    (mimeType === 'image/png' ||
      mimeType === 'image/jpeg' ||
      mimeType === 'image/jpg' ||
      mimeType === 'image/webp')
  ) {
    const wm = await checkAndRemoveWatermarkFromBytes(bytes, {
      filename: input.originalFilename || input.filename || 'upload',
    });
    bytes = wm.bytes;
    watermarkReport = wm.report;
  }

  const id = crypto.randomUUID();
  const now = new Date();
  const isoNow = now.toISOString();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const slug = sanitizeFilenameSlug(
    input.filename || input.originalFilename || 'image'
  );
  const ext = extensionForMime(mimeType);
  const finalFilename = `${slug}-${id.slice(0, 8)}.${ext}`;
  const objectKey = `gallery/${yyyy}/${mm}/${finalFilename}`;
  const publicUrl = `/media/${objectKey}`;

  await bucket.put(objectKey, bytes, {
    httpMetadata: {
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      originalFilename:
        input.originalFilename || input.filename || finalFilename,
      convertedToWebp: convertedToWebp ? '1' : '0',
      sourceType: input.sourceType || 'admin_ui',
    },
  });

  const db = drizzle(d1);
  const cleanTags = (input.tags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 20);

  let resolvedCollectionId: string | null = null;
  if (input.collectionId?.trim()) {
    const colRows = await db
      .select({ id: cmsMediaCollections.id })
      .from(cmsMediaCollections)
      .where(
        or(
          eq(cmsMediaCollections.id, input.collectionId.trim()),
          eq(cmsMediaCollections.slug, input.collectionId.trim())
        )
      )
      .limit(1);
    resolvedCollectionId = colRows[0]?.id ?? null;
  }

  await db.insert(cmsMediaAssets).values({
    id,
    objectKey,
    publicUrl,
    filename: finalFilename,
    originalFilename: input.originalFilename || input.filename || finalFilename,
    mimeType,
    originalMimeType,
    convertedToWebp: convertedToWebp ? 1 : 0,
    byteSize: bytes.byteLength,
    originalByteSize: originalByteSize || bytes.byteLength,
    width: input.width ?? null,
    height: input.height ?? null,
    altText: (input.altText || '').trim().slice(0, 280),
    caption: (input.caption || '').trim().slice(0, 400),
    tagsJson: JSON.stringify(cleanTags),
    collectionId: resolvedCollectionId,
    conversionMethod:
      input.conversionMethod ||
      (convertedToWebp ? 'browser_webp' : 'passthrough'),
    sourceType: input.sourceType || 'admin_ui',
    uploadedBy: actorId,
    createdAt: isoNow,
    updatedAt: isoNow,
  });

  const created = await db
    .select()
    .from(cmsMediaAssets)
    .where(eq(cmsMediaAssets.id, id))
    .limit(1);
  return {
    asset: rowToMediaDto(created[0]),
    watermarkReport,
  };
}

export async function uploadGalleryImage(
  d1: D1Database,
  bucket: R2Bucket | undefined,
  input: UploadGalleryImageInput,
  actorId: string | null
): Promise<CmsMediaAssetDto> {
  const { asset } = await uploadGalleryImageWithReport(
    d1,
    bucket,
    input,
    actorId
  );
  return asset;
}

export async function replaceMediaAssetBytes(
  d1: D1Database,
  bucket: R2Bucket | undefined,
  idOrKey: string,
  bytes: Uint8Array,
  mimeType?: string
): Promise<CmsMediaAssetDto | null> {
  if (!bucket) {
    throw new Error('Cloudflare R2 block storage (BUCKET) is not bound.');
  }
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(cmsMediaAssets)
    .where(
      or(eq(cmsMediaAssets.id, idOrKey), eq(cmsMediaAssets.objectKey, idOrKey))
    )
    .limit(1);
  const existing = rows[0];
  if (!existing) return null;

  const finalMime = (mimeType || existing.mimeType || 'image/webp').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(finalMime)) {
    throw new Error(`Unsupported MIME type "${finalMime}"`);
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Replacement image must be between 1 byte and 10 MB.');
  }

  await bucket.put(existing.objectKey, bytes, {
    httpMetadata: {
      contentType: finalMime,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      originalFilename: existing.originalFilename,
      watermarkCleaned: '1',
    },
  });

  const nowIso = new Date().toISOString();
  await db
    .update(cmsMediaAssets)
    .set({
      mimeType: finalMime,
      byteSize: bytes.byteLength,
      updatedAt: nowIso,
    })
    .where(eq(cmsMediaAssets.id, existing.id));

  const next = await db
    .select()
    .from(cmsMediaAssets)
    .where(eq(cmsMediaAssets.id, existing.id))
    .limit(1);
  return next[0] ? rowToMediaDto(next[0]) : null;
}

export async function scanAndCleanMediaAsset(
  d1: D1Database,
  bucket: R2Bucket | undefined,
  idOrKey: string,
  options: WatermarkRemovalOptions = {}
): Promise<{ asset: CmsMediaAssetDto; report: WatermarkCheckReport }> {
  if (!bucket) {
    throw new Error('Cloudflare R2 block storage (BUCKET) is not bound.');
  }
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(cmsMediaAssets)
    .where(
      or(eq(cmsMediaAssets.id, idOrKey), eq(cmsMediaAssets.objectKey, idOrKey))
    )
    .limit(1);
  const row = rows[0];
  if (!row) {
    throw new Error(`Media asset "${idOrKey}" not found.`);
  }
  const obj = await bucket.get(row.objectKey);
  if (!obj) {
    throw new Error(`R2 object "${row.objectKey}" not found.`);
  }
  const sourceBytes = new Uint8Array(await obj.arrayBuffer());
  const { bytes: cleanedBytes, report } = await checkAndRemoveWatermarkFromBytes(
    sourceBytes,
    {
      ...options,
      filename: row.originalFilename || row.filename,
    }
  );

  if (report.replaced && !options.dryRun) {
    const updated = await replaceMediaAssetBytes(
      d1,
      bucket,
      row.id,
      cleanedBytes,
      row.mimeType
    );
    return { asset: updated ?? rowToMediaDto(row), report };
  }

  return { asset: rowToMediaDto(row), report };
}

export async function scanAndCleanAllMediaAssets(
  d1: D1Database,
  bucket: R2Bucket | undefined,
  options: WatermarkRemovalOptions & { limit?: number } = {}
): Promise<{
  scannedCount: number;
  watermarkedCount: number;
  replacedCount: number;
  items: Array<{
    id: string;
    filename: string;
    publicUrl: string;
    report: WatermarkCheckReport;
  }>;
}> {
  const assets = await listGalleryImages(d1, {
    limit: Math.min(200, Math.max(1, options.limit ?? 50)),
  });
  let scannedCount = 0;
  let watermarkedCount = 0;
  let replacedCount = 0;
  const items: Array<{
    id: string;
    filename: string;
    publicUrl: string;
    report: WatermarkCheckReport;
  }> = [];

  for (const asset of assets) {
    if (
      asset.mimeType !== 'image/png' &&
      asset.mimeType !== 'image/jpeg' &&
      asset.mimeType !== 'image/webp'
    ) {
      continue;
    }
    try {
      const { report } = await scanAndCleanMediaAsset(
        d1,
        bucket,
        asset.id,
        options
      );
      scannedCount += 1;
      if (report.watermarkDetected) watermarkedCount += 1;
      if (report.replaced) replacedCount += 1;
      items.push({
        id: asset.id,
        filename: asset.filename,
        publicUrl: asset.publicUrl,
        report,
      });
    } catch {
      // Skip unreadable objects gracefully during batch scans
    }
  }

  return { scannedCount, watermarkedCount, replacedCount, items };
}

export async function listGalleryImages(
  d1: D1Database | undefined,
  opts?: { search?: string; collectionId?: string; limit?: number }
): Promise<CmsMediaAssetDto[]> {
  if (!d1) return [];
  try {
    const db = drizzle(d1);
    const rows = await db
      .select()
      .from(cmsMediaAssets)
      .orderBy(desc(cmsMediaAssets.createdAt))
      .limit(opts?.limit ?? 150);

    const q = (opts?.search || '').trim().toLowerCase();
    const col = (opts?.collectionId || '').trim();
    return rows.map(rowToMediaDto).filter((item) => {
      if (col === NO_COLLECTION_FILTER) {
        if (item.collectionId) return false;
      } else if (col && col !== 'all') {
        if (item.collectionId !== col) return false;
      }
      if (!q) return true;
      return (
        item.filename.toLowerCase().includes(q) ||
        item.originalFilename.toLowerCase().includes(q) ||
        item.altText.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  } catch {
    return [];
  }
}

export async function updateGalleryImageMeta(
  d1: D1Database,
  idOrKey: string,
  patch: {
    altText?: string;
    caption?: string;
    tags?: string[];
    collectionId?: string | null;
  }
): Promise<CmsMediaAssetDto | null> {
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(cmsMediaAssets)
    .where(
      or(eq(cmsMediaAssets.id, idOrKey), eq(cmsMediaAssets.objectKey, idOrKey))
    )
    .limit(1);
  const existing = rows[0];
  if (!existing) return null;

  const updatedAt = new Date().toISOString();
  await db
    .update(cmsMediaAssets)
    .set({
      altText:
        patch.altText !== undefined
          ? patch.altText.trim().slice(0, 280)
          : existing.altText,
      caption:
        patch.caption !== undefined
          ? patch.caption.trim().slice(0, 400)
          : existing.caption,
      tagsJson:
        patch.tags !== undefined
          ? JSON.stringify(patch.tags.map((t) => t.trim()).filter(Boolean))
          : existing.tagsJson,
      collectionId:
        patch.collectionId !== undefined
          ? patch.collectionId?.trim() || null
          : existing.collectionId,
      updatedAt,
    })
    .where(eq(cmsMediaAssets.id, existing.id));

  const next = await db
    .select()
    .from(cmsMediaAssets)
    .where(eq(cmsMediaAssets.id, existing.id))
    .limit(1);
  return next[0] ? rowToMediaDto(next[0]) : null;
}

export async function deleteGalleryImage(
  d1: D1Database,
  bucket: R2Bucket | undefined,
  idOrKey: string
): Promise<boolean> {
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(cmsMediaAssets)
    .where(
      or(eq(cmsMediaAssets.id, idOrKey), eq(cmsMediaAssets.objectKey, idOrKey))
    )
    .limit(1);
  const row = rows[0];
  if (!row) return false;

  if (bucket) {
    await bucket.delete(row.objectKey).catch(() => {});
  }
  await db.delete(cmsMediaAssets).where(eq(cmsMediaAssets.id, row.id));
  return true;
}

export async function getR2StorageStats(
  d1: D1Database | undefined,
  bucket: R2Bucket | undefined
): Promise<R2StorageStatsDto> {
  if (!d1) {
    return {
      r2Bound: Boolean(bucket),
      totalAssets: 0,
      totalBytes: 0,
      totalOriginalBytes: 0,
      savedBytes: 0,
      webpCount: 0,
    };
  }
  try {
    const rows = await drizzle(d1)
      .select({
        byteSize: cmsMediaAssets.byteSize,
        originalByteSize: cmsMediaAssets.originalByteSize,
        convertedToWebp: cmsMediaAssets.convertedToWebp,
      })
      .from(cmsMediaAssets);
    let totalBytes = 0;
    let totalOriginalBytes = 0;
    let webpCount = 0;
    for (const r of rows) {
      totalBytes += Number(r.byteSize || 0);
      totalOriginalBytes += Number(r.originalByteSize || r.byteSize || 0);
      if (r.convertedToWebp) webpCount += 1;
    }
    return {
      r2Bound: Boolean(bucket),
      totalAssets: rows.length,
      totalBytes,
      totalOriginalBytes,
      savedBytes: Math.max(0, totalOriginalBytes - totalBytes),
      webpCount,
    };
  } catch {
    return {
      r2Bound: Boolean(bucket),
      totalAssets: 0,
      totalBytes: 0,
      totalOriginalBytes: 0,
      savedBytes: 0,
      webpCount: 0,
    };
  }
}

export async function insertImageIntoBlogPost(
  d1: D1Database,
  articleIdOrSlug: string,
  options: {
    imageIdOrKey?: string;
    imageUrl?: string;
    placement?: 'body' | 'cover';
    position?:
      | 'append'
      | 'prepend'
      | 'after_first_paragraph'
      | 'after_heading'
      | 'before_heading';
    headingMatch?: string;
    afterHeadingText?: string;
    altText?: string;
    caption?: string;
  }
) {
  const db = drizzle(d1);
  const articleRows = await db
    .select()
    .from(blogPosts)
    .where(
      or(eq(blogPosts.id, articleIdOrSlug), eq(blogPosts.slug, articleIdOrSlug))
    )
    .limit(1);
  const existing = articleRows[0];
  if (!existing) {
    throw new Error(`Article "${articleIdOrSlug}" not found.`);
  }

  let asset: CmsMediaAssetDto | null = null;
  let imageUrl = (options.imageUrl || '').trim();
  if (options.imageIdOrKey?.trim()) {
    const key = options.imageIdOrKey.trim();
    const assetRows = await db
      .select()
      .from(cmsMediaAssets)
      .where(or(eq(cmsMediaAssets.id, key), eq(cmsMediaAssets.objectKey, key)))
      .limit(1);
    if (!assetRows[0]) {
      throw new Error(`Media image "${key}" not found.`);
    }
    asset = rowToMediaDto(assetRows[0]);
    imageUrl = asset.publicUrl;
  }

  if (!imageUrl) {
    throw new Error('Provide image_id_or_key or image_url.');
  }
  if (
    !imageUrl.startsWith('/') &&
    !/^https?:\/\/[a-z0-9.-]+/i.test(imageUrl)
  ) {
    throw new Error('image_url must start with "/", "https://", or "http://".');
  }

  const rawAlt = (options.altText ?? asset?.altText ?? existing.title).trim();
  const escapedAlt = rawAlt
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const escapedUrl = imageUrl
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const caption = (options.caption ?? asset?.caption ?? '').trim();
  const nowIso = new Date().toISOString();

  if (options.placement === 'cover') {
    const seoTags = safeJsonArray(existing.seoTagsJson);
    const audit = analyzeArticleSeo({
      title: existing.title,
      slug: existing.slug,
      contentHtml: existing.contentHtml,
      coverImageUrl: imageUrl,
      coverImageAlt: rawAlt,
      seoTitle: existing.seoTitle || existing.title,
      seoDescription: existing.seoDescription || existing.excerpt,
      seoFocusKeyword: existing.seoFocusKeyword,
      seoTags,
      canonicalUrl: existing.canonicalUrl,
      ogTitle: existing.ogTitle || existing.seoTitle || existing.title,
    });
    const updated = {
      ...existing,
      coverImageUrl: imageUrl,
      coverImageAlt: rawAlt,
      seoScore: audit.score,
      updatedAt: nowIso,
    };
    await db
      .update(blogPosts)
      .set({
        coverImageUrl: imageUrl,
        coverImageAlt: rawAlt,
        seoScore: audit.score,
        updatedAt: nowIso,
      })
      .where(eq(blogPosts.id, existing.id));
    return { article: serializeBlogRow(updated), asset, imageUrl };
  }

  const escapedCaption = caption
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const capHtml = escapedCaption
    ? `<figcaption>${escapedCaption}</figcaption>`
    : '';
  const figureHtml = `<figure class="my-6"><img src="${escapedUrl}" alt="${escapedAlt}" loading="lazy" />${capHtml}</figure>`;
  const baseHtml = sanitizeArticleHtml(existing.contentHtml || '');

  let nextHtml = `${baseHtml}\n${figureHtml}`;
  const headingNeedle = (options.headingMatch ?? options.afterHeadingText ?? '')
    .trim()
    .toLowerCase();

  if (options.position === 'prepend') {
    nextHtml = `${figureHtml}\n${baseHtml}`;
  } else if (options.position === 'after_first_paragraph') {
    const idx = baseHtml.search(/<\/p>/i);
    if (idx >= 0) {
      nextHtml = `${baseHtml.slice(0, idx + 4)}\n${figureHtml}\n${baseHtml.slice(idx + 4)}`;
    }
  } else if (
    (options.position === 'before_heading' ||
      options.position === 'after_heading') &&
    headingNeedle
  ) {
    const headingRegex = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;
    while ((match = headingRegex.exec(baseHtml)) !== null) {
      if (stripHtmlToText(match[2]).toLowerCase().includes(headingNeedle)) {
        const splitAt =
          options.position === 'before_heading'
            ? match.index
            : match.index + match[0].length;
        nextHtml = `${baseHtml.slice(0, splitAt)}\n${figureHtml}\n${baseHtml.slice(splitAt)}`;
        break;
      }
    }
  }

  const metrics = computeContentMetrics(nextHtml);
  const seoTags = safeJsonArray(existing.seoTagsJson);
  const audit = analyzeArticleSeo({
    title: existing.title,
    slug: existing.slug,
    contentHtml: nextHtml,
    coverImageUrl: existing.coverImageUrl,
    coverImageAlt: existing.coverImageAlt,
    seoTitle: existing.seoTitle || existing.title,
    seoDescription: existing.seoDescription || existing.excerpt,
    seoFocusKeyword: existing.seoFocusKeyword,
    seoTags,
    canonicalUrl: existing.canonicalUrl,
    ogTitle: existing.ogTitle || existing.seoTitle || existing.title,
  });

  const updated = {
    ...existing,
    contentHtml: nextHtml,
    readingTimeMinutes: metrics.readingTimeMinutes,
    wordCount: metrics.wordCount,
    seoScore: audit.score,
    updatedAt: nowIso,
  };
  await db
    .update(blogPosts)
    .set({
      contentHtml: nextHtml,
      readingTimeMinutes: metrics.readingTimeMinutes,
      wordCount: metrics.wordCount,
      seoScore: audit.score,
      updatedAt: nowIso,
    })
    .where(eq(blogPosts.id, existing.id));

  return { article: serializeBlogRow(updated), asset, imageUrl };
}
