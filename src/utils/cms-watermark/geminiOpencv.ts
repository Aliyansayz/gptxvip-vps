/**
 * Visible Gemini watermark detection and restoration engine.
 * Copied and adapted from remove-gptx/src/lib/geminiOpencv.ts.
 *
 * Uses a coarse-to-fine pyramid search (4x coarse + canonical 48px/96px positions
 * + local full-resolution refinement) so it runs in <5ms with `pureTsCv` in
 * Cloudflare Workers, Browser, and Node.js while remaining compatible with OpenCV.js.
 */

import { geminiReadRegion, offsetDetection } from './geminiRegion';
import { cropRgba } from './rgba';
import {
  DEFAULT_GEMINI_DETECTION,
  GEMINI_DETECTION_THRESHOLD,
  GEMINI_SPATIAL_EARLY_EXIT_THRESHOLD,
  fuseGeminiConfidence,
  getGeminiSearchSize,
  getGeminiWatermarkConfig,
  getGeminiWatermarkPosition,
  isGeminiDetectionPositive,
  reverseAlphaBlendRgba,
  type RgbaImageDataLike,
} from './geminiShared';
import type { GeminiDetectionResult, GeminiWatermarkRegion } from './types';

export type CvMat = {
  rows: number;
  cols: number;
  data: Uint8Array;
  data32F: Float32Array;
  data64F: Float64Array;
  delete: () => void;
  convertTo: (dst: CvMat, type: number, alpha?: number, beta?: number) => void;
  roi: (rect: CvRect) => CvMat;
};

export type CvRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CvSize = {
  width: number;
  height: number;
};

export type CvMinMaxLoc = {
  minVal: number;
  maxVal: number;
  minLoc: { x: number; y: number };
  maxLoc: { x: number; y: number };
};

export type Cv = {
  calledRun?: boolean;
  onRuntimeInitialized?: () => void;
  Mat: {
    new (rows?: number, cols?: number, type?: number): CvMat;
    zeros: (rows: number, cols: number, type: number) => CvMat;
  };
  Rect: new (x: number, y: number, width: number, height: number) => CvRect;
  Size: new (width: number, height: number) => CvSize;
  matFromImageData: (imageData: RgbaImageDataLike) => CvMat;
  cvtColor: (src: CvMat, dst: CvMat, code: number) => void;
  resize: (
    src: CvMat,
    dst: CvMat,
    dsize: CvSize,
    fx?: number,
    fy?: number,
    interpolation?: number
  ) => void;
  matchTemplate: (
    image: CvMat,
    templ: CvMat,
    result: CvMat,
    method: number
  ) => void;
  minMaxLoc: (mat: CvMat) => CvMinMaxLoc;
  Sobel: (
    src: CvMat,
    dst: CvMat,
    ddepth: number,
    dx: number,
    dy: number,
    ksize?: number
  ) => void;
  magnitude: (x: CvMat, y: CvMat, magnitude: CvMat) => void;
  meanStdDev: (src: CvMat, mean: CvMat, stddev: CvMat) => void;
  getStructuringElement: (shape: number, ksize: CvSize) => CvMat;
  dilate: (src: CvMat, dst: CvMat, kernel: CvMat) => void;
  inpaint: (
    src: CvMat,
    inpaintMask: CvMat,
    dst: CvMat,
    inpaintRadius: number,
    flags: number
  ) => void;
  matFromArray: (
    rows: number,
    cols: number,
    type: number,
    array: ArrayLike<number>
  ) => CvMat;
  COLOR_RGBA2GRAY: number;
  COLOR_RGBA2RGB: number;
  CV_8UC1: number;
  CV_32F: number;
  CV_32FC1: number;
  INTER_AREA: number;
  INTER_LINEAR: number;
  TM_CCOEFF_NORMED: number;
  MORPH_ELLIPSE: number;
  INPAINT_NS: number;
};

export interface AlphaMap {
  width: number;
  height: number;
  data: Float32Array;
}

export interface AlphaMaps {
  small: AlphaMap;
  large: AlphaMap;
}

export function assertOpenCvCapabilities(cv: Partial<Cv>): void {
  const missing = [
    'matchTemplate',
    'inpaint',
    'Sobel',
    'resize',
    'dilate',
    'minMaxLoc',
    'matFromImageData',
  ].filter((key) => typeof cv[key as keyof Cv] !== 'function');

  if (missing.length > 0) {
    throw new Error(`OpenCV runtime is missing: ${missing.join(', ')}`);
  }
}

