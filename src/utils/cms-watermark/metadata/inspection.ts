/**
 * Copied & adapted from remove-gptx/src/lib/metadata/inspection.ts.
 */

import type { MetadataCleanResult, MetadataScanResult } from '../types';
import { originalCleanResult, type CleanTargetMeta } from './binary';
import type { ParseContext } from './context';
import { hasBlockingCleanWarning } from './markers';

export interface FormatInspection {
  scan: MetadataScanResult;
  apply(target: CleanTargetMeta, context: ParseContext): MetadataCleanResult;
}

export function createInspection(
  scan: MetadataScanResult,
  rawBytes: Uint8Array,
  apply: (target: CleanTargetMeta, context: ParseContext) => MetadataCleanResult
): FormatInspection {
  const permitted = !hasBlockingCleanWarning(scan.warnings);
  return {
    scan,
    apply(target, context) {
      context.checkpoint();
      if (!permitted) {
        return originalCleanResult(target, rawBytes, scan.format, scan.warnings);
      }
      const result = apply(target, context);
      context.checkpoint();
      return result;
    },
  };
}
