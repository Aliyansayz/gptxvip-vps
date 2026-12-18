/**
 * Zero-dependency pure-TypeScript implementation of the OpenCV subset required
 * by `geminiOpencv.ts` (`Mat`, `matchTemplate`, `Sobel`, `magnitude`, `meanStdDev`,
 * `resize`, `dilate`, `inpaint`, etc.).
 *
 * Runs identically in Cloudflare Workers, Browser, and Node.js without WASM or
 * native C++ bindings.
 */

import type { RgbaImageDataLike } from './geminiShared';
import type { Cv, CvMat, CvMinMaxLoc, CvRect, CvSize } from './geminiOpencv';

const CV_8UC1 = 0;
const CV_8UC3 = 16;
const CV_8UC4 = 24;
const CV_32F = 5;
const CV_32FC1 = 5;
const COLOR_RGBA2GRAY = 11;
const COLOR_RGBA2RGB = 1;
const INTER_AREA = 3;
const INTER_LINEAR = 1;
const TM_CCOEFF_NORMED = 5;
const MORPH_ELLIPSE = 2;
const INPAINT_NS = 0;

function channelsForType(type: number): number {
  if (type === CV_8UC4) return 4;
  if (type === CV_8UC3) return 3;
  return 1;
}

class PureMat implements CvMat {
  rows: number;
  cols: number;
  data: Uint8Array;
  data32F: Float32Array;
  data64F: Float64Array;
  matType: number;
  channels: number;

  constructor(rows = 0, cols = 0, type = CV_8UC1) {
    this.rows = rows;
    this.cols = cols;
    this.matType = type;
    this.channels = channelsForType(type);
    const count = Math.max(0, rows * cols * this.channels);
    if (type === CV_32FC1 || type === CV_32F) {
      this.data32F = new Float32Array(count);
      this.data = new Uint8Array(this.data32F.buffer);
      this.data64F = new Float64Array(0);
    } else {
      this.data = new Uint8Array(count);
      this.data32F = new Float32Array(0);
      this.data64F = new Float64Array(0);
    }
  }

  static zeros(rows: number, cols: number, type: number): PureMat {
    return new PureMat(rows, cols, type);
  }

  delete(): void {
    // Garbage-collected in pure TypeScript
  }

  convertTo(dst: CvMat, type: number, alpha = 1, beta = 0): void {
    const target = dst as PureMat;
    const count = this.rows * this.cols * this.channels;
    target.rows = this.rows;
    target.cols = this.cols;
    target.matType = type;
    target.channels = this.channels;

    if (type === CV_32FC1 || type === CV_32F) {
      target.data32F = new Float32Array(count);
      target.data = new Uint8Array(target.data32F.buffer);
      target.data64F = new Float64Array(0);
      const src = this.matType === CV_32FC1 ? this.data32F : this.data;
      for (let i = 0; i < count; i++) {
        target.data32F[i] = src[i] * alpha + beta;
      }
    } else {
      target.data = new Uint8Array(count);
      target.data32F = new Float32Array(0);
      target.data64F = new Float64Array(0);
      const src = this.matType === CV_32FC1 ? this.data32F : this.data;
      for (let i = 0; i < count; i++) {
        target.data[i] = Math.max(0, Math.min(255, Math.round(src[i] * alpha + beta)));
      }
    }
  }

  roi(rect: CvRect): CvMat {
    const rx = Math.max(0, Math.min(this.cols, Math.trunc(rect.x)));
    const ry = Math.max(0, Math.min(this.rows, Math.trunc(rect.y)));
    const rw = Math.max(0, Math.min(this.cols - rx, Math.trunc(rect.width)));
    const rh = Math.max(0, Math.min(this.rows - ry, Math.trunc(rect.height)));
    const out = new PureMat(rh, rw, this.matType);
    const ch = this.channels;

    if (this.matType === CV_32FC1) {
      for (let y = 0; y < rh; y++) {
        const srcStart = ((ry + y) * this.cols + rx) * ch;
        out.data32F.set(
          this.data32F.subarray(srcStart, srcStart + rw * ch),
          y * rw * ch
        );
      }
    } else {
      for (let y = 0; y < rh; y++) {
        const srcStart = ((ry + y) * this.cols + rx) * ch;
        out.data.set(
          this.data.subarray(srcStart, srcStart + rw * ch),
          y * rw * ch
        );
      }
    }
    return out;
  }
}

