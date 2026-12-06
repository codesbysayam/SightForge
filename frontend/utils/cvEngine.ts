'use client';

import { CVDetection, CVPose } from '../hooks/useCVFrame';

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function calculateIoU(boxA: BoundingBox, boxB: BoundingBox): number {
  const xA = Math.max(boxA.x1, boxB.x1);
  const yA = Math.max(boxA.y1, boxB.y1);
  const xB = Math.min(boxA.x2, boxB.x2);
  const yB = Math.min(boxA.y2, boxB.y2);

  const interArea = Math.max(0, xB - xA) * Math.max(0, yB - yA);
  const boxAArea = (boxA.x2 - boxA.x1) * (boxA.y2 - boxA.y1);
  const boxBArea = (boxB.x2 - boxB.x1) * (boxB.y2 - boxB.y1);

  const unionArea = boxAArea + boxBArea - interArea;
  if (unionArea <= 0) return 0;

  return interArea / unionArea;
}

interface TrackedObject {
  id: number;
  bbox: BoundingBox;
  className: string;
  confidence: number;
  age: number;
  hits: number;
}

/**
 * Lightweight client-side greedy IoU tracker for browser-local detections.
 * Note: This is NOT ByteTrack. Real Ultralytics ByteTrack runs in the Python backend.
 */
export class GreedyIoUTracker {
  private tracks: TrackedObject[] = [];
  private nextTrackId = 1;
  private maxAge: number;
  private matchThreshold: number;

  constructor(maxAge = 15, matchThreshold = 0.3) {
    this.maxAge = maxAge;
    this.matchThreshold = matchThreshold;
  }

  public setMatchThreshold(threshold: number): void {
    this.matchThreshold = Math.max(0.05, Math.min(0.95, threshold));
  }

  public reset(): void {
    this.tracks = [];
    this.nextTrackId = 1;
  }

  public update(
    detections: { bbox: BoundingBox; className: string; confidence: number }[]
  ): CVDetection[] {
    const matchedTrackIndices = new Set<number>();
    const matchedDetIndices = new Set<number>();
    const results: CVDetection[] = [];

    // Step 1: Greedily match incoming detections with existing tracks by highest IoU
    for (let d = 0; d < detections.length; d++) {
      const det = detections[d];
      let bestIoU = 0;
      let bestTrackIdx = -1;

      for (let t = 0; t < this.tracks.length; t++) {
        if (matchedTrackIndices.has(t)) continue;
        const track = this.tracks[t];
        if (track.className.toLowerCase() !== det.className.toLowerCase()) continue;

        const iou = calculateIoU(det.bbox, track.bbox);
        if (iou > bestIoU && iou >= this.matchThreshold) {
          bestIoU = iou;
          bestTrackIdx = t;
        }
      }

      if (bestTrackIdx !== -1) {
        matchedTrackIndices.add(bestTrackIdx);
        matchedDetIndices.add(d);

        const track = this.tracks[bestTrackIdx];
        track.bbox = det.bbox;
        track.confidence = det.confidence;
        track.age = 0;
        track.hits += 1;

        results.push({
          class_id: 0,
          class_name: det.className,
          confidence: Math.round(det.confidence * 100) / 100,
          x1: det.bbox.x1,
          y1: det.bbox.y1,
          x2: det.bbox.x2,
          y2: det.bbox.y2,
          track_id: track.id,
        });
      }
    }

    // Step 2: Initialize new tracks for unmatched detections
    for (let d = 0; d < detections.length; d++) {
      if (matchedDetIndices.has(d)) continue;
      const det = detections[d];

      const newId = this.nextTrackId++;
      this.tracks.push({
        id: newId,
        bbox: det.bbox,
        className: det.className,
        confidence: det.confidence,
        age: 0,
        hits: 1,
      });

      results.push({
        class_id: 0,
        class_name: det.className,
        confidence: Math.round(det.confidence * 100) / 100,
        x1: det.bbox.x1,
        y1: det.bbox.y1,
        x2: det.bbox.x2,
        y2: det.bbox.y2,
        track_id: newId,
      });
    }

    // Step 3: Age existing unmatched tracks and prune expired tracks
    for (let t = this.tracks.length - 1; t >= 0; t--) {
      if (!matchedTrackIndices.has(t)) {
        this.tracks[t].age += 1;
        if (this.tracks[t].age > this.maxAge) {
          this.tracks.splice(t, 1);
        }
      }
    }

    return results;
  }
}

