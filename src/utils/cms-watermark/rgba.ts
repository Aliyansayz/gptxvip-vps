/**
 * Copied from remove-gptx/src/lib/engine/rgba.ts.
 */

import type { RgbaImageDataLike } from './geminiShared';
import type { GeminiWatermarkRegion } from './types';

export function cropRgba(
  image: RgbaImageDataLike,
  region: GeminiWatermarkRegion
): RgbaImageDataLike {
  const pixels = new Uint8ClampedArray(region.width * region.height * 4);
  for (let y = 0; y < region.height; y++) {
    const start = ((region.y + y) * image.width + region.x) * 4;
    pixels.set(
      image.data.subarray(start, start + region.width * 4),
      y * region.width * 4
    );
  }
  const ImageDataCtor = (
    globalThis as {
      ImageData?: new (
        data: Uint8ClampedArray,
        sw: number,
        sh: number
      ) => RgbaImageDataLike;
    }
  ).ImageData;
  if (typeof ImageDataCtor === 'function') {
    return new ImageDataCtor(pixels, region.width, region.height);
  }
  return {
    data: pixels,
    width: region.width,
    height: region.height,
  };
}
