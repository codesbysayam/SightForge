'use client';

import { CVDetection, CVPose } from '../hooks/useCVFrame';
import {
  getCVModelLoadError,
  getLoadedCVEngine,
  isCVModelLoading,
  loadCVModel,
  resetCVModelLoader,
  type CVBackend,
} from '../lib/cv/model-loader';

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RawDetectionCandidate {
  bbox: BoundingBox;
  className: string;
  confidence: number;
}

export function isValidBoundingBox(
  box: BoundingBox,
  minAreaPx = 4
): boolean {
  if (
    !Number.isFinite(box.x1) ||
    !Number.isFinite(box.y1) ||
    !Number.isFinite(box.x2) ||
    !Number.isFinite(box.y2)
  ) {
    return false;
  }
  const width = box.x2 - box.x1;
  const height = box.y2 - box.y1;
  return width > 0 && height > 0 && width * height >= minAreaPx;
}

export function calculateIoU(boxA: BoundingBox, boxB: BoundingBox): number {
  if (!isValidBoundingBox(boxA, 1) || !isValidBoundingBox(boxB, 1)) {
    return 0;
  }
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

export function applyNonMaxSuppression(
  detections: RawDetectionCandidate[],
  iouThreshold: number
): RawDetectionCandidate[] {
  const validOnly = detections.filter(
    (det) => Number.isFinite(det.confidence) && isValidBoundingBox(det.bbox)
  );
  if (validOnly.length <= 1) return validOnly;

  const sorted = [...validOnly].sort((a, b) => b.confidence - a.confidence);
  const kept: RawDetectionCandidate[] = [];

  for (const candidate of sorted) {
    const suppressed = kept.some(
      (existing) =>
        existing.className.toLowerCase() === candidate.className.toLowerCase() &&
        calculateIoU(existing.bbox, candidate.bbox) > iouThreshold
    );
    if (!suppressed) {
      kept.push(candidate);
    }
  }
  return kept;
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
 * Only tracks observed in the current frame are returned; aged/expired tracks are never emitted.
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
    if (!Number.isFinite(threshold)) return;
    this.matchThreshold = Math.max(0.05, Math.min(0.95, threshold));
  }

  public reset(): void {
    this.tracks = [];
    this.nextTrackId = 1;
  }

  public getInternalTrackCount(): number {
    return this.tracks.length;
  }

  public update(detections: RawDetectionCandidate[]): CVDetection[] {
    const validDetections = detections.filter(
      (det) => Number.isFinite(det.confidence) && isValidBoundingBox(det.bbox)
    );
    const matchedTrackIndices = new Set<number>();
    const matchedDetIndices = new Set<number>();
    const results: CVDetection[] = [];

    // Step 1: Greedily match incoming detections with existing tracks by highest IoU
    for (let d = 0; d < validDetections.length; d++) {
      const det = validDetections[d];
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
          class_id: det.className.toLowerCase() === 'person' ? 0 : 1,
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

    // Step 2: Initialize new tracks for unmatched current-frame detections
    for (let d = 0; d < validDetections.length; d++) {
      if (matchedDetIndices.has(d)) continue;
      const det = validDetections[d];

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
        class_id: det.className.toLowerCase() === 'person' ? 0 : 1,
        class_name: det.className,
        confidence: Math.round(det.confidence * 100) / 100,
        x1: det.bbox.x1,
        y1: det.bbox.y1,
        x2: det.bbox.x2,
        y2: det.bbox.y2,
        track_id: newId,
      });
    }

    // Step 3: Age unmatched tracks and prune expired tracks (never emitted in results)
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

export type CVEngineStatus =
  | 'INITIALIZING'
  | 'READY'
  | 'MODEL_UNAVAILABLE'
  | 'INFERENCE_ERROR'
  | 'CAMERA_BLOCKED';

export interface CVEngineParameters {
  confidence: number;
  iou: number;
}

/**
 * Client-side Computer Vision Engine (Modular TensorFlow.js COCO-SSD).
 * Maintains isolated per-camera GreedyIoUTracker instances and strictly validates boxes.
 * Produces real object detections only; never fabricates pose keypoints or swallows model errors.
 */
class CVModelEngine {
  private trackersByCamera = new Map<string, GreedyIoUTracker>();
  private confidenceThreshold = 0.35;
  private iouThreshold = 0.45;

  private getTrackerForCamera(cameraId = 'default'): GreedyIoUTracker {
    const key = cameraId.trim() || 'default';
    let tracker = this.trackersByCamera.get(key);
    if (!tracker) {
      tracker = new GreedyIoUTracker(15, this.iouThreshold);
      this.trackersByCamera.set(key, tracker);
    }
    return tracker;
  }

  public getEngineName(): string {
    const loaded = getLoadedCVEngine();
    if (loaded) {
      return `COCO-SSD Edge (${loaded.backend.toUpperCase()})`;
    }
    return 'COCO-SSD Edge';
  }

  public getModelIdentifier(): string {
    return 'coco-ssd:lite_mobilenet_v2';
  }

  public getActiveBackend(): CVBackend | null {
    return getLoadedCVEngine()?.backend ?? null;
  }

  public isLoading(): boolean {
    return isCVModelLoading();
  }

  public async loadModel(): Promise<boolean> {
    await loadCVModel();
    return true;
  }

  public resetModel(): void {
    resetCVModelLoader();
    this.resetTracker();
  }

  public isReady(): boolean {
    return getLoadedCVEngine() !== null;
  }

  public getLoadError(): string | null {
    return getCVModelLoadError();
  }

  public setConfidenceThreshold(threshold: number): void {
    if (!Number.isFinite(threshold)) return;
    this.confidenceThreshold = Math.max(0.05, Math.min(0.95, threshold));
  }

  public setIouThreshold(threshold: number): void {
    if (!Number.isFinite(threshold)) return;
    const clamped = Math.max(0.05, Math.min(0.95, threshold));
    this.iouThreshold = clamped;
    this.trackersByCamera.forEach((tracker) => tracker.setMatchThreshold(clamped));
  }

  public setParameters(params: Partial<CVEngineParameters>): void {
    if (typeof params.confidence === 'number') {
      this.setConfidenceThreshold(params.confidence);
    }
    if (typeof params.iou === 'number') {
      this.setIouThreshold(params.iou);
    }
  }

  public getParameters(): CVEngineParameters {
    return {
      confidence: this.confidenceThreshold,
      iou: this.iouThreshold,
    };
  }

  public setMatchThreshold(threshold: number): void {
    this.setIouThreshold(threshold);
  }

  public resetTracker(cameraId?: string): void {
    if (cameraId) {
      const tracker = this.trackersByCamera.get(cameraId.trim() || 'default');
      tracker?.reset();
      return;
    }
    this.trackersByCamera.forEach((tracker) => tracker.reset());
    this.trackersByCamera.clear();
  }

  public async detectFrame(
    imageOrVideo: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    srcWidth: number,
    srcHeight: number,
    minConfidence?: number,
    targetClasses: string[] = ['Person'],
    cameraId = 'default'
  ): Promise<{
    detections: CVDetection[];
    poses: CVPose[];
    rawCount: number;
    model: string;
    device: string;
  }> {
    if (
      !Number.isFinite(srcWidth) ||
      !Number.isFinite(srcHeight) ||
      srcWidth <= 0 ||
      srcHeight <= 0
    ) {
      throw new Error('[SIGHTFORGE CV] Invalid frame dimensions for inference.');
    }

    const effectiveConfidence =
      typeof minConfidence === 'number' && Number.isFinite(minConfidence)
        ? minConfidence
        : this.confidenceThreshold;

    let loaded = getLoadedCVEngine();
    if (!loaded) {
      loaded = await loadCVModel();
    }

    const activeModel = loaded.model;

    try {
      const rawPredictions = await activeModel.detect(
        imageOrVideo,
        20,
        Math.max(0.05, effectiveConfidence * 0.7)
      );

      const targetClassLower = targetClasses.map((c) => c.toLowerCase());
      const validDetections: RawDetectionCandidate[] = [];

      for (const pred of rawPredictions) {
        if (!pred || !Array.isArray(pred.bbox) || pred.bbox.length < 4) {
          continue;
        }
        if (!Number.isFinite(pred.score) || pred.score < effectiveConfidence) {
          continue;
        }

        const predClass = String(pred.class || '').toLowerCase();
        const matchesTarget =
          targetClassLower.length === 0 ||
          targetClassLower.includes(predClass) ||
          (targetClassLower.includes('person') && predClass === 'person') ||
          (targetClassLower.includes('briefcase') &&
            (predClass === 'suitcase' || predClass === 'handbag')) ||
          (targetClassLower.includes('box') &&
            (predClass === 'suitcase' || predClass === 'box'));

        if (!matchesTarget) continue;

        const [bx, by, bw, bh] = pred.bbox;
        if (
          !Number.isFinite(bx) ||
          !Number.isFinite(by) ||
          !Number.isFinite(bw) ||
          !Number.isFinite(bh) ||
          bw <= 0 ||
          bh <= 0
        ) {
          continue;
        }

        const x1 = Math.max(0, bx);
        const y1 = Math.max(0, by);
        const x2 = Math.min(srcWidth, bx + bw);
        const y2 = Math.min(srcHeight, by + bh);
        const candidateBox: BoundingBox = { x1, y1, x2, y2 };

        if (isValidBoundingBox(candidateBox)) {
          validDetections.push({
            bbox: candidateBox,
            className: predClass.charAt(0).toUpperCase() + predClass.slice(1),
            confidence: pred.score,
          });
        }
      }

      // Apply Non-Maximum Suppression before tracking
      const filteredDetections = applyNonMaxSuppression(
        validDetections,
        this.iouThreshold
      );

      // Associate detections across consecutive frames using per-camera greedy IoU matching
      const tracker = this.getTrackerForCamera(cameraId);
      const trackedDetections = tracker.update(filteredDetections);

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
        model: this.getModelIdentifier(),
        device: loaded.backend,
      };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`[SIGHTFORGE CV] Frame inference failed: ${message}`);
    }
  }
}

export const cvEngine = new CVModelEngine();
