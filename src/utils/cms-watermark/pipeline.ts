/**
 * Pixel disruption pipeline (shake + stir + crush) copied from remove-gptx/src/lib/pipeline.ts,
 * plus pure-TypeScript RGBA implementations so it runs identically in Cloudflare Workers,
 * Node.js, and Browser Canvas.
 */

import type { RgbaImageDataLike } from './geminiShared';
import type { ProcessingOptions } from './types';

export const CRUSH_QUALITY_MIN = 0.5;
export const CRUSH_QUALITY_MAX = 0.98;

export const DEFAULT_OPTIONS: ProcessingOptions = {
  shake: {
    rotationRange: 0.5,
    scaleRange: [1.01, 1.02],
  },
  stir: {
    noiseAmplitude: 5,
  },
  crush: {
    quality: 0.98,
  },
};

export type RandomSource = () => number;

export interface GaussianNoiseSource {
  next(mean?: number, stdDev?: number): number;
}

/** Gaussian random number generator using the Box-Muller transform. */
export class GaussianRNG implements GaussianNoiseSource {
  private spare: number | null = null;
  private hasSpare = false;
  private readonly random: RandomSource;

  constructor(random: RandomSource = Math.random) {
    this.random = random;
  }

  next(mean = 0, stdDev = 1): number {
    if (this.hasSpare) {
      this.hasSpare = false;
      return this.spare! * stdDev + mean;
    }

    const u1 = Math.max(this.random(), Number.MIN_VALUE);
    const u2 = this.random();
    const mag = Math.sqrt(-2.0 * Math.log(u1));
    const z0 = mag * Math.cos(2.0 * Math.PI * u2);
    const z1 = mag * Math.sin(2.0 * Math.PI * u2);

    this.hasSpare = true;
    this.spare = z1;
    return z0 * stdDev + mean;
  }
}

export interface CanvasLike {
  width: number;
  height: number;
  convertToBlob?(options?: { type?: string; quality?: number }): Promise<Blob>;
  toBlob?(
    callback: (blob: Blob | null) => void,
    type?: string,
    quality?: number
  ): void;
}
export interface CanvasContextLike {
  canvas: { width: number; height: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fillStyle: any;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: 'low' | 'medium' | 'high';
  fillRect(x: number, y: number, w: number, h: number): void;
  save(): void;
  restore(): void;
  setTransform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number
  ): void;
  drawImage(image: unknown, dx: number, dy: number, dw: number, dh: number): void;
  getImageData(
    sx: number,
    sy: number,
    sw: number,
    sh: number
  ): RgbaImageDataLike;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  putImageData(imageData: any, dx: number, dy: number): void;
}

const nextTick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Pure-TypeScript RGBA affine shake (subtle sub-degree rotation + zoom crop),
 * safe for Cloudflare Workers and Node without Canvas or sharp.
 */
export function applyShakeRgba(
  image: RgbaImageDataLike,
  options: ProcessingOptions['shake'] = DEFAULT_OPTIONS.shake,
  random: RandomSource = Math.random
): void {
  const { width, height, data } = image;
  if (width < 2 || height < 2) return;
  const { rotationRange, scaleRange } = options ?? DEFAULT_OPTIONS.shake!;
  const angleRad = ((random() * 2 - 1) * (rotationRange * Math.PI)) / 180;
  const scale = scaleRange[0] + random() * (scaleRange[1] - scaleRange[0]);

  const cos = Math.cos(angleRad) / scale;
  const sin = Math.sin(angleRad) / scale;
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;

  const src = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const sx = cx + dx * cos + dy * sin;
      const sy = cy - dx * sin + dy * cos;
      const dstIdx = (y * width + x) * 4;

      if (sx < 0 || sx > width - 1 || sy < 0 || sy > height - 1) {
        data[dstIdx] = 255;
        data[dstIdx + 1] = 255;
        data[dstIdx + 2] = 255;
        data[dstIdx + 3] = 255;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(width - 1, x0 + 1);
      const y1 = Math.min(height - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      data[dstIdx] = Math.round(
        src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11
      );
      data[dstIdx + 1] = Math.round(
        src[i00 + 1] * w00 +
          src[i10 + 1] * w10 +
          src[i01 + 1] * w01 +
          src[i11 + 1] * w11
      );
      data[dstIdx + 2] = Math.round(
        src[i00 + 2] * w00 +
          src[i10 + 2] * w10 +
          src[i01 + 2] * w01 +
          src[i11 + 2] * w11
      );
      data[dstIdx + 3] = Math.round(
        src[i00 + 3] * w00 +
          src[i10 + 3] * w10 +
          src[i01 + 3] * w01 +
          src[i11 + 3] * w11
      );
    }
  }
}