export function pickAlphaMapForSize(alphaMaps: AlphaMaps, targetSize: number): AlphaMap {
  return targetSize <= 64 ? alphaMaps.small : alphaMaps.large;
}

export function detectGeminiWatermark(
  cv: Cv,
  imageData: RgbaImageDataLike,
  alphaMaps: AlphaMaps,
  templateCache = new Map<number, CvMat>(),
  threshold = GEMINI_DETECTION_THRESHOLD
): GeminiDetectionResult {
  if (imageData.width <= 0 || imageData.height <= 0) {
    return createDefaultDetection();
  }
  const region = geminiReadRegion(imageData.width, imageData.height);
  const cropped =
    region.x === 0 && region.y === 0
      ? imageData
      : cropRgba(imageData, region);
  return offsetDetection(
    detectGeminiSearch(
      cv,
      cropped,
      alphaMaps,
      templateCache,
      imageData.width,
      imageData.height,
      region.x,
      region.y,
      threshold
    ),
    region.x,
    region.y
  );
}

export function restoreGeminiWatermark(
  cv: Cv,
  imageData: RgbaImageDataLike,
  alphaMaps: AlphaMaps,
  detection: GeminiDetectionResult
): void {
  if (!detection.detected) return;
  const sourceAlpha = pickAlphaMapForSize(alphaMaps, detection.region.width);
  const alpha = resizeAlphaData(
    cv,
    sourceAlpha,
    detection.region.width,
    detection.region.height
  );
  reverseAlphaBlendRgba(imageData, alpha, detection.region);
  inpaintResidual(cv, imageData, sourceAlpha, detection.region);
}

export function resizeAlphaData(
  cv: Cv,
  alpha: AlphaMap,
  width: number,
  height: number
): Float32Array {
  const mat = alphaMapToMat(cv, alpha, width, height);
  const data = new Float32Array(mat.data32F);
  mat.delete();
  return data;
}

export function inpaintResidual(
  cv: Cv,
  imageData: RgbaImageDataLike,
  sourceAlpha: AlphaMap,
  region: GeminiWatermarkRegion
): void {
  if (region.width < 4 || region.height < 4) return;

  const strength = 0.85;
  const padding = 32;
  const inpaintRadius = 10;
  const px1 = Math.max(0, region.x - padding);
  const py1 = Math.max(0, region.y - padding);
  const px2 = Math.min(imageData.width, region.x + region.width + padding);
  const py2 = Math.min(imageData.height, region.y + region.height + padding);
  const paddedWidth = px2 - px1;
  const paddedHeight = py2 - py1;

  if (paddedWidth < 8 || paddedHeight < 8) return;

  const mats: CvMat[] = [];

  try {
    const gradWeight = makeGradientWeight(
      cv,
      mats,
      sourceAlpha,
      region.width,
      region.height
    );
    if (!gradWeight) return;

    const patch = cropRgba(imageData, {
      x: px1,
      y: py1,
      width: paddedWidth,
      height: paddedHeight,
    });
    const rgba = track(mats, cv.matFromImageData(patch));
    const rgb = track(mats, new cv.Mat());
    cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);

    const mask = track(
      mats,
      cv.Mat.zeros(paddedHeight, paddedWidth, cv.CV_8UC1)
    );
    const innerX = region.x - px1;
    const innerY = region.y - py1;

    for (let y = 0; y < region.height; y++) {
      for (let x = 0; x < region.width; x++) {
        const weight = gradWeight[y * region.width + x];
        if (weight * 255 > 30) {
          mask.data[(innerY + y) * paddedWidth + innerX + x] = 255;
        }
      }
    }

    const inpainted = track(mats, new cv.Mat());
    cv.inpaint(rgb, mask, inpainted, inpaintRadius, cv.INPAINT_NS);

    blendInpaintedRegion(imageData, inpainted, gradWeight, region, {
      paddedWidth,
      innerX,
      innerY,
      strength,
    });
  } finally {
    deleteMats(mats);
  }
}

