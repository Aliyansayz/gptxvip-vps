/**
 * Cloudflare Workers- and Node-compatible built-in AI Watermark Detection &
 * Removal service backed by pure-TypeScript codecs (`fast-png` + `jpeg-js`)
 * and `../../../utils/cms-watermark` (ported from c4city-v1).
 */

import { decode as decodePng, encode as encodePng } from 'fast-png';
import jpeg from 'jpeg-js';
import {
  checkAndCleanRgbaWatermark,
  cleanImageMetadataBytes,
  collectWatermarkReasons,
  inferAiProvenanceScore,
  scanImageMetadataBytes,
  type RgbaImageDataLike,
  type WatermarkCheckReport,
  type WatermarkRemovalOptions,
} from '../../../utils/cms-watermark';

export type SupportedSourceImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export interface WorkerWatermarkProcessOptions extends WatermarkRemovalOptions {
  filename?: string;
}

export interface WorkerWatermarkProcessResult {
  bytes: Uint8Array;
  report: WatermarkCheckReport;
}

/**
 * Detects PNG, JPEG, or WebP from magic bytes.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array
): SupportedSourceImageMime | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export function decodeToRgba(
  bytes: Uint8Array,
  mime: 'image/png' | 'image/jpeg'
): { width: number; height: number; rgba: Uint8Array } {
  if (mime === 'image/jpeg') {
    const decoded = jpeg.decode(bytes, {
      useTArray: true,
      formatAsRGBA: true,
      maxMemoryUsageInMB: 64,
      maxResolutionInMP: 16,
    });
    return {
      width: decoded.width,
      height: decoded.height,
      rgba:
        decoded.data instanceof Uint8Array
          ? decoded.data
          : new Uint8Array(decoded.data),
    };
  }

  const png = decodePng(bytes);
  const { width, height, channels, depth, data, palette } = png;
  const pixelCount = width * height;
  const rgba = new Uint8Array(pixelCount * 4);
  const is16Bit = depth === 16;
  const toByte = (v: number) => (is16Bit ? v >> 8 : v & 0xff);

  if (palette && palette.length > 0) {
    for (let i = 0; i < pixelCount; i++) {
      const entry = palette[data[i]];
      const o = i * 4;
      if (entry) {
        rgba[o] = entry[0] ?? 0;
        rgba[o + 1] = entry[1] ?? 0;
        rgba[o + 2] = entry[2] ?? 0;
        rgba[o + 3] = entry.length >= 4 ? entry[3] : 255;
      } else {
        rgba[o + 3] = 255;
      }
    }
    return { width, height, rgba };
  }

  if (channels === 4) {
    if (!is16Bit && data instanceof Uint8Array) {
      return { width, height, rgba: data };
    }
    for (let i = 0; i < pixelCount * 4; i++) {
      rgba[i] = toByte(data[i]);
    }
  } else if (channels === 3) {
    for (let i = 0; i < pixelCount; i++) {
      const s = i * 3;
      const d = i * 4;
      rgba[d] = toByte(data[s]);
      rgba[d + 1] = toByte(data[s + 1]);
      rgba[d + 2] = toByte(data[s + 2]);
      rgba[d + 3] = 255;
    }
  } else if (channels === 2) {
    for (let i = 0; i < pixelCount; i++) {
      const s = i * 2;
      const d = i * 4;
      const g = toByte(data[s]);
      rgba[d] = g;
      rgba[d + 1] = g;
      rgba[d + 2] = g;
      rgba[d + 3] = toByte(data[s + 1]);
    }
  } else {
    for (let i = 0; i < pixelCount; i++) {
      const d = i * 4;
      const g = toByte(data[i]);
      rgba[d] = g;
      rgba[d + 1] = g;
      rgba[d + 2] = g;
      rgba[d + 3] = 255;
    }
  }

  return { width, height, rgba };
}

export function encodeRgbaToJpeg(
  rgba: Uint8Array,
  width: number,
  height: number,
  quality: number
): Uint8Array {
  const encoded = jpeg.encode(
    { data: rgba, width, height } as Parameters<typeof jpeg.encode>[0],
    Math.max(1, Math.min(100, Math.round(quality)))
  );
  return new Uint8Array(encoded.data);
}

export function encodeRgbaToPng(
  rgba: Uint8Array,
  width: number,
  height: number
): Uint8Array {
  return encodePng({
    width,
    height,
    data: rgba,
    channels: 4,
    depth: 8,
  });
}

/**
 * Inspects an image binary (PNG, JPEG, or WebP) for visible Gemini watermarks
 * and AI provenance metadata. Returns cleaned bytes when detected (unless dryRun).
 */