/**
 * Pure-TypeScript RGBA Gaussian noise stir on RGB channels (alpha preserved).
 */
export function applyStirRgba(
  image: RgbaImageDataLike,
  options: ProcessingOptions['stir'] = DEFAULT_OPTIONS.stir,
  rng: GaussianNoiseSource = new GaussianRNG()
): void {
  const { noiseAmplitude } = options ?? DEFAULT_OPTIONS.stir!;
  const stdDev = noiseAmplitude / 3;
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = clampByte(data[i] + rng.next(0, stdDev));
    data[i + 1] = clampByte(data[i + 1] + rng.next(0, stdDev));
    data[i + 2] = clampByte(data[i + 2] + rng.next(0, stdDev));
  }
}

export async function applyShake(
  ctx: CanvasContextLike,
  image: unknown,
  options: ProcessingOptions['shake'] = DEFAULT_OPTIONS.shake,
  signal?: AbortSignal,
  random: RandomSource = Math.random
): Promise<void> {
  signal?.throwIfAborted();
  const { width, height } = ctx.canvas;
  const { rotationRange, scaleRange } = options ?? DEFAULT_OPTIONS.shake!;

  const angleRad = ((random() * 2 - 1) * (rotationRange * Math.PI)) / 180;
  const scale = scaleRange[0] + random() * (scaleRange[1] - scaleRange[0]);

  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const centerX = width / 2;
  const centerY = height / 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.setTransform(
    scale * cos,
    scale * sin,
    -scale * sin,
    scale * cos,
    centerX - centerX * scale * cos + centerY * scale * sin,
    centerY - centerX * scale * sin - centerY * scale * cos
  );

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  ctx.restore();

  signal?.throwIfAborted();
  await nextTick();
}

export async function applyStir(
  ctx: CanvasContextLike,
  options: ProcessingOptions['stir'] = DEFAULT_OPTIONS.stir,
  signal?: AbortSignal,
  rng: GaussianNoiseSource = new GaussianRNG()
): Promise<void> {
  signal?.throwIfAborted();
  const { width, height } = ctx.canvas;
  const { noiseAmplitude } = options ?? DEFAULT_OPTIONS.stir!;
  const stdDev = noiseAmplitude / 3;
  const rowsPerChunk = Math.max(1, Math.floor(65_536 / width));

  for (let y = 0; y < height; y += rowsPerChunk) {
    signal?.throwIfAborted();
    const chunkHeight = Math.min(rowsPerChunk, height - y);
    const imageData = ctx.getImageData(0, y, width, chunkHeight);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = clampByte(data[i] + rng.next(0, stdDev));
      data[i + 1] = clampByte(data[i + 1] + rng.next(0, stdDev));
      data[i + 2] = clampByte(data[i + 2] + rng.next(0, stdDev));
    }
    ctx.putImageData(imageData, 0, y);
    await nextTick();
  }

  signal?.throwIfAborted();
}

export async function applyCrush(
  canvas: CanvasLike,
  options: ProcessingOptions['crush'] = DEFAULT_OPTIONS.crush,
  signal?: AbortSignal,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg'
): Promise<Blob> {
  signal?.throwIfAborted();
  const { quality } = options ?? DEFAULT_OPTIONS.crush!;
  const clampedQuality = Math.max(
    CRUSH_QUALITY_MIN,
    Math.min(CRUSH_QUALITY_MAX, quality)
  );

  if (typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: mimeType, quality: clampedQuality });
  }

  return new Promise<Blob>((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas encoding is unavailable in this environment'));
      return;
    }
    canvas.toBlob(
      (blob: Blob | null) => {
        if (!blob) {
          reject(new Error('Canvas encoding produced no output'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      clampedQuality
    );
  });
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}
