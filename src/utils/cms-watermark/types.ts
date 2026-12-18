/**
 * Watermark detection, metadata inspection, provenance scoring, and pixel pipeline types.
 * Adapted from remove-gptx/src/lib/types.ts for CMS utility usage across Browser, Worker, and Node.
 */

export interface ProcessingOptions {
  shake?: {
    rotationRange: number; // degrees, e.g. 0.5
    scaleRange: [number, number]; // e.g. [1.01, 1.02]
  };
  stir?: {
    noiseAmplitude: number; // e.g. 5
  };
  crush?: {
    quality: number; // 0-1
  };
}

export type MetadataSignalType =
  | 'c2pa'
  | 'xmp'
  | 'exif'
  | 'png-text'
  | 'webp-metadata'
  | 'isobmff-box'
  | 'binary-marker';

export type MetadataWarningCode =
  | 'unsupported-clean'
  | 'unsupported-scan'
  | 'metadata-scan-limit'
  | 'malformed-webp-header'
  | 'webp-size-exceeds-file'
  | 'malformed-webp-table'
  | 'malformed-webp-chunk'
  | 'malformed-jpeg-signature'
  | 'malformed-jpeg-marker'
  | 'malformed-jpeg-run'
  | 'malformed-jpeg-length'
  | 'malformed-jpeg-size'
  | 'malformed-jpeg-payload'
  | 'malformed-png-signature'
  | 'malformed-png-table'
  | 'malformed-png-length'
  | 'missing-png-end'
  | 'png-compressed-scan-only'
  | 'png-decode-partial'
  | 'png-text-limit'
  | 'display-metadata-preserved'
  | 'box-item-coverage'
  | 'incomplete-box-table'
  | 'incomplete-extended-box'
  | 'malformed-box-length'
  | 'jxl-codestream-scan-only'
  | 'container-not-walkable';

export interface MetadataWarning {
  code: MetadataWarningCode;
  values?: Record<string, string | number>;
}

export type MetadataImageFormat =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'avif'
  | 'heif'
  | 'jxl'
  | 'unknown';

export interface MetadataSignal {
  type: MetadataSignalType;
  label: string;
  location: string;
  marker?: string;
  markers?: string[];
  removable: boolean;
}

export interface C2paAudit {
  presence: 'present' | 'referenced' | 'not-found';
  origin: 'photograph' | 'ai-generated' | 'composite' | 'unknown';
  aiDisclosure?: boolean;
  integrity: 'valid' | 'invalid' | 'unknown';
  verification: 'local' | 'incomplete' | 'failed';
  trust: 'unknown';
  reasons: Array<
    | 'remote-disabled'
    | 'trust-not-evaluated'
    | 'invalid-manifest'
    | 'reader-unavailable'
    | 'read-failed'
    | 'timeout'
  >;
}

export interface MetadataScanResult {
  hasAiMetadata: boolean;
  format: MetadataImageFormat;
  signals: MetadataSignal[];
  warnings: MetadataWarning[];
  c2pa?: C2paAudit;
}

export interface MetadataCleanResult {
  bytes: Uint8Array;
  blob?: Blob;
  fileName: string;
  format: MetadataImageFormat;
  removedCount: number;
  warnings: MetadataWarning[];
}

export type VisibleWatermarkStatus =
  | 'not-scanned'
  | 'detected'
  | 'not-detected'
  | 'scan-failed';

export interface AiProvenanceScore {
  percentage: null;
  kind: 'strong' | 'metadata' | 'visible' | 'credentials' | 'none' | 'incomplete';
  provider: string | null;
  evidence: string[];
  confidence: 'medium' | 'low';
}

export interface GeminiWatermarkRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GeminiDetectionResult {
  detected: boolean;
  confidence: number;
  region: GeminiWatermarkRegion;
  spatialScore: number;
  gradientScore: number;
  varianceScore: number;
}

export interface WatermarkRemovalOptions {
  /** Whether to scan and remove visible Gemini watermarks (default true). */
  removeVisibleWatermark?: boolean;
  /** Whether to scan and strip AI metadata / C2PA chunks (default true). */
  stripAiMetadata?: boolean;
  /** Whether to apply subtle geometric shake + Gaussian stir when a watermark is found (default true). */
  disruptHiddenWatermark?: boolean;
  /** When true, detect and report without mutating pixels or re-encoding. */
  dryRun?: boolean;
  /** Override confidence threshold for visible Gemini watermark detection (default 0.35). */
  detectionThreshold?: number;
  /** Custom shake/stir/crush options. */
  processingOptions?: ProcessingOptions;
}

export interface WatermarkCheckReport {
  checked: boolean;
  watermarkDetected: boolean;
  replaced: boolean;
  visibleDetected: boolean;
  visibleConfidence: number;
  visibleRegion: GeminiWatermarkRegion | null;
  metadataAiDetected: boolean;
  metadataSignalsCount: number;
  provider: string | null;
  reasons: string[];
}