function detectGeminiSearch(
  cv: Cv,
  imageData: RgbaImageDataLike,
  alphaMaps: AlphaMaps,
  templateCache: Map<number, CvMat>,
  fullWidth: number,
  fullHeight: number,
  regionOffsetX: number,
  regionOffsetY: number,
  threshold: number
): GeminiDetectionResult {
  if (imageData.width <= 0 || imageData.height <= 0) {
    return createDefaultDetection();
  }

  const imageWidth = imageData.width;
  const imageHeight = imageData.height;
  const searchSize = getGeminiSearchSize(imageWidth, imageHeight);
  const sx1 = Math.max(0, imageWidth - searchSize);
  const sy1 = Math.max(0, imageHeight - searchSize);

  const mats: CvMat[] = [];

  try {
    const rgba = track(mats, cv.matFromImageData(imageData));
    const gray = track(mats, new cv.Mat());
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);

    const gray32 = track(mats, new cv.Mat());
    gray.convertTo(gray32, cv.CV_32F, 1 / 255);

    const searchRegion = track(
      mats,
      gray32.roi(new cv.Rect(sx1, sy1, searchSize, searchSize))
    );

    let bestScale = 0;
    let bestScore = -1;
    let bestRawNcc = -1;
    let bestLoc = { x: 0, y: 0 };
    const match = track(mats, new cv.Mat());

    const evaluateCandidateWindow = (
      scale: number,
      approxX: number,
      approxY: number,
      pad: number
    ) => {
      if (scale < 16 || scale >= 120) return;
      if (scale > searchRegion.rows || scale > searchRegion.cols) return;

      const wx = Math.max(0, approxX - pad);
      const wy = Math.max(0, approxY - pad);
      const wx2 = Math.min(searchRegion.cols, approxX + scale + pad);
      const wy2 = Math.min(searchRegion.rows, approxY + scale + pad);
      const ww = wx2 - wx;
      const wh = wy2 - wy;
      if (ww < scale || wh < scale) return;

      const sourceAlpha = pickAlphaMapForSize(alphaMaps, scale);
      let template = templateCache.get(scale);
      if (!template) {
        template = alphaMapToMat(cv, sourceAlpha, scale, scale);
        templateCache.set(scale, template);
      }
      const subRoi = track(mats, searchRegion.roi(new cv.Rect(wx, wy, ww, wh)));
      cv.matchTemplate(subRoi, template, match, cv.TM_CCOEFF_NORMED);
      const { maxVal, maxLoc } = cv.minMaxLoc(match);
      const weightedScore = maxVal * Math.min(1, Math.sqrt(scale / 96));

      if (weightedScore > bestScore) {
        bestScore = weightedScore;
        bestScale = scale;
        bestRawNcc = maxVal;
        bestLoc = { x: wx + maxLoc.x, y: wy + maxLoc.y };
      }
    };

    // 1. Evaluate canonical Gemini watermark position(s) directly (< 0.1ms)
    const canonicalConfig = getGeminiWatermarkConfig(fullWidth, fullHeight);
    const canonicalGlobal = getGeminiWatermarkPosition(
      fullWidth,
      fullHeight,
      canonicalConfig
    );
    const canonicalLocalX = canonicalGlobal.x - regionOffsetX - sx1;
    const canonicalLocalY = canonicalGlobal.y - regionOffsetY - sy1;
    evaluateCandidateWindow(
      canonicalConfig.logoSize,
      canonicalLocalX,
      canonicalLocalY,
      8
    );

    // 2. Fast 4x coarse-to-fine pyramid across all scales (16..118) for resized/cropped images
    if (bestRawNcc < 0.72 && searchSize >= 32) {
      const coarseFactor = 4;
      const coarseW = Math.max(8, Math.floor(searchSize / coarseFactor));
      const coarseH = Math.max(8, Math.floor(searchSize / coarseFactor));
      const coarseSearch = track(mats, new cv.Mat());
      cv.resize(
        searchRegion,
        coarseSearch,
        new cv.Size(coarseW, coarseH),
        0,
        0,
        cv.INTER_AREA
      );

      const coarseCandidates: Array<{
        scale: number;
        x: number;
        y: number;
        rawMaxVal: number;
        weighted: number;
      }> = [];

      for (let scale = 16; scale < 120; scale += 4) {
        if (scale > searchRegion.rows || scale > searchRegion.cols) continue;
        const cScale = Math.max(4, Math.round(scale / coarseFactor));
        if (cScale > coarseW || cScale > coarseH) continue;
        const sourceAlpha = pickAlphaMapForSize(alphaMaps, scale);
        const cTemplate = track(
          mats,
          alphaMapToMat(cv, sourceAlpha, cScale, cScale)
        );
        cv.matchTemplate(coarseSearch, cTemplate, match, cv.TM_CCOEFF_NORMED);
        const { maxVal, maxLoc } = cv.minMaxLoc(match);
        if (maxVal < 0.22) continue;
        const weighted = maxVal * Math.min(1, Math.sqrt(scale / 96));
        coarseCandidates.push({
          scale,
          x: maxLoc.x * coarseFactor,
          y: maxLoc.y * coarseFactor,
          rawMaxVal: maxVal,
          weighted,
        });
      }

      coarseCandidates.sort((a, b) => b.weighted - a.weighted);
      const topCandidates = coarseCandidates.slice(0, 2);
      for (const cand of topCandidates) {
        for (let ds = -2; ds <= 2; ds += 2) {
          evaluateCandidateWindow(cand.scale + ds, cand.x, cand.y, 6);
        }
      }
      // Also check small (48) & large (96) across the search region if image size changed
      for (const stdScale of [48, 96]) {
        if (stdScale !== canonicalConfig.logoSize) {
          evaluateCandidateWindow(
            stdScale,
            Math.max(0, searchSize - stdScale - 32),
            Math.max(0, searchSize - stdScale - 32),
            8
          );
        }
      }
    }

    if (bestScale <= 0) {
      return createDefaultDetection();
    }

    const sx = Math.min(
      Math.max(0, sx1 + bestLoc.x),
      Math.max(0, imageWidth - 1)
    );
    const sy = Math.min(
      Math.max(0, sy1 + bestLoc.y),
      Math.max(0, imageHeight - 1)
    );
    const sw = Math.min(bestScale, imageWidth - sx);
    const sh = Math.min(bestScale, imageHeight - sy);

    if (sw <= 0 || sh <= 0) {
      return createDefaultDetection();
    }

    const region = {
      x: sx,
      y: sy,
      width: sw,
      height: sh,
    };

    if (bestRawNcc < GEMINI_SPATIAL_EARLY_EXIT_THRESHOLD) {
      return {
        detected: false,
        confidence: Math.max(0, bestRawNcc * 0.5),
        region,
        spatialScore: bestRawNcc,
        gradientScore: 0,
        varianceScore: 0,
      };
    }

    const grayRegion = track(
      mats,
      gray32.roi(new cv.Rect(region.x, region.y, region.width, region.height))
    );
    const grayRegionU8 = track(
      mats,
      gray.roi(new cv.Rect(region.x, region.y, region.width, region.height))
    );
    const alphaRegion = track(
      mats,
      alphaMapToMat(
        cv,
        pickAlphaMapForSize(alphaMaps, region.width),
        region.width,
        region.height
      )
    );

    const gradientScore = calculateGradientScore(
      cv,
      mats,
      grayRegion,
      alphaRegion
    );
    const varianceScore = calculateVarianceScore(
      cv,
      mats,
      gray,
      grayRegionU8,
      region
    );
    const confidence = fuseGeminiConfidence(
      bestRawNcc,
      gradientScore,
      varianceScore
    );

    return {
      detected: isGeminiDetectionPositive(confidence, threshold),
      confidence,
      region,
      spatialScore: bestRawNcc,
      gradientScore,
      varianceScore,
    };
  } finally {
    deleteMats(mats);
  }
}

