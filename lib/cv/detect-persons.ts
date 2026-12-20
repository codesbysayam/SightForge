'use client';

import type { CocoSsdModel } from './model-loader';

export interface PersonDetection {
  label: string;
  score: number;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export async function detectPersons(
  model: CocoSsdModel,
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  minScore = 0.35
): Promise<PersonDetection[]> {
  if (!source || typeof source !== 'object') return [];

  if (
    typeof HTMLVideoElement !== 'undefined' &&
    source instanceof HTMLVideoElement
  ) {
    if (source.readyState < 2 || source.videoWidth <= 0 || source.videoHeight <= 0) {
      return [];
    }
  } else if (
    typeof HTMLImageElement !== 'undefined' &&
    source instanceof HTMLImageElement
  ) {
    if (!source.complete || source.naturalWidth <= 0 || source.naturalHeight <= 0) {
      return [];
    }
  } else if (
    !Number.isFinite(source.width) ||
    !Number.isFinite(source.height) ||
    source.width <= 0 ||
    source.height <= 0
  ) {
    return [];
  }

  const threshold = Number.isFinite(minScore)
    ? Math.min(1, Math.max(0, minScore))
    : 0.35;
  const predictions = await model.detect(source, 20, Math.max(0.05, threshold * 0.7));

  if (!Array.isArray(predictions)) return [];

  return predictions
    .filter((prediction) => {
      if (
        !prediction ||
        typeof prediction.class !== 'string' ||
        prediction.class.trim().toLowerCase() !== 'person' ||
        !Number.isFinite(prediction.score) ||
        prediction.score < threshold ||
        !Array.isArray(prediction.bbox) ||
        prediction.bbox.length < 4
      ) {
        return false;
      }

      const [x, y, width, height] = prediction.bbox;
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0
      ) {
        return false;
      }

      const area = width * height;
      const aspect = width / height;
      return Number.isFinite(area) && area >= 2400 && aspect >= 0.22 && aspect <= 3.2;
    })
    .map((prediction) => ({
      label: 'Person',
      score: prediction.score,
      bbox: {
        x: prediction.bbox[0],
        y: prediction.bbox[1],
        width: prediction.bbox[2],
        height: prediction.bbox[3],
      },
    }));
}