interface CocoSsdPrediction {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

interface CocoSsdModel {
  detect(
    img: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    maxNumBoxes?: number,
    minScore?: number
  ): Promise<CocoSsdPrediction[]>;
}

export type CVEngineStatus =
  | 'INITIALIZING'
  | 'READY'
  | 'MODEL_UNAVAILABLE'
  | 'INFERENCE_ERROR'
  | 'CAMERA_BLOCKED';

/**
 * Client-side Computer Vision Engine (TensorFlow.js COCO-SSD).
 * Produces real object detections only; never fabricates pose keypoints or swallows model errors.
 */
class CVModelEngine {
  private model: CocoSsdModel | null = null;
  private loadingPromise: Promise<boolean> | null = null;
  private loadError: string | null = null;
  private tracker = new GreedyIoUTracker(15, 0.3);

  public getEngineName(): string {
    return 'COCO-SSD Edge';
  }

  public isLoading(): boolean {
    return this.loadingPromise !== null;
  }

  public async loadModel(): Promise<boolean> {
    if (this.model) return true;
    if (this.loadingPromise) return this.loadingPromise;

    if (typeof window === 'undefined') {
      throw new Error('MODEL_UNAVAILABLE: Browser runtime is required for client-side inference.');
    }

    this.loadingPromise = (async () => {
      try {
        this.loadError = null;

        const tf = await import('@tensorflow/tfjs');
        try {
          await tf.ready();
        } catch {
          await tf.setBackend('cpu');
          await tf.ready();
        }

        const cocoSsd = await import('@tensorflow-models/coco-ssd');
        this.model = await cocoSsd.load({ base: 'mobilenet_v2' });
        return true;
      } catch (e: unknown) {
        this.model = null;
        this.loadError =
          e instanceof Error
            ? e.message
            : 'Computer vision model initialization failed';
        throw new Error(`MODEL_UNAVAILABLE: ${this.loadError}`);
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  public isReady(): boolean {
    return this.model !== null;
  }

  public getLoadError(): string | null {
    return this.loadError;
  }

  public setMatchThreshold(threshold: number): void {
    this.tracker.setMatchThreshold(threshold);
  }

  public resetTracker(): void {
    this.tracker.reset();
  }

  public async detectFrame(
    imageOrVideo: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    srcWidth: number,
    srcHeight: number,
    minConfidence: number,
    targetClasses: string[] = ['Person']
  ): Promise<{ detections: CVDetection[]; poses: CVPose[]; rawCount: number }> {
    if (srcWidth <= 0 || srcHeight <= 0) {
      throw new Error('[SIGHTFORGE CV] Invalid frame dimensions for inference.');
    }

    if (!this.model) {
      await this.loadModel();
      if (!this.model) {
        throw new Error(
          `MODEL_UNAVAILABLE: ${this.loadError || 'Computer vision model is not loaded.'}`
        );
      }
    }

    try {
      const rawPredictions = await this.model.detect(
        imageOrVideo,
        20,
        Math.max(0.05, minConfidence * 0.7)
      );

      const targetClassLower = targetClasses.map((c) => c.toLowerCase());
      const validDetections: {
        bbox: BoundingBox;
        className: string;
        confidence: number;
      }[] = [];

      for (const pred of rawPredictions) {
        const predClass = pred.class.toLowerCase();
        const matchesTarget =
          targetClassLower.length === 0 ||
          targetClassLower.includes(predClass) ||
          (targetClassLower.includes('person') && predClass === 'person') ||
          (targetClassLower.includes('briefcase') &&
            (predClass === 'suitcase' || predClass === 'handbag')) ||
          (targetClassLower.includes('box') &&
            (predClass === 'suitcase' || predClass === 'box'));

        if (matchesTarget && pred.score >= minConfidence) {
          const [bx, by, bw, bh] = pred.bbox;
          const x1 = Math.max(0, bx);
          const y1 = Math.max(0, by);
          const x2 = Math.min(srcWidth, bx + bw);
          const y2 = Math.min(srcHeight, by + bh);

          if (x2 > x1 && y2 > y1) {
            validDetections.push({
              bbox: { x1, y1, x2, y2 },
              className: pred.class.charAt(0).toUpperCase() + pred.class.slice(1),
              confidence: pred.score,
            });
          }
        }
      }

      // Associate detections across consecutive frames using greedy IoU matching
      const trackedDetections = this.tracker.update(validDetections);

      trackedDetections.forEach((d) => {
        d.x1_norm = srcWidth > 0 ? d.x1 / srcWidth : 0;
        d.y1_norm = srcHeight > 0 ? d.y1 / srcHeight : 0;
        d.x2_norm = srcWidth > 0 ? d.x2 / srcWidth : 0;
        d.y2_norm = srcHeight > 0 ? d.y2 / srcHeight : 0;
      });

      // COCO-SSD is an object detection model, not a pose estimation model.
      // Never fabricate anatomical keypoints from bounding boxes.
      const poses: CVPose[] = [];

      return {
        detections: trackedDetections,
        poses,
        rawCount: rawPredictions.length,
      };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`[SIGHTFORGE CV] Frame inference failed: ${message}`);
    }
  }
}

export const cvEngine = new CVModelEngine();
