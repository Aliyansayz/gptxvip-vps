/**
 * Client-side browser Watermark Check & Replacement utility for the Admin CMS
 * Media Gallery & Article Image Picker.
 *
 * Uses `scanImageMetadata` + `detectGeminiWatermark` + `restoreGeminiWatermark`
 * from `./cms-watermark` (copied from remove-gptx) with native browser
 * `createImageBitmap` + `<canvas>` so PNG, JPEG, and WebP files are checked
 * before upload and any watermarked image is automatically replaced with a
 * watermark-free image.
 */

import {
  applyShake,
  applyStir,
  cleanImageMetadata,
  collectWatermarkReasons,
  DEFAULT_OPTIONS,
  detectGeminiWatermark,
  GEMINI_DETECTION_THRESHOLD,
  inferAiProvenanceScore,
  loadEmbeddedGeminiAlphaMaps,
  pureTsCv,
  restoreGeminiWatermark,
  scanImageMetadata,
  type CvMat,
  type GeminiDetectionResult,
  type RgbaImageDataLike,
  type WatermarkCheckReport,
  type WatermarkRemovalOptions,
} from './cms-watermark';

export interface BrowserWatermarkProcessResult {
  file: File;
  report: WatermarkCheckReport;
}

/**
 * Automatically checks a browser `File` (PNG, JPEG, or WebP) for visible
 * Gemini watermarks and AI provenance metadata. If watermarked, returns a
 * replacement watermark-free `File` with the same filename; otherwise returns
 * the original `File` untouched.
 */