export async function checkAndRemoveWatermarkFromBytes(
  inputBytes: Uint8Array,
  options: WorkerWatermarkProcessOptions = {}
): Promise<WorkerWatermarkProcessResult> {
  const detectedMime = detectImageMimeFromBytes(inputBytes);
  const metadataScan = await scanImageMetadataBytes(inputBytes, {
    fileName: options.filename ?? 'upload',
    mimeType: detectedMime ?? undefined,
  }).catch(() => null);

  if (!detectedMime) {
    return {
      bytes: inputBytes,
      report: {
        checked: false,
        watermarkDetected: false,
        replaced: false,
        visibleDetected: false,
        visibleConfidence: 0,
        visibleRegion: null,
        metadataAiDetected: Boolean(metadataScan?.hasAiMetadata),
        metadataSignalsCount: metadataScan?.signals.length ?? 0,
        provider: null,
        reasons: [],
      },
    };
  }

  // WebP pixel decoding is handled client-side via Canvas; server still strips AI/C2PA metadata.
  if (detectedMime === 'image/webp') {
    const stripMeta = options.stripAiMetadata !== false;
    const aiScore = inferAiProvenanceScore(metadataScan, null, 'not-scanned');
    const hasMeta = Boolean(
      stripMeta &&
        (Boolean(metadataScan?.hasAiMetadata) ||
          aiScore.kind === 'strong' ||
          aiScore.kind === 'metadata')
    );
    if (!hasMeta) {
      return {
        bytes: inputBytes,
        report: {
          checked: true,
          watermarkDetected: false,
          replaced: false,
          visibleDetected: false,
          visibleConfidence: 0,
          visibleRegion: null,
          metadataAiDetected: false,
          metadataSignalsCount: metadataScan?.signals.length ?? 0,
          provider: aiScore.provider,
          reasons: [],
        },
      };
    }

    if (options.dryRun) {
      return {
        bytes: inputBytes,
        report: {
          checked: true,
          watermarkDetected: true,
          replaced: false,
          visibleDetected: false,
          visibleConfidence: 0,
          visibleRegion: null,
          metadataAiDetected: true,
          metadataSignalsCount: metadataScan?.signals.length ?? 0,
          provider: aiScore.provider,
          reasons: collectWatermarkReasons(metadataScan, null),
        },
      };
    }

    const cleaned = await cleanImageMetadataBytes(inputBytes, {
      fileName: options.filename ?? 'upload.webp',
      mimeType: 'image/webp',
    });
    const replaced = cleaned.removedCount > 0;
    return {
      bytes: replaced ? cleaned.bytes : inputBytes,
      report: {
        checked: true,
        watermarkDetected: true,
        replaced,
        visibleDetected: false,
        visibleConfidence: 0,
        visibleRegion: null,
        metadataAiDetected: true,
        metadataSignalsCount: metadataScan?.signals.length ?? 0,
        provider: aiScore.provider,
        reasons: collectWatermarkReasons(metadataScan, null),
      },
    };
  }

  let decoded: { width: number; height: number; rgba: Uint8Array };
  try {
    decoded = decodeToRgba(inputBytes, detectedMime);
  } catch {
    const stripMeta = options.stripAiMetadata !== false;
    const aiScore = inferAiProvenanceScore(metadataScan, null, 'scan-failed');
    const hasMeta = Boolean(
      stripMeta &&
        (Boolean(metadataScan?.hasAiMetadata) ||
          aiScore.kind === 'strong' ||
          aiScore.kind === 'metadata')
    );
    if (hasMeta && !options.dryRun) {
      const cleaned = await cleanImageMetadataBytes(inputBytes, {
        fileName: options.filename ?? 'upload',
        mimeType: detectedMime,
      }).catch(() => null);
      if (cleaned && cleaned.removedCount > 0) {
        return {
          bytes: cleaned.bytes,
          report: {
            checked: true,
            watermarkDetected: true,
            replaced: true,
            visibleDetected: false,
            visibleConfidence: 0,
            visibleRegion: null,
            metadataAiDetected: true,
            metadataSignalsCount: metadataScan?.signals.length ?? 0,
            provider: aiScore.provider,
            reasons: collectWatermarkReasons(metadataScan, null),
          },
        };
      }
    }
    return {
      bytes: inputBytes,
      report: {
        checked: hasMeta,
        watermarkDetected: hasMeta,
        replaced: false,
        visibleDetected: false,
        visibleConfidence: 0,
        visibleRegion: null,
        metadataAiDetected: hasMeta,
        metadataSignalsCount: metadataScan?.signals.length ?? 0,
        provider: aiScore.provider,
        reasons: hasMeta ? collectWatermarkReasons(metadataScan, null) : [],
      },
    };
  }

  const rgbaImage: RgbaImageDataLike = {
    width: decoded.width,
    height: decoded.height,
    data:
      decoded.rgba instanceof Uint8ClampedArray
        ? decoded.rgba
        : new Uint8ClampedArray(decoded.rgba),
  };

  const { report, pixelsModified } = checkAndCleanRgbaWatermark(
    rgbaImage,
    metadataScan,
    options
  );

  if (!report.watermarkDetected || options.dryRun) {
    return { bytes: inputBytes, report };
  }

  if (pixelsModified) {
    const cleanPixelBytes = new Uint8Array(
      rgbaImage.data.buffer,
      rgbaImage.data.byteOffset,
      rgbaImage.data.byteLength
    );
    if (detectedMime === 'image/jpeg') {
      const quality = Math.round(
        (options.processingOptions?.crush?.quality ?? 0.94) * 100
      );
      return {
        bytes: encodeRgbaToJpeg(
          cleanPixelBytes,
          rgbaImage.width,
          rgbaImage.height,
          quality
        ),
        report,
      };
    }
    return {
      bytes: encodeRgbaToPng(
        cleanPixelBytes,
        rgbaImage.width,
        rgbaImage.height
      ),
      report,
    };
  }

  const cleanedMeta = await cleanImageMetadataBytes(inputBytes, {
    fileName: options.filename ?? 'upload',
    mimeType: detectedMime,
  });
  if (cleanedMeta.removedCount > 0) {
    return {
      bytes: cleanedMeta.bytes,
      report: {
        ...report,
        replaced: true,
      },
    };
  }

  const fallbackPixelBytes = new Uint8Array(
    rgbaImage.data.buffer,
    rgbaImage.data.byteOffset,
    rgbaImage.data.byteLength
  );
  if (detectedMime === 'image/jpeg') {
    const quality = Math.round(
      (options.processingOptions?.crush?.quality ?? 0.94) * 100
    );
    return {
      bytes: encodeRgbaToJpeg(
        fallbackPixelBytes,
        rgbaImage.width,
        rgbaImage.height,
        quality
      ),
      report: { ...report, replaced: true },
    };
  }
  return {
    bytes: encodeRgbaToPng(
      fallbackPixelBytes,
      rgbaImage.width,
      rgbaImage.height
    ),
    report: { ...report, replaced: true },
  };
}