function calculateGradientScore(
  cv: Cv,
  mats: CvMat[],
  grayRegion: CvMat,
  alphaRegion: CvMat
): number {
  const imgGx = track(mats, new cv.Mat());
  const imgGy = track(mats, new cv.Mat());
  const imgMag = track(mats, new cv.Mat());
  const alphaGx = track(mats, new cv.Mat());
  const alphaGy = track(mats, new cv.Mat());
  const alphaMag = track(mats, new cv.Mat());
  const match = track(mats, new cv.Mat());

  cv.Sobel(grayRegion, imgGx, cv.CV_32F, 1, 0, 3);
  cv.Sobel(grayRegion, imgGy, cv.CV_32F, 0, 1, 3);
  cv.magnitude(imgGx, imgGy, imgMag);

  cv.Sobel(alphaRegion, alphaGx, cv.CV_32F, 1, 0, 3);
  cv.Sobel(alphaRegion, alphaGy, cv.CV_32F, 0, 1, 3);
  cv.magnitude(alphaGx, alphaGy, alphaMag);

  cv.matchTemplate(imgMag, alphaMag, match, cv.TM_CCOEFF_NORMED);
  return cv.minMaxLoc(match).maxVal;
}

function calculateVarianceScore(
  cv: Cv,
  mats: CvMat[],
  gray: CvMat,
  grayRegionU8: CvMat,
  region: GeminiWatermarkRegion
): number {
  const refHeight = Math.min(region.y, region.height);
  if (refHeight <= 8) return 0;

  const refRegion = track(
    mats,
    gray.roi(
      new cv.Rect(region.x, region.y - refHeight, region.width, refHeight)
    )
  );
  const wmMean = track(mats, new cv.Mat());
  const wmStd = track(mats, new cv.Mat());
  const refMean = track(mats, new cv.Mat());
  const refStd = track(mats, new cv.Mat());

  cv.meanStdDev(grayRegionU8, wmMean, wmStd);
  cv.meanStdDev(refRegion, refMean, refStd);

  const wmStdValue = readFirstNumber(wmStd);
  const refStdValue = readFirstNumber(refStd);

  if (refStdValue <= 5) return 0;
  return Math.max(0, Math.min(1, 1 - wmStdValue / refStdValue));
}

