import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Crop,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  NO_COLLECTION_FILTER,
  type CmsMediaAssetDto,
  type CmsMediaCollectionDto,
  type R2StorageStatsDto,
} from '../../shared/mediaAndCatalogContracts';
import {
  convertImageFileToWebp,
  cropImageToWebpBlob,
} from '../../utils/imageToWebp';
import { checkAndCleanBrowserImageWatermark } from '../../utils/imageWatermarkUtility';
import type { WatermarkCheckReport } from '../../utils/cms-watermark';
import { cmsApiClient } from '../../services/cmsApiClient';

export interface AdminMediaGalleryPanelProps {
  onPickImage?: (asset: CmsMediaAssetDto) => void;
  compact?: boolean;
}

const CROP_PRESETS = [
  { label: '16:9 Landscape', ratio: 16 / 9, width: 1440 },
  { label: '4:3 Classic', ratio: 4 / 3, width: 1200 },
  { label: '1:1 Square', ratio: 1, width: 1080 },
  { label: '3:4 Portrait', ratio: 3 / 4, width: 1080 },
  { label: '9:16 Vertical', ratio: 9 / 16, width: 900 },
] as const;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminMediaGalleryPanel: React.FC<AdminMediaGalleryPanelProps> = ({
  onPickImage,
  compact = false,
}) => {
  const [assets, setAssets] = useState<CmsMediaAssetDto[]>([]);
  const [stats, setStats] = useState<R2StorageStatsDto | null>(null);
  const [collections, setCollections] = useState<CmsMediaCollectionDto[]>([]);
  const [uncategorizedCount, setUncategorizedCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('all');

  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [uploadCollectionId, setUploadCollectionId] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [remoteFilename, setRemoteFilename] = useState('imported-visual');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showCollectionForm, setShowCollectionForm] = useState(false);
  const [collectionNameDraft, setCollectionNameDraft] = useState('');
  const [collectionColorDraft, setCollectionColorDraft] = useState('#d8ff38');

  const [selectedAsset, setSelectedAsset] = useState<CmsMediaAssetDto | null>(
    null
  );
  const [editAlt, setEditAlt] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editCollectionId, setEditCollectionId] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const [cropOpen, setCropOpen] = useState(false);
  const [cropPresetIdx, setCropPresetIdx] = useState(0);
  const [cropFocusX, setCropFocusX] = useState(0.5);
  const [cropFocusY, setCropFocusY] = useState(0.5);
  const [cropping, setCropping] = useState(false);

  const [scanningWatermarks, setScanningWatermarks] = useState(false);
  const [cleaningSingle, setCleaningSingle] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [galleryRes, colRes] = await Promise.all([
        cmsApiClient.listMediaGallery(),
        cmsApiClient.listMediaCollections(),
      ]);
      setAssets(galleryRes.assets);
      setStats(galleryRes.stats);
      setCollections(colRes.collections);
      setUncategorizedCount(colRes.uncategorizedCount);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load R2 media gallery'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectAsset = (asset: CmsMediaAssetDto, openCrop = false) => {
    setSelectedAsset(asset);
    setEditAlt(asset.altText);
    setEditCaption(asset.caption);
    setEditTags(asset.tags.join(', '));
    setEditCollectionId(asset.collectionId ?? '');
    setCropOpen(openCrop);
  };

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (collectionFilter === NO_COLLECTION_FILTER) {
        if (a.collectionId) return false;
      } else if (collectionFilter !== 'all') {
        if (a.collectionId !== collectionFilter) return false;
      }
      if (!q) return true;
      return (
        a.filename.toLowerCase().includes(q) ||
        a.originalFilename.toLowerCase().includes(q) ||
        a.altText.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [assets, collectionFilter, search]);

  const scanAndReplaceAssetInBrowser = async (
    asset: CmsMediaAssetDto
  ): Promise<
    | { ok: true; asset: CmsMediaAssetDto; report: WatermarkCheckReport }
    | { ok: false; error: string }
  > => {
    try {
      const resp = await fetch(asset.publicUrl, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!resp.ok) {
        return {
          ok: false,
          error: `Could not fetch ${asset.filename} (${resp.status})`,
        };
      }
      const blob = await resp.blob();
      const sourceFile = new File([blob], asset.filename, {
        type: blob.type || asset.mimeType || 'image/webp',
      });
      const cleaned = await checkAndCleanBrowserImageWatermark(sourceFile);
      if (!cleaned.report.replaced) {
        return { ok: true, asset, report: cleaned.report };
      }

      const formData = new FormData();
      formData.append('file', cleaned.file, asset.filename);
      formData.append('mimeType', cleaned.file.type || asset.mimeType);
      formData.append('watermarkReport', JSON.stringify(cleaned.report));
      const res = await cmsApiClient.replaceMediaGalleryBytes(
        asset.id,
        formData
      );
      return {
        ok: true,
        asset: res.asset,
        report: res.watermarkReport ?? cleaned.report,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Watermark scan failed',
      };
    }
  };

  const handleScanAllWatermarks = async () => {
    if (assets.length === 0) {
      toast.info('No gallery images to scan yet.');
      return;
    }
    setScanningWatermarks(true);
    let scanned = 0;
    let replaced = 0;
    let errors = 0;
    try {
      for (const asset of assets) {
        if (asset.mimeType === 'image/svg+xml') continue;
        const res = await scanAndReplaceAssetInBrowser(asset);
        scanned += 1;
        if ('error' in res) {
          errors += 1;
        } else if (res.report.replaced) {
          replaced += 1;
          if (selectedAsset?.id === asset.id) {
            selectAsset(res.asset);
          }
        }
      }
      if (replaced > 0) await loadAll();
      const errNote = errors > 0 ? ` (${errors} failed)` : '';
      toast.success(
        replaced > 0
          ? `Scanned ${scanned} images: ${replaced} watermarked image(s) replaced${errNote}`
          : `Scanned ${scanned} images: all clean, no watermarks detected${errNote}`
      );
    } finally {
      setScanningWatermarks(false);
    }
  };

  const handleCleanSelectedWatermark = async () => {
    if (!selectedAsset) return;
    setCleaningSingle(true);
    try {
      const res = await scanAndReplaceAssetInBrowser(selectedAsset);
      if ('error' in res) {
        toast.error(res.error);
        return;
      }
      if (res.report.replaced) {
        await loadAll();
        selectAsset(res.asset);
        toast.success(
          `Replaced watermarked "${selectedAsset.originalFilename}" (${
            res.report.reasons.join(', ') || 'AI watermark'
          })`
        );
      } else {
        toast.success(`No watermark detected in "${selectedAsset.originalFilename}"`);
      }
    } finally {
      setCleaningSingle(false);
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let count = 0;
    let cleanedWmCount = 0;
    let savedBytes = 0;

    try {
      for (const file of Array.from(files)) {
        const wmChecked = await checkAndCleanBrowserImageWatermark(file);
        if (wmChecked.report.replaced) cleanedWmCount += 1;
        const converted = await convertImageFileToWebp(wmChecked.file, {
          quality: 0.86,
          maxDimension: 1920,
        });
        const formData = new FormData();
        formData.append('file', converted.blob, converted.filename);
        formData.append('filename', converted.filename);
        formData.append('originalFilename', converted.originalFilename);
        formData.append('mimeType', converted.mimeType);
        formData.append('originalMimeType', converted.originalMimeType);
        formData.append('convertedToWebp', converted.convertedToWebp ? '1' : '0');
        formData.append('originalByteSize', String(converted.originalByteSize));
        formData.append(
          'conversionMethod',
          converted.convertedToWebp ? 'browser_webp' : 'passthrough'
        );
        formData.append('skipWatermarkCheck', '1');
        formData.append('watermarkReport', JSON.stringify(wmChecked.report));
        if (converted.width) formData.append('width', String(converted.width));
        if (converted.height) formData.append('height', String(converted.height));
        formData.append(
          'altText',
          altText.trim() ||
            file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ')
        );
        formData.append('caption', caption.trim());
        formData.append('tags', tagsText.trim());
        if (uploadCollectionId) formData.append('collectionId', uploadCollectionId);

        const uploadRes = await cmsApiClient.uploadMediaGalleryForm(formData);
        if (!wmChecked.report.replaced && uploadRes.watermarkReport?.replaced) {
          cleanedWmCount += 1;
        }
        count += 1;
        if (converted.originalByteSize > converted.byteSize) {
          savedBytes += converted.originalByteSize - converted.byteSize;
        }
      }

      toast.success(
        `Uploaded ${count} asset${count > 1 ? 's' : ''} to Cloudflare R2${
          savedBytes > 0 ? ` (WebP saved ${formatBytes(savedBytes)})` : ''
        }${
          cleanedWmCount > 0
            ? ` · ${cleanedWmCount} watermarked image(s) auto-cleaned`
            : ''
        }`
      );
      setAltText('');
      setCaption('');
      setTagsText('');
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'R2 upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoteImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remoteUrl.trim()) {
      toast.error('Paste a valid https:// image URL');
      return;
    }
    setUploading(true);
    try {
      const importRes = await cmsApiClient.uploadMediaGalleryRemote({
        sourceUrl: remoteUrl.trim(),
        filename: remoteFilename.trim() || 'remote-image',
        altText: altText.trim(),
        caption: caption.trim(),
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        collectionId: uploadCollectionId || null,
      });
      setRemoteUrl('');
      toast.success(
        importRes.watermarkReport?.replaced
          ? 'Imported image to R2 · AI watermark automatically removed'
          : 'Imported image into Cloudflare R2'
      );
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Remote import failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectionNameDraft.trim()) return;
    try {
      const col = await cmsApiClient.createMediaCollection({
        name: collectionNameDraft.trim(),
        color: collectionColorDraft,
      });
      setCollections((prev) => [...prev, col]);
      setCollectionNameDraft('');
      setShowCollectionForm(false);
      toast.success(`Created collection "${col.name}"`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to create collection'
      );
    }
  };

  const handleSaveMeta = async () => {
    if (!selectedAsset) return;
    setSavingMeta(true);
    try {
      const updated = await cmsApiClient.updateMediaGalleryAsset(
        selectedAsset.id,
        {
          altText: editAlt.trim(),
          caption: editCaption.trim(),
          tags: editTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          collectionId: editCollectionId || null,
        }
      );
      setSelectedAsset(updated);
      setAssets((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      toast.success('Asset metadata updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleCropCopy = async () => {
    if (!selectedAsset) return;
    const preset = CROP_PRESETS[cropPresetIdx] ?? CROP_PRESETS[0];
    setCropping(true);
    try {
      const cropped = await cropImageToWebpBlob(selectedAsset.publicUrl, {
        aspectRatio: preset.ratio,
        focusX: cropFocusX,
        focusY: cropFocusY,
        maxWidth: preset.width,
      });
      const base = selectedAsset.filename.replace(/\.[^/.]+$/, '');
      const cropFilename = `${base}-${preset.width}w.webp`;
      const formData = new FormData();
      formData.append('file', cropped.blob, cropFilename);
      formData.append('filename', cropFilename);
      formData.append('originalFilename', selectedAsset.originalFilename);
      formData.append('mimeType', cropped.mimeType);
      formData.append('originalMimeType', selectedAsset.mimeType);
      formData.append('convertedToWebp', '1');
      formData.append('originalByteSize', String(selectedAsset.byteSize));
      formData.append('conversionMethod', 'browser_crop_webp');
      formData.append('width', String(cropped.width));
      formData.append('height', String(cropped.height));
      formData.append('altText', editAlt.trim() || selectedAsset.altText);
      formData.append('caption', editCaption.trim() || selectedAsset.caption);
      if (editCollectionId) formData.append('collectionId', editCollectionId);

      const { asset: newAsset } =
        await cmsApiClient.uploadMediaGalleryForm(formData);
      toast.success(`Saved cropped WebP (${cropped.width}x${cropped.height}) to R2`);
      setCropOpen(false);
      await loadAll();
      selectAsset(newAsset);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Crop failed');
    } finally {
      setCropping(false);
    }
  };

  const handleDeleteAsset = async (asset: CmsMediaAssetDto) => {
    try {
      await cmsApiClient.deleteMediaGalleryAsset(asset.id);
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      if (selectedAsset?.id === asset.id) setSelectedAsset(null);
      toast.success('Removed from Cloudflare R2 and D1');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
              <HardDrive className="h-3.5 w-3.5" />
              <span>Cloudflare R2 Block Storage + D1 Media Index</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">
              R2 Media Gallery &amp; WebP Studio
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2">
              <span className="text-zinc-400">R2 Status: </span>
              <span
                className={
                  stats?.r2Bound
                    ? 'font-bold text-emerald-400'
                    : 'font-bold text-amber-400'
                }
              >
                {stats?.r2Bound ? 'BUCKET Connected' : 'Local Dev Mode'}
              </span>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-zinc-200">
              {stats?.totalAssets ?? assets.length} assets ·{' '}
              {formatBytes(stats?.totalBytes ?? 0)}
              {(stats?.savedBytes ?? 0) > 0 && (
                <span className="ml-1 text-[#d8ff38]">
                  (-{formatBytes(stats?.savedBytes ?? 0)} WebP saved)
                </span>
              )}
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 font-mono text-[10px] font-bold uppercase text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Auto Watermark Removal Active</span>
            </div>
            <button
              type="button"
              disabled={scanningWatermarks || loading || assets.length === 0}
              onClick={() => void handleScanAllWatermarks()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#d8ff38]/40 bg-[#d8ff38]/10 px-3.5 text-xs font-bold text-[#d8ff38] hover:bg-[#d8ff38]/20 disabled:opacity-50 cursor-pointer"
            >
              {scanningWatermarks ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>
                {scanningWatermarks
                  ? 'Scanning Watermarks…'
                  : 'Scan & Clean Watermarks'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Upload + Remote Import Bar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="lg:col-span-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <UploadCloud className="h-4 w-4 text-[#d8ff38]" />
              <span>Upload Images (Auto-converted to WebP -&gt; Cloudflare R2)</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml"
              className="hidden"
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black hover:bg-[#e5ff6e] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5" />
              )}
              <span>Choose Files</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Alt text (accessibility & SEO)"
              className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            />
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            />
            <select
              value={uploadCollectionId}
              onChange={(e) => setUploadCollectionId(e.target.value)}
              className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            >
              <option value="">No collection</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <form
          onSubmit={handleRemoteImport}
          className="lg:col-span-2 flex flex-col justify-between gap-2 border-t border-zinc-800 pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
            <Link2 className="h-3.5 w-3.5 text-[#d8ff38]" />
            <span>Import Remote Image to R2</span>
          </div>
          <input
            type="url"
            value={remoteUrl}
            onChange={(e) => setRemoteUrl(e.target.value)}
            placeholder="https://example.com/photo.jpg"
            className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={remoteFilename}
              onChange={(e) => setRemoteFilename(e.target.value)}
              placeholder="Filename slug"
              className="min-h-[38px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            />
            <button
              type="submit"
              disabled={uploading}
              className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-xs font-bold text-[#d8ff38] hover:bg-zinc-800 cursor-pointer"
            >
              Import URL
            </button>
          </div>
        </form>
      </div>

      {/* Collections + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCollectionFilter('all')}
            className={`min-h-[34px] rounded-full px-3.5 text-xs font-bold cursor-pointer ${
              collectionFilter === 'all'
                ? 'bg-[#d8ff38] text-black'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300'
            }`}
          >
            All ({assets.length})
          </button>
          <button
            type="button"
            onClick={() => setCollectionFilter(NO_COLLECTION_FILTER)}
            className={`min-h-[34px] rounded-full px-3.5 text-xs font-bold cursor-pointer ${
              collectionFilter === NO_COLLECTION_FILTER
                ? 'bg-[#d8ff38] text-black'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300'
            }`}
          >
            Uncategorized ({uncategorizedCount})
          </button>
          {collections.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCollectionFilter(c.id)}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-bold cursor-pointer ${
                collectionFilter === c.id
                  ? 'bg-[#d8ff38] text-black'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300'
              }`}
            >
              {c.name} ({c.itemCount})
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowCollectionForm((v) => !v)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-dashed border-zinc-700 px-3 text-xs text-zinc-300 hover:border-[#d8ff38] cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>New Folder</span>
          </button>
        </div>

        <div className="relative min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filename, alt, tags…"
            className="min-h-[36px] w-full rounded-xl border border-zinc-800 bg-zinc-950 pl-9 pr-3 text-xs text-white"
          />
        </div>
      </div>

      {showCollectionForm && (
        <form
          onSubmit={handleCreateCollection}
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3"
        >
          <input
            type="text"
            value={collectionNameDraft}
            onChange={(e) => setCollectionNameDraft(e.target.value)}
            placeholder="Collection name (e.g. Prompt Catalog Previews)"
            className="min-h-[38px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
          />
          <input
            type="color"
            value={collectionColorDraft}
            onChange={(e) => setCollectionColorDraft(e.target.value)}
            className="h-[38px] w-12 rounded-xl border border-zinc-700 bg-zinc-950 p-1"
          />
          <button
            type="submit"
            className="min-h-[38px] rounded-xl bg-[#d8ff38] px-4 text-xs font-bold text-black cursor-pointer"
          >
            Create Folder
          </button>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading R2 assets…
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-950/60 p-10 text-center text-xs text-zinc-400 space-y-2">
          <ImageIcon className="mx-auto h-7 w-7 text-zinc-600" />
          <p>
            No R2 images match this view yet. Upload files above or import a
            remote URL directly into Cloudflare R2.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {filteredAssets.map((asset) => {
              const active = selectedAsset?.id === asset.id;
              return (
                <div
                  key={asset.id}
                  onClick={() => selectAsset(asset)}
                  className={`group overflow-hidden rounded-2xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#d8ff38] bg-[#d8ff38]/5'
                      : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-zinc-900 overflow-hidden">
                    <img
                      src={asset.publicUrl}
                      alt={asset.altText || asset.filename}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                    {asset.convertedToWebp && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-[#d8ff38]">
                        <Sparkles className="h-2.5 w-2.5" />
                        WebP
                      </span>
                    )}
                    {onPickImage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPickImage(asset);
                        }}
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-xl bg-[#d8ff38] px-2.5 py-1 text-[11px] font-bold text-black shadow-lg cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Use
                      </button>
                    )}
                  </div>
                  <div className="p-2.5 space-y-1">
                    <div className="truncate text-xs font-semibold text-white">
                      {asset.filename}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{formatBytes(asset.byteSize)}</span>
                      <span>
                        {asset.width && asset.height
                          ? `${asset.width}×${asset.height}`
                          : asset.mimeType.replace('image/', '')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inspector + Non-Destructive Crop Studio */}
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4 h-fit">
            {!selectedAsset ? (
              <p className="py-12 text-center text-xs text-zinc-500">
                Select any image thumbnail to edit metadata, copy its `/media/...` URL,
                or crop a non-destructive WebP variant.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    {selectedAsset.filename}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(selectedAsset.publicUrl);
                        toast.success(`Copied ${selectedAsset.publicUrl}`);
                      }}
                      className="rounded-lg border border-zinc-700 bg-zinc-950 p-1.5 text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                      title="Copy R2 URL"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCropOpen((v) => !v)}
                      className="rounded-lg border border-zinc-700 bg-zinc-950 p-1.5 text-[#d8ff38] hover:bg-zinc-800 cursor-pointer"
                      title="Crop & Save New WebP"
                    >
                      <Crop className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAsset(selectedAsset)}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      title="Delete from R2"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <img
                  src={selectedAsset.publicUrl}
                  alt={selectedAsset.altText || selectedAsset.filename}
                  className="max-h-48 w-full rounded-xl object-contain bg-zinc-950"
                />

                {cropOpen && (
                  <div className="rounded-2xl border border-[#d8ff38]/40 bg-zinc-950 p-3.5 space-y-3 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#d8ff38]">
                      <span>Non-Destructive WebP Crop Studio</span>
                      <button
                        type="button"
                        onClick={() => setCropOpen(false)}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <select
                      value={cropPresetIdx}
                      onChange={(e) => setCropPresetIdx(Number(e.target.value))}
                      className="min-h-[36px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 text-xs text-white"
                    >
                      {CROP_PRESETS.map((p, idx) => (
                        <option key={p.label} value={idx}>
                          {p.label} ({p.width}px)
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-zinc-400">
                        Focus X ({Math.round(cropFocusX * 100)}%)
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={cropFocusX}
                          onChange={(e) => setCropFocusX(Number(e.target.value))}
                          className="w-full accent-[#d8ff38]"
                        />
                      </label>
                      <label className="text-[11px] text-zinc-400">
                        Focus Y ({Math.round(cropFocusY * 100)}%)
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={cropFocusY}
                          onChange={(e) => setCropFocusY(Number(e.target.value))}
                          className="w-full accent-[#d8ff38]"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={cropping}
                      onClick={() => void handleCropCopy()}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#d8ff38] text-xs font-bold text-black cursor-pointer"
                    >
                      {cropping ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Crop className="h-3.5 w-3.5" />
                      )}
                      <span>Save Cropped Copy to R2</span>
                    </button>
                  </div>
                )}

                <div className="space-y-2.5 text-xs">
                  <input
                    type="text"
                    value={editAlt}
                    onChange={(e) => setEditAlt(e.target.value)}
                    placeholder="Alt text"
                    className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-white"
                  />
                  <input
                    type="text"
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    placeholder="Caption"
                    className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-white"
                  />
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    placeholder="Tags (comma-separated)"
                    className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-white"
                  />
                  <select
                    value={editCollectionId}
                    onChange={(e) => setEditCollectionId(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-white"
                  >
                    <option value="">Uncategorized</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingMeta}
                    onClick={() => void handleSaveMeta()}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-800 text-xs font-bold text-white hover:bg-zinc-700 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5 text-[#d8ff38]" />
                    <span>Save Metadata</span>
                  </button>
                  <button
                    type="button"
                    disabled={cleaningSingle || selectedAsset.mimeType === 'image/svg+xml'}
                    onClick={() => void handleCleanSelectedWatermark()}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#d8ff38]/40 bg-[#d8ff38]/10 text-xs font-bold text-[#d8ff38] hover:bg-[#d8ff38]/20 disabled:opacity-50 cursor-pointer"
                  >
                    {cleaningSingle ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {cleaningSingle
                        ? 'Checking & Cleaning Watermark…'
                        : 'Check & Clean Watermark'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