interface IntegralCacheEntry {
  sum: Float64Array;
  sqSum: Float64Array;
  rows: number;
  cols: number;
}

const integralCache = new WeakMap<PureMat, IntegralCacheEntry>();

function getIntegralTables(mat: PureMat): IntegralCacheEntry {
  const cached = integralCache.get(mat);
  if (cached && cached.rows === mat.rows && cached.cols === mat.cols) {
    return cached;
  }
  const rows = mat.rows;
  const cols = mat.cols;
  const stride = cols + 1;
  const sum = new Float64Array((rows + 1) * stride);
  const sqSum = new Float64Array((rows + 1) * stride);
  const src = mat.data32F;

  for (let y = 0; y < rows; y++) {
    let rowSum = 0;
    let rowSqSum = 0;
    const srcRow = y * cols;
    const dstRow = (y + 1) * stride;
    const prevRow = y * stride;
    for (let x = 0; x < cols; x++) {
      const v = src[srcRow + x];
      rowSum += v;
      rowSqSum += v * v;
      sum[dstRow + x + 1] = sum[prevRow + x + 1] + rowSum;
      sqSum[dstRow + x + 1] = sqSum[prevRow + x + 1] + rowSqSum;
    }
  }

  const entry = { sum, sqSum, rows, cols };
  integralCache.set(mat, entry);
  return entry;
}

function boxSum(
  table: Float64Array,
  stride: number,
  x: number,
  y: number,
  w: number,
  h: number
): number {
  const x2 = x + w;
  const y2 = y + h;
  return (
    table[y2 * stride + x2] -
    table[y * stride + x2] -
    table[y2 * stride + x] +
    table[y * stride + x]
  );
}

function asFloatBuffer(mat: PureMat): Float32Array {
  if (mat.matType === CV_32FC1) return mat.data32F;
  const out = new Float32Array(mat.rows * mat.cols);
  for (let i = 0; i < out.length; i++) {
    out[i] = mat.data[i];
  }
  return out;
}