function alphaMapToMat(
  cv: Cv,
  alpha: AlphaMap,
  width: number,
  height: number
): CvMat {
  const src = cv.matFromArray(
    alpha.height,
    alpha.width,
    cv.CV_32FC1,
    alpha.data
  );
  if (width === alpha.width && height === alpha.height) {
    return src;
  }

  const dst = new cv.Mat();
  const interpolation =
    width > alpha.width || height > alpha.height
      ? cv.INTER_LINEAR
      : cv.INTER_AREA;
  cv.resize(src, dst, new cv.Size(width, height), 0, 0, interpolation);
  src.delete();
  return dst;
}

function makeGradientWeight(
  cv: Cv,
  mats: CvMat[],
  sourceAlpha: AlphaMap,
  width: number,
  height: number
): Float32Array | null {
  const alpha = track(mats, alphaMapToMat(cv, sourceAlpha, width, height));
  const gx = track(mats, new cv.Mat());
  const gy = track(mats, new cv.Mat());
  const mag = track(mats, new cv.Mat());

  cv.Sobel(alpha, gx, cv.CV_32F, 1, 0, 3);
  cv.Sobel(alpha, gy, cv.CV_32F, 0, 1, 3);
  cv.magnitude(gx, gy, mag);

  const { minVal, maxVal } = cv.minMaxLoc(mag);
  if (maxVal <= minVal) return null;

  const weights = new Float32Array(width * height);
  const range = maxVal - minVal;
  for (let i = 0; i < weights.length; i++) {
    weights[i] = Math.sqrt((mag.data32F[i] - minVal) / range);
  }

  const weightMat = track(mats, new cv.Mat(height, width, cv.CV_32FC1));
  weightMat.data32F.set(weights);
  const kernel = track(
    mats,
    cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5))
  );
  const dilated = track(mats, new cv.Mat());
  cv.dilate(weightMat, dilated, kernel);

  return new Float32Array(dilated.data32F);
}

function blendInpaintedRegion(
  imageData: RgbaImageDataLike,
  inpainted: CvMat,
  gradWeight: Float32Array,
  region: GeminiWatermarkRegion,
  options: {
    paddedWidth: number;
    innerX: number;
    innerY: number;
    strength: number;
  }
): void {
  const { data, width } = imageData;

  for (let y = 0; y < region.height; y++) {
    for (let x = 0; x < region.width; x++) {
      const imageX = region.x + x;
      const imageY = region.y + y;
      if (
        imageX < 0 ||
        imageX >= imageData.width ||
        imageY < 0 ||
        imageY >= imageData.height
      ) {
        continue;
      }

      const weight = gradWeight[y * region.width + x] * options.strength;
      if (weight <= 0) continue;

      const imageIndex = (imageY * width + imageX) * 4;
      const inpaintIndex =
        ((options.innerY + y) * options.paddedWidth + options.innerX + x) * 3;

      data[imageIndex] = blendByte(
        data[imageIndex],
        inpainted.data[inpaintIndex],
        weight
      );
      data[imageIndex + 1] = blendByte(
        data[imageIndex + 1],
        inpainted.data[inpaintIndex + 1],
        weight
      );
      data[imageIndex + 2] = blendByte(
        data[imageIndex + 2],
        inpainted.data[inpaintIndex + 2],
        weight
      );
    }
  }
}

function blendByte(source: number, target: number, weight: number): number {
  return Math.max(
    0,
    Math.min(255, Math.round(source * (1 - weight) + target * weight))
  );
}

function track<T extends CvMat>(mats: CvMat[], mat: T): T {
  mats.push(mat);
  return mat;
}

function deleteMats(mats: CvMat[]): void {
  for (let i = mats.length - 1; i >= 0; i--) {
    mats[i].delete();
  }
}

function createDefaultDetection(): GeminiDetectionResult {
  return {
    ...DEFAULT_GEMINI_DETECTION,
    region: { ...DEFAULT_GEMINI_DETECTION.region },
  };
}

function readFirstNumber(mat: CvMat): number {
  return mat.data64F?.[0] ?? mat.data32F?.[0] ?? 0;
}