export async function checkAndCleanBrowserImageWatermark(
  file: File,
  options: WatermarkRemovalOptions = {}
): Promise<BrowserWatermarkProcessResult> {
  const removeVisible = options.removeVisibleWatermark !== false;
  const stripMeta = options.stripAiMetadata !== false;
  const disruptHidden = options.disruptHiddenWatermark !== false;
  const threshold =
    typeof options.detectionThreshold === 'number' &&
    Number.isFinite(options.detectionThreshold)
      ? options.detectionThreshold
      : GEMINI_DETECTION_THRESHOLD;

  const metadataScan = await scanImageMetadata(file).catch(() => null);

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // If browser cannot decode pixels, still clean AI metadata if present
    const fallbackAiScore = inferAiProvenanceScore(
      metadataScan,
      null,
      'scan-failed'
    );
    const fallbackMetaDetected = Boolean(
      stripMeta &&
        (metadataScan?.hasAiMetadata ||
          fallbackAiScore.kind === 'strong' ||
          fallbackAiScore.kind === 'metadata')
    );
    if (fallbackMetaDetected) {
      if (options.dryRun) {
        return {
          file,
          report: {
            checked: true,
            watermarkDetected: true,
            replaced: false,
            visibleDetected: false,
            visibleConfidence: 0,
            visibleRegion: null,
            metadataAiDetected: true,
            metadataSignalsCount: metadataScan?.signals.length ?? 0,
            provider: fallbackAiScore.provider,
            reasons: collectWatermarkReasons(metadataScan, null),
          },
        };
      }
      const cleanedMeta = await cleanImageMetadata(file).catch(() => null);
      if (cleanedMeta && cleanedMeta.removedCount > 0 && cleanedMeta.blob) {
        const cleanFile = new File([cleanedMeta.blob], file.name, {
          type: file.type || 'image/png',
        });
        return {
          file: cleanFile,
          report: {
            checked: true,
            watermarkDetected: true,
            replaced: true,
            visibleDetected: false,
            visibleConfidence: 0,
            visibleRegion: null,
            metadataAiDetected: true,
            metadataSignalsCount: metadataScan?.signals.length ?? 0,
            provider: fallbackAiScore.provider,
            reasons: collectWatermarkReasons(metadataScan, null),
          },
        };
      }
    }
    return {
      file,
      report: {
        checked: false,
        watermarkDetected: false,
        replaced: false,
        visibleDetected: false,
        visibleConfidence: 0,
        visibleRegion: null,
        metadataAiDetected: fallbackMetaDetected,
        metadataSignalsCount: metadataScan?.signals.length ?? 0,
        provider: null,
        reasons: [],
      },
    };
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable for watermark detection.');
    }
    ctx.drawImage(bitmap, 0, 0);

    let visibleDetection: GeminiDetectionResult | null = null;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const rgbaLike: RgbaImageDataLike = {
      width: imageData.width,
      height: imageData.height,
      data: imageData.data,
    };

    if (removeVisible && canvas.width >= 32 && canvas.height >= 32) {
      const alphaMaps = loadEmbeddedGeminiAlphaMaps();
      const templateCache = new Map<number, CvMat>();
      visibleDetection = detectGeminiWatermark(
        pureTsCv,
        rgbaLike,
        alphaMaps,
        templateCache,
        threshold
      );
    }

    const visibleStatus = visibleDetection
      ? visibleDetection.detected
        ? 'detected'
        : 'not-detected'
      : 'not-scanned';
    const aiScore = inferAiProvenanceScore(
      metadataScan,
      visibleDetection,
      visibleStatus
    );

    const metadataAiDetected = Boolean(
      stripMeta &&
        (metadataScan?.hasAiMetadata ||
          aiScore.kind === 'strong' ||
          aiScore.kind === 'metadata')
    );
    const visibleDetected = Boolean(visibleDetection?.detected);
    const watermarkDetected =
      visibleDetected ||
      metadataAiDetected ||
      aiScore.kind === 'strong' ||
      aiScore.kind === 'metadata' ||
      aiScore.kind === 'visible';
    const reasons = collectWatermarkReasons(metadataScan, visibleDetection);

    if (!watermarkDetected) {
      return {
        file,
        report: {
          checked: true,
          watermarkDetected: false,
          replaced: false,
          visibleDetected: false,
          visibleConfidence: visibleDetection?.confidence ?? 0,
          visibleRegion: visibleDetection?.region ?? null,
          metadataAiDetected: false,
          metadataSignalsCount: metadataScan?.signals.length ?? 0,
          provider: aiScore.provider,
          reasons,
        },
      };
    }

    if (options.dryRun) {
      return {
        file,
        report: {
          checked: true,
          watermarkDetected: true,
          replaced: false,
          visibleDetected,
          visibleConfidence: visibleDetection?.confidence ?? 0,
          visibleRegion: visibleDetection?.region ?? null,
          metadataAiDetected,
          metadataSignalsCount: metadataScan?.signals.length ?? 0,
          provider: aiScore.provider,
          reasons,
        },
      };
    }

    if (visibleDetected && visibleDetection) {
      const alphaMaps = loadEmbeddedGeminiAlphaMaps();
      restoreGeminiWatermark(pureTsCv, rgbaLike, alphaMaps, visibleDetection);
      ctx.putImageData(imageData, 0, 0);
    }

    if (disruptHidden) {
      const procOpts = options.processingOptions ?? DEFAULT_OPTIONS;
      const snapshot = document.createElement('canvas');
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      const snapCtx = snapshot.getContext('2d');
      if (snapCtx) {
        snapCtx.drawImage(canvas, 0, 0);
        await applyShake(ctx, snapshot, procOpts.shake);
        await applyStir(ctx, procOpts.stir);
      }
    }

    // Re-encode through canvas (automatically strips all AI metadata/EXIF/XMP/C2PA)
    const targetMime =
      file.type === 'image/jpeg'
        ? 'image/jpeg'
        : file.type === 'image/webp'
          ? 'image/webp'
          : 'image/png';
    const quality = targetMime === 'image/png' ? undefined : 0.94;

    const cleanBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode watermark-free image.'));
        },
        targetMime,
        quality
      );
    });

    const cleanFile = new File([cleanBlob], file.name || 'image.png', {
      type: cleanBlob.type || targetMime,
    });

    return {
      file: cleanFile,
      report: {
        checked: true,
        watermarkDetected: true,
        replaced: true,
        visibleDetected,
        visibleConfidence: visibleDetection?.confidence ?? 0,
        visibleRegion: visibleDetection?.region ?? null,
        metadataAiDetected,
        metadataSignalsCount: metadataScan?.signals.length ?? 0,
        provider: aiScore.provider,
        reasons,
      },
    };
  } finally {
    bitmap.close();
  }
}
