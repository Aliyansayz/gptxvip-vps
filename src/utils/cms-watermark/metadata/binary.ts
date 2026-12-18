/**
 * Copied & adapted from remove-gptx/src/lib/metadata/binary.ts.
 */

import type {
  MetadataCleanResult,
  MetadataImageFormat,
  MetadataWarning,
  MetadataWarningCode,
} from '../types';

export interface CleanTargetMeta {
  fileName: string;
  mimeType?: string;
}

export function buildCleanResult(
  target: CleanTargetMeta,
  format: MetadataImageFormat,
  parts: Uint8Array[],
  removedCount: number,
  warnings: MetadataWarning[]
): MetadataCleanResult {
  const bytes = parts.length === 1 ? parts[0] : concatUint8Arrays(parts);
  const mime = getMimeType(target, format);
  let blob: Blob | undefined;
  if (typeof Blob !== 'undefined') {
    blob = new Blob([toArrayBuffer(bytes)], { type: mime });
  }
  return {
    bytes,
    blob,
    fileName: getCleanFileName(target.fileName, format),
    format,
    removedCount,
    warnings: uniqueWarnings(warnings),
  };
}

export function originalCleanResult(
  target: CleanTargetMeta,
  bytes: Uint8Array,
  format: MetadataImageFormat,
  warnings: MetadataWarning[]
): MetadataCleanResult {
  const mime = getMimeType(target, format);
  let blob: Blob | undefined;
  if (typeof Blob !== 'undefined') {
    blob = new Blob([toArrayBuffer(bytes)], { type: mime });
  }
  return {
    bytes,
    blob,
    fileName: getCleanFileName(target.fileName, format),
    format,
    removedCount: 0,
    warnings: uniqueWarnings(warnings),
  };
}

export function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  const totalLength = parts.reduce((total, part) => total + part.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export function addWarning(
  warnings: MetadataWarning[],
  code: MetadataWarningCode,
  values?: Record<string, string | number>
): void {
  const warning = values ? { code, values } : { code };
  const id = warningId(warning);
  if (!warnings.some((item) => warningId(item) === id)) {
    warnings.push(warning);
  }
}

export function startsWithAscii(bytes: Uint8Array, value: string): boolean {
  return readAscii(bytes, 0, value.length) === value;
}

export function containsByteSequence(
  haystack: Uint8Array,
  needle: Uint8Array
): boolean {
  if (needle.length === 0 || haystack.length < needle.length) {
    return false;
  }
  for (let index = 0; index <= haystack.length - needle.length; index += 1) {
    let matched = true;
    for (let needleIndex = 0; needleIndex < needle.length; needleIndex += 1) {
      if (haystack[index + needleIndex] !== needle[needleIndex]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

export function bytesEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

export function readAscii(
  bytes: Uint8Array,
  offset: number,
  length: number
): string {
  if (offset < 0 || offset + length > bytes.length) return '';
  let value = '';
  for (let index = 0; index < length; index += 1) {
    value += String.fromCharCode(bytes[offset + index]);
  }
  return value;
}

export function asciiBytes(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    bytes[index] = value.charCodeAt(index);
  }
  return bytes;
}

export function writeUint32Le(
  bytes: Uint8Array,
  offset: number,
  value: number
): void {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >>> 8) & 0xff;
  bytes[offset + 2] = (value >>> 16) & 0xff;
  bytes[offset + 3] = (value >>> 24) & 0xff;
}

export function readUint64(view: DataView, offset: number): number {
  const high = view.getUint32(offset);
  const low = view.getUint32(offset + 4);
  const value = high * 2 ** 32 + low;
  if (!Number.isSafeInteger(value)) return Number.MAX_SAFE_INTEGER;
  return value;
}

export function toDataView(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

export function getLowerExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

export function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function uniqueWarnings(warnings: MetadataWarning[]): MetadataWarning[] {
  return warnings.filter(
    (warning, index) =>
      warnings.findIndex(
        (candidate) => warningId(candidate) === warningId(warning)
      ) === index
  );
}

function warningId(warning: MetadataWarning): string {
  return `${warning.code}:${JSON.stringify(warning.values ?? {})}`;
}

function getCleanFileName(
  fileName: string,
  format: MetadataImageFormat
): string {
  const dot = fileName.lastIndexOf('.');
  const hasExtension = dot > 0 && dot < fileName.length - 1;
  const base = hasExtension ? fileName.slice(0, dot) : fileName || 'image';
  const extension = hasExtension
    ? fileName.slice(dot)
    : `.${extensionForFormat(format)}`;
  return `${base}-clean${extension}`;
}

function extensionForFormat(format: MetadataImageFormat): string {
  switch (format) {
    case 'jpeg':
      return 'jpg';
    case 'unknown':
      return 'bin';
    default:
      return format;
  }
}

function getMimeType(
  target: CleanTargetMeta,
  format: MetadataImageFormat
): string {
  if (target.mimeType) return target.mimeType;
  switch (format) {
    case 'png':
      return 'image/png';
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'avif':
      return 'image/avif';
    case 'heif':
      return 'image/heif';
    case 'jxl':
      return 'image/jxl';
    default:
      return 'application/octet-stream';
  }
}