function resizeFloatBuffer(
  src: Float32Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  interpolation: number
): Float32Array {
  const dst = new Float32Array(dstW * dstH);
  if (dstW <= 0 || dstH <= 0 || srcW <= 0 || srcH <= 0) return dst;

  if (interpolation === INTER_AREA && (dstW < srcW || dstH < srcH)) {
    const scaleX = srcW / dstW;
    const scaleY = srcH / dstH;
    for (let y = 0; y < dstH; y++) {
      const sy0 = y * scaleY;
      const sy1 = (y + 1) * scaleY;
      const iy0 = Math.floor(sy0);
      const iy1 = Math.min(srcH - 1, Math.floor(sy1 - 1e-6));
      for (let x = 0; x < dstW; x++) {
        const sx0 = x * scaleX;
        const sx1 = (x + 1) * scaleX;
        const ix0 = Math.floor(sx0);
        const ix1 = Math.min(srcW - 1, Math.floor(sx1 - 1e-6));
        let sum = 0;
        let area = 0;
        for (let sy = iy0; sy <= iy1; sy++) {
          const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
          if (wy <= 0) continue;
          const rowOff = sy * srcW;
          for (let sx = ix0; sx <= ix1; sx++) {
            const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
            if (wx <= 0) continue;
            const w = wx * wy;
            sum += src[rowOff + sx] * w;
            area += w;
          }
        }
        dst[y * dstW + x] = area > 0 ? sum / area : 0;
      }
    }
    return dst;
  }

  // Bilinear interpolation (matching OpenCV align-centers formula)
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;
  for (let y = 0; y < dstH; y++) {
    const sy = Math.max(0, Math.min(srcH - 1, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < dstW; x++) {
      const sx = Math.max(0, Math.min(srcW - 1, (x + 0.5) * scaleX - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = sx - x0;

      const v00 = src[y0 * srcW + x0];
      const v10 = src[y0 * srcW + x1];
      const v01 = src[y1 * srcW + x0];
      const v11 = src[y1 * srcW + x1];

      dst[y * dstW + x] =
        v00 * (1 - fx) * (1 - fy) +
        v10 * fx * (1 - fy) +
        v01 * (1 - fx) * fy +
        v11 * fx * fy;
    }
  }
  return dst;
}

export const pureTsCv: Cv = {
  Mat: PureMat as unknown as Cv['Mat'],
  Rect: class {
    constructor(
      public x: number,
      public y: number,
      public width: number,
      public height: number
    ) {}
  },
  Size: class {
    constructor(
      public width: number,
      public height: number
    ) {}
  },
  matFromImageData(imageData: RgbaImageDataLike): CvMat {
    const mat = new PureMat(imageData.height, imageData.width, CV_8UC4);
    mat.data.set(imageData.data);
    return mat;
  },
  matFromArray(
    rows: number,
    cols: number,
    type: number,
    array: ArrayLike<number>
  ): CvMat {
    const mat = new PureMat(rows, cols, type);
    const len = Math.min(array.length, rows * cols * mat.channels);
    if (type === CV_32FC1 || type === CV_32F) {
      for (let i = 0; i < len; i++) mat.data32F[i] = array[i];
    } else {
      for (let i = 0; i < len; i++) mat.data[i] = array[i];
    }
    return mat;
  },
  cvtColor(src: CvMat, dst: CvMat, code: number): void {
    const s = src as PureMat;
    const d = dst as PureMat;
    const pixels = s.rows * s.cols;
    d.rows = s.rows;
    d.cols = s.cols;
    d.data32F = new Float32Array(0);
    d.data64F = new Float64Array(0);

    if (code === COLOR_RGBA2GRAY) {
      d.matType = CV_8UC1;
      d.channels = 1;
      d.data = new Uint8Array(pixels);
      for (let i = 0; i < pixels; i++) {
        const o = i * 4;
        d.data[i] = Math.round(
          0.299 * s.data[o] + 0.587 * s.data[o + 1] + 0.114 * s.data[o + 2]
        );
      }
      return;
    }

    if (code === COLOR_RGBA2RGB) {
      d.matType = CV_8UC3;
      d.channels = 3;
      d.data = new Uint8Array(pixels * 3);
      for (let i = 0; i < pixels; i++) {
        const so = i * 4;
        const doff = i * 3;
        d.data[doff] = s.data[so];
        d.data[doff + 1] = s.data[so + 1];
        d.data[doff + 2] = s.data[so + 2];
      }
    }
  },
  resize(
    src: CvMat,
    dst: CvMat,
    dsize: CvSize,
    _fx = 0,
    _fy = 0,
    interpolation = INTER_LINEAR
  ): void {
    const s = src as PureMat;
    const d = dst as PureMat;
    const dstW = Math.max(1, Math.round(dsize.width));
    const dstH = Math.max(1, Math.round(dsize.height));
    d.rows = dstH;
    d.cols = dstW;
    d.matType = CV_32FC1;
    d.channels = 1;
    const srcBuf = asFloatBuffer(s);
    d.data32F = resizeFloatBuffer(srcBuf, s.cols, s.rows, dstW, dstH, interpolation);
    d.data = new Uint8Array(d.data32F.buffer);
    d.data64F = new Float64Array(0);
  },
  matchTemplate(
    image: CvMat,
    templ: CvMat,
    result: CvMat,
    _method: number
  ): void {
    const img = image as PureMat;
    const tmpl = templ as PureMat;
    const out = result as PureMat;
    const tw = tmpl.cols;
    const th = tmpl.rows;
    const outW = img.cols - tw + 1;
    const outH = img.rows - th + 1;
    if (outW <= 0 || outH <= 0) {
      out.rows = 0;
      out.cols = 0;
      out.matType = CV_32FC1;
      out.channels = 1;
      out.data32F = new Float32Array(0);
      out.data = new Uint8Array(0);
      return;
    }

    out.rows = outH;
    out.cols = outW;
    out.matType = CV_32FC1;
    out.channels = 1;
    out.data32F = new Float32Array(outW * outH);
    out.data = new Uint8Array(out.data32F.buffer);
    out.data64F = new Float64Array(0);

    const tBuf = asFloatBuffer(tmpl);
    const n = tw * th;
    let tSum = 0;
    for (let i = 0; i < n; i++) tSum += tBuf[i];
    const tMean = tSum / n;

    const tCentered = new Float32Array(n);
    let tSqSum = 0;
    for (let i = 0; i < n; i++) {
      const diff = tBuf[i] - tMean;
      tCentered[i] = diff;
      tSqSum += diff * diff;
    }
    if (tSqSum <= 1e-12) {
      return;
    }

    const { sum, sqSum } = getIntegralTables(img);
    const stride = img.cols + 1;
    const imgData = asFloatBuffer(img);
    const imgCols = img.cols;
    const invN = 1 / n;

    for (let y = 0; y < outH; y++) {
      const outRow = y * outW;
      for (let x = 0; x < outW; x++) {
        const iSum = boxSum(sum, stride, x, y, tw, th);
        const iSqSum = boxSum(sqSum, stride, x, y, tw, th);
        const iVar = Math.max(0, iSqSum - iSum * iSum * invN);
        const denom = Math.sqrt(iVar * tSqSum);
        if (denom <= 1e-12) {
          out.data32F[outRow + x] = 0;
          continue;
        }
        let num = 0;
        for (let ty = 0; ty < th; ty++) {
          const iOff = (y + ty) * imgCols + x;
          const tOff = ty * tw;
          for (let tx = 0; tx < tw; tx++) {
            num += imgData[iOff + tx] * tCentered[tOff + tx];
          }
        }
        out.data32F[outRow + x] = num / denom;
      }
    }
  },
  minMaxLoc(mat: CvMat): CvMinMaxLoc {
    const m = mat as PureMat;
    const buf = m.matType === CV_32FC1 ? m.data32F : m.data;
    const cols = Math.max(1, m.cols);
    if (buf.length === 0) {
      return {
        minVal: 0,
        maxVal: 0,
        minLoc: { x: 0, y: 0 },
        maxLoc: { x: 0, y: 0 },
      };
    }
    let minVal = Infinity;
    let maxVal = -Infinity;
    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i];
      if (v < minVal) {
        minVal = v;
        minIdx = i;
      }
      if (v > maxVal) {
        maxVal = v;
        maxIdx = i;
      }
    }
    return {
      minVal,
      maxVal,
      minLoc: { x: minIdx % cols, y: Math.floor(minIdx / cols) },
      maxLoc: { x: maxIdx % cols, y: Math.floor(maxIdx / cols) },
    };
  },
  Sobel(
    src: CvMat,
    dst: CvMat,
    _ddepth: number,
    dx: number,
    dy: number
  ): void {
    const s = src as PureMat;
    const d = dst as PureMat;
    const rows = s.rows;
    const cols = s.cols;
    d.rows = rows;
    d.cols = cols;
    d.matType = CV_32FC1;
    d.channels = 1;
    d.data32F = new Float32Array(rows * cols);
    d.data = new Uint8Array(d.data32F.buffer);
    d.data64F = new Float64Array(0);

    const buf = asFloatBuffer(s);
    const at = (r: number, c: number) =>
      buf[
        Math.max(0, Math.min(rows - 1, r)) * cols +
          Math.max(0, Math.min(cols - 1, c))
      ];

    if (dx === 1 && dy === 0) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          d.data32F[y * cols + x] =
            -at(y - 1, x - 1) +
            at(y - 1, x + 1) -
            2 * at(y, x - 1) +
            2 * at(y, x + 1) -
            at(y + 1, x - 1) +
            at(y + 1, x + 1);
        }
      }
    } else if (dx === 0 && dy === 1) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          d.data32F[y * cols + x] =
            -at(y - 1, x - 1) -
            2 * at(y - 1, x) -
            at(y - 1, x + 1) +
            at(y + 1, x - 1) +
            2 * at(y + 1, x) +
            at(y + 1, x + 1);
        }
      }
    }
  },
  magnitude(x: CvMat, y: CvMat, mag: CvMat): void {
    const mx = x as PureMat;
    const my = y as PureMat;
    const out = mag as PureMat;
    out.rows = mx.rows;
    out.cols = mx.cols;
    out.matType = CV_32FC1;
    out.channels = 1;
    out.data32F = new Float32Array(mx.rows * mx.cols);
    out.data = new Uint8Array(out.data32F.buffer);
    out.data64F = new Float64Array(0);
    for (let i = 0; i < out.data32F.length; i++) {
      out.data32F[i] = Math.hypot(mx.data32F[i], my.data32F[i]);
    }
  },
  meanStdDev(src: CvMat, mean: CvMat, stddev: CvMat): void {
    const s = src as PureMat;
    const m = mean as PureMat;
    const sd = stddev as PureMat;
    const buf = s.matType === CV_32FC1 ? s.data32F : s.data;
    const n = buf.length;
    m.rows = 1;
    m.cols = 1;
    m.data64F = new Float64Array(1);
    sd.rows = 1;
    sd.cols = 1;
    sd.data64F = new Float64Array(1);
    if (n === 0) return;

    let sum = 0;
    for (let i = 0; i < n; i++) sum += buf[i];
    const avg = sum / n;
    let sq = 0;
    for (let i = 0; i < n; i++) {
      const diff = buf[i] - avg;
      sq += diff * diff;
    }
    m.data64F[0] = avg;
    sd.data64F[0] = Math.sqrt(sq / n);
  },
  getStructuringElement(_shape: number, ksize: CvSize): CvMat {
    const kw = Math.max(1, Math.round(ksize.width));
    const kh = Math.max(1, Math.round(ksize.height));
    const mat = new PureMat(kh, kw, CV_8UC1);
    const rx = (kw - 1) / 2;
    const ry = (kh - 1) / 2;
    for (let y = 0; y < kh; y++) {
      for (let x = 0; x < kw; x++) {
        const nx = rx > 0 ? (x - rx) / rx : 0;
        const ny = ry > 0 ? (y - ry) / ry : 0;
        mat.data[y * kw + x] = nx * nx + ny * ny <= 1.0001 ? 1 : 0;
      }
    }
    return mat;
  },
  dilate(src: CvMat, dst: CvMat, kernel: CvMat): void {
    const s = src as PureMat;
    const d = dst as PureMat;
    const k = kernel as PureMat;
    const rows = s.rows;
    const cols = s.cols;
    const kh = k.rows;
    const kw = k.cols;
    const cy = Math.floor(kh / 2);
    const cx = Math.floor(kw / 2);

    d.rows = rows;
    d.cols = cols;
    d.matType = CV_32FC1;
    d.channels = 1;
    d.data32F = new Float32Array(rows * cols);
    d.data = new Uint8Array(d.data32F.buffer);
    d.data64F = new Float64Array(0);

    const buf = asFloatBuffer(s);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let best = -Infinity;
        for (let ky = 0; ky < kh; ky++) {
          const sy = y + ky - cy;
          if (sy < 0 || sy >= rows) continue;
          for (let kx = 0; kx < kw; kx++) {
            if (!k.data[ky * kw + kx]) continue;
            const sx = x + kx - cx;
            if (sx < 0 || sx >= cols) continue;
            const v = buf[sy * cols + sx];
            if (v > best) best = v;
          }
        }
        d.data32F[y * cols + x] = best === -Infinity ? buf[y * cols + x] : best;
      }
    }
  },
  inpaint(
    src: CvMat,
    inpaintMask: CvMat,
    dst: CvMat,
    inpaintRadius: number
  ): void {
    const s = src as PureMat;
    const mask = inpaintMask as PureMat;
    const d = dst as PureMat;
    const rows = s.rows;
    const cols = s.cols;
    const total = rows * cols;

    d.rows = rows;
    d.cols = cols;
    d.matType = CV_8UC3;
    d.channels = 3;
    d.data = new Uint8Array(total * 3);
    d.data.set(s.data);
    d.data32F = new Float32Array(0);
    d.data64F = new Float64Array(0);

    const r = new Float32Array(total);
    const g = new Float32Array(total);
    const b = new Float32Array(total);
    const masked = new Uint8Array(total);
    const known = new Uint8Array(total);

    let unknownCount = 0;
    for (let i = 0; i < total; i++) {
      const o = i * 3;
      r[i] = s.data[o];
      g[i] = s.data[o + 1];
      b[i] = s.data[o + 2];
      if (mask.data[i] > 0) {
        masked[i] = 1;
        known[i] = 0;
        unknownCount++;
      } else {
        known[i] = 1;
      }
    }

    if (unknownCount === 0) return;

    const sampleRad = Math.max(2, Math.min(6, Math.round(inpaintRadius)));
    const maskedIndices: number[] = [];
    for (let i = 0; i < total; i++) {
      if (masked[i]) maskedIndices.push(i);
    }

    // 1. Inward onion-peel initialization from known boundary
    let remaining = unknownCount;
    const nextKnown: number[] = [];
    let guard = 0;
    while (remaining > 0 && guard < Math.max(rows, cols)) {
      guard++;
      nextKnown.length = 0;
      for (let idx = 0; idx < maskedIndices.length; idx++) {
        const p = maskedIndices[idx];
        if (known[p]) continue;
        const py = Math.floor(p / cols);
        const px = p % cols;
        // Check 8-neighborhood for at least one known pixel
        let hasKnownNeighbor = false;
        for (let dy = -1; dy <= 1 && !hasKnownNeighbor; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= rows) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = px + dx;
            if (nx < 0 || nx >= cols) continue;
            if (known[ny * cols + nx]) {
              hasKnownNeighbor = true;
              break;
            }
          }
        }
        if (!hasKnownNeighbor) continue;

        let wSum = 0;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        for (let dy = -sampleRad; dy <= sampleRad; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= rows) continue;
          for (let dx = -sampleRad; dx <= sampleRad; dx++) {
            const d2 = dx * dx + dy * dy;
            if (d2 === 0 || d2 > sampleRad * sampleRad) continue;
            const nx = px + dx;
            if (nx < 0 || nx >= cols) continue;
            const np = ny * cols + nx;
            if (!known[np]) continue;
            const w = 1 / (d2 + 0.5);
            wSum += w;
            rSum += r[np] * w;
            gSum += g[np] * w;
            bSum += b[np] * w;
          }
        }
        if (wSum > 0) {
          r[p] = rSum / wSum;
          g[p] = gSum / wSum;
          b[p] = bSum / wSum;
          nextKnown.push(p);
        }
      }
      if (nextKnown.length === 0) break;
      for (let i = 0; i < nextKnown.length; i++) {
        known[nextKnown[i]] = 1;
        remaining--;
      }
    }

    // 2. Harmonic relaxation across masked pixels for smooth seamless blending
    const offsets = [
      [-1, 0, 1],
      [1, 0, 1],
      [0, -1, 1],
      [0, 1, 1],
      [-1, -1, 0.707],
      [1, -1, 0.707],
      [-1, 1, 0.707],
      [1, 1, 0.707],
    ] as const;

    for (let iter = 0; iter < 16; iter++) {
      for (let idx = 0; idx < maskedIndices.length; idx++) {
        const p = maskedIndices[idx];
        const py = Math.floor(p / cols);
        const px = p % cols;
        let wSum = 0;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        for (let k = 0; k < offsets.length; k++) {
          const nx = px + offsets[k][0];
          const ny = py + offsets[k][1];
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
          const w = offsets[k][2];
          const np = ny * cols + nx;
          wSum += w;
          rSum += r[np] * w;
          gSum += g[np] * w;
          bSum += b[np] * w;
        }
        if (wSum > 0) {
          r[p] = rSum / wSum;
          g[p] = gSum / wSum;
          b[p] = bSum / wSum;
        }
      }
    }

    for (let idx = 0; idx < maskedIndices.length; idx++) {
      const p = maskedIndices[idx];
      const o = p * 3;
      d.data[o] = Math.max(0, Math.min(255, Math.round(r[p])));
      d.data[o + 1] = Math.max(0, Math.min(255, Math.round(g[p])));
      d.data[o + 2] = Math.max(0, Math.min(255, Math.round(b[p])));
    }
  },
  COLOR_RGBA2GRAY,
  COLOR_RGBA2RGB,
  CV_8UC1,
  CV_32F,
  CV_32FC1,
  INTER_AREA,
  INTER_LINEAR,
  TM_CCOEFF_NORMED,
  MORPH_ELLIPSE,
  INPAINT_NS,
};
