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
  if (source instanceof HTMLVideoElement) {
    if (source.readyState < 2 || source.videoWidth === 0 || source.videoHeight === 0) {
      return [];
    }
  } else if (source instanceof HTMLImageElement) {
    if (!source.complete || source.naturalWidth === 0 || source.naturalHeight === 0) {
      return [];
    }
  } else if (source.width === 0 || source.height === 0) {
    return [];
  }

  const predictions = await model.detect(source, 20, Math.max(0.05, minScore * 0.7));

  return predictions
    .filter((prediction) => {
      if (prediction.class.trim().toLowerCase() !== 'person' || prediction.score < minScore) {
        return false;
      }
      const [, , bw, bh] = prediction.bbox;
      if (!Number.isFinite(bw) || !Number.isFinite(bh) || bw <= 0 || bh <= 0) {
        return false;
      }
      const area = bw * bh;
      const aspect = bw / Math.max(1, bh);
      return area >= 2400 && aspect >= 0.22 && aspect <= 3.2;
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
