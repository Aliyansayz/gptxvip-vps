/**
 * Copied & adapted from remove-gptx/src/lib/metadataCleaner.ts.
 * Supports both raw Uint8Array bytes (Cloudflare Workers / Node) and File/Blob (Browser).
 */

import {
  inferBoxContainerFormat,
  inspectBoxContainerMetadata,
} from './metadata/formats/boxContainer';
import { isJpegBytes, inspectJpegMetadata } from './metadata/formats/jpeg';
import { isPngBytes, inspectPngMetadata } from './metadata/formats/png';
import { isWebpBytes, inspectWebpMetadata } from './metadata/formats/webp';
import {
  getLowerExtension,
  originalCleanResult,
  type CleanTargetMeta,
} from './metadata/binary';
import {
  createSignal,
  findAiMarkers,
  hasBlockingCleanWarning,
  toScanResult,
} from './metadata/markers';
import type {
  MetadataCleanResult,
  MetadataImageFormat,
  MetadataScanResult,
} from './types';
import {
  createParseContext,
  type MetadataParseOptions,
  type ParseContext,
} from './metadata/context';
import type { FormatInspection } from './metadata/inspection';

export async function scanImageMetadataBytes(
  bytes: Uint8Array,
  target: Partial<CleanTargetMeta> = {},
  options: MetadataParseOptions = {}
): Promise<MetadataScanResult> {
  const context = createParseContext(options);
  const { scan } = await inspectBytes(
    bytes,
    { fileName: target.fileName ?? 'image', mimeType: target.mimeType },
    context
  );
  context.checkpoint();
  return scan;
}

export async function cleanImageMetadataBytes(
  bytes: Uint8Array,
  target: Partial<CleanTargetMeta> = {},
  options: MetadataParseOptions = {}
): Promise<MetadataCleanResult> {
  const context = createParseContext(options);
  const meta: CleanTargetMeta = {
    fileName: target.fileName ?? 'image',
    mimeType: target.mimeType,
  };
  const inspection = await inspectBytes(bytes, meta, context);
  context.checkpoint();
  return inspection.apply(meta, context);
}

export async function scanImageMetadata(
  file: File,
  options: MetadataParseOptions = {}
): Promise<MetadataScanResult> {
  const context = createParseContext(options);
  context.checkpoint();
  const bytes = new Uint8Array(await file.arrayBuffer());
  context.checkpoint();
  const { scan } = await inspectBytes(
    bytes,
    { fileName: file.name, mimeType: file.type },
    context
  );
  context.checkpoint();
  return scan;
}

export async function cleanImageMetadata(
  file: File,
  options: MetadataParseOptions = {}
): Promise<MetadataCleanResult> {
  const context = createParseContext(options);
  context.checkpoint();
  const bytes = new Uint8Array(await file.arrayBuffer());
  context.checkpoint();
  const meta: CleanTargetMeta = { fileName: file.name, mimeType: file.type };
  const inspection = await inspectBytes(bytes, meta, context);
  context.checkpoint();
  return inspection.apply(meta, context);
}

export function canCleanMetadata(result: MetadataScanResult | null): boolean {
  return Boolean(
    result?.signals.some((signal) => signal.removable) &&
      !hasBlockingCleanWarning(result.warnings)
  );
}

function inspectBytes(
  bytes: Uint8Array,
  target: CleanTargetMeta,
  context: ParseContext
): Promise<FormatInspection> {
  const format = inferFormat(target, bytes);
  switch (format) {
    case 'png':
      return inspectPngMetadata(bytes, format, context);
    case 'jpeg':
      return inspectJpegMetadata(bytes, format, context);
    case 'webp':
      return inspectWebpMetadata(bytes, format, context);
    case 'avif':
    case 'heif':
    case 'jxl':
      return inspectBoxContainerMetadata(bytes, format, context);
    default:
      return Promise.resolve(inspectUnknown(bytes, format, context));
  }
}

async function inspectUnknown(
  bytes: Uint8Array,
  format: MetadataImageFormat,
  context: ParseContext
): Promise<FormatInspection> {
  const warnings: MetadataScanResult['warnings'] = [
    { code: 'unsupported-scan' },
  ];
  const markers = await findAiMarkers(bytes, context, warnings);
  const signals = markers.includes('C2PA UUID')
    ? [
        createSignal(
          'c2pa',
          'C2PA binary marker',
          'file bytes',
          'C2PA UUID',
          false
        ),
      ]
    : [];
  const textMarkers = markers.filter((marker) => marker !== 'C2PA UUID');
  if (textMarkers.length > 0) {
    signals.push(
      createSignal(
        'binary-marker',
        'Binary AI marker',
        'file bytes',
        textMarkers,
        false
      )
    );
  }
  return {
    scan: toScanResult(format, signals, warnings),
    apply(target, applyContext) {
      applyContext.checkpoint();
      return originalCleanResult(target, bytes, format, [
        ...warnings,
        { code: 'unsupported-clean' },
      ]);
    },
  };
}

function inferFormat(
  target: CleanTargetMeta,
  bytes: Uint8Array
): MetadataImageFormat {
  if (isPngBytes(bytes)) return 'png';
  if (isJpegBytes(bytes)) return 'jpeg';
  if (isWebpBytes(bytes)) return 'webp';

  const boxFormat = inferBoxContainerFormat(bytes);
  if (boxFormat) return boxFormat;

  const extension = getLowerExtension(target.fileName);
  const mime = (target.mimeType ?? '').toLowerCase();

  if (extension === 'jpg' || extension === 'jpeg' || mime === 'image/jpeg') {
    return 'jpeg';
  }
  if (extension === 'png' || mime === 'image/png') return 'png';
  if (extension === 'webp' || mime === 'image/webp') return 'webp';
  if (extension === 'avif' || mime === 'image/avif') return 'avif';
  if (
    extension === 'heif' ||
    extension === 'heic' ||
    mime === 'image/heif' ||
    mime === 'image/heic'
  ) {
    return 'heif';
  }
  if (extension === 'jxl' || mime === 'image/jxl') return 'jxl';
  return 'unknown';
}
