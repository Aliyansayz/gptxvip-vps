/**
 * Built-in CMS Watermark Detection & Removal Utility (`src/utils/cms-watermark/`).
 *
 * Adapted from `remove-gptx` (unmarker.it) so the same pure-TypeScript engine
 * runs identically in:
 *  - Cloudflare Workers edge isolates (`worker/cmsWatermarkUtility.ts`)
 *  - Browser Admin CMS UI (`src/utils/imageWatermarkUtility.ts`)
 *  - Node.js CLI scripts & tests
 */

import { inferAiProvenanceScore } from './aiProvenanceScore';
import { loadEmbeddedGeminiAlphaMaps } from './geminiAlphaMaps';
import {
  detectGeminiWatermark,
  restoreGeminiWatermark,
  type Cv,
  type CvMat,
} from './geminiOpencv';
import {
  GEMINI_DETECTION_THRESHOLD,
  type RgbaImageDataLike,
} from './geminiShared';
import { applyShakeRgba, applyStirRgba, DEFAULT_OPTIONS } from './pipeline';
import { pureTsCv } from './pureTsCv';
import type {
  GeminiDetectionResult,
  MetadataScanResult,
  WatermarkCheckReport,
  WatermarkRemovalOptions,
} from './types';

export * from './types';
export * from './geminiShared';
export * from './geminiRegion';
export * from './rgba';
export * from './geminiOpencv';
export * from './geminiAlphaMaps';
export * from './pureTsCv';
export * from './pipeline';
export * from './metadataCleaner';
export * from './aiProvenanceScore';

export function collectWatermarkReasons(
  metadataScan: MetadataScanResult | null,
  visibleDetection: GeminiDetectionResult | null
): string[] {
  const reasons: string[] = [];
  if (visibleDetection?.detected) {
    reasons.push(
      `Visible Gemini watermark (${Math.round(visibleDetection.confidence * 100)}%)`
    );
  }
  for (const signal of metadataScan?.signals ?? []) {
    const detail =
      signal.markers?.join(', ') ?? signal.marker ?? signal.location;
    reasons.push(detail ? `${signal.type}: ${detail}` : signal.type);
  }
  if (metadataScan?.c2pa?.aiDisclosure) {
    reasons.push('C2PA AI disclosure');
  }
  return [...new Set(reasons)];
}

/**
 * Inspects an RGBA pixel buffer (and optional metadata scan) for visible Gemini
 * watermarks and AI provenance signals. When detected, replaces the watermarked
 * pixels in-place with the restored watermark-free image (plus optional subtle
 * shake/stir disruption).
 */
export function checkAndCleanRgbaWatermark(
  rgbaImage: RgbaImageDataLike,
  metadataScan: MetadataScanResult | null,
  options: WatermarkRemovalOptions = {},
  cv: Cv = pureTsCv
): {
  report: WatermarkCheckReport;
  detection: GeminiDetectionResult | null;
  pixelsModified: boolean;
} {
  const removeVisible = options.removeVisibleWatermark !== false;
  const stripMeta = options.stripAiMetadata !== false;
  const disruptHidden = options.disruptHiddenWatermark !== false;
  const threshold =
    typeof options.detectionThreshold === 'number' &&
    Number.isFinite(options.detectionThreshold)
      ? options.detectionThreshold
      : GEMINI_DETECTION_THRESHOLD;

  let visibleDetection: GeminiDetectionResult | null = null;
  if (removeVisible && rgbaImage.width >= 32 && rgbaImage.height >= 32) {
    const alphaMaps = loadEmbeddedGeminiAlphaMaps();
    const templateCache = new Map<number, CvMat>();
    visibleDetection = detectGeminiWatermark(
      cv,
      rgbaImage,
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
      detection: visibleDetection,
      pixelsModified: false,
    };
  }

  if (options.dryRun) {
    return {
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
      detection: visibleDetection,
      pixelsModified: false,
    };
  }

  let pixelsModified = false;
  if (visibleDetected && visibleDetection) {
    const alphaMaps = loadEmbeddedGeminiAlphaMaps();
    restoreGeminiWatermark(cv, rgbaImage, alphaMaps, visibleDetection);
    pixelsModified = true;
  }

  if (disruptHidden) {
    const procOpts = options.processingOptions ?? DEFAULT_OPTIONS;
    applyShakeRgba(rgbaImage, procOpts.shake);
    applyStirRgba(rgbaImage, procOpts.stir);
    pixelsModified = true;
  }

  return {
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
    detection: visibleDetection,
    pixelsModified,
  };
}
