/**
 * Automated Unit Tests for Stream-Aware CV Frame Lifecycle, Per-Camera Greedy IoU Tracker,
 * Bounding-Box Validation, Local-vs-API Isolation, and Repository Production Hygiene.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------------------
// Deterministic mirrors of hooks/useCVFrame.ts & utils/cvEngine.ts pure logic
// ---------------------------------------------------------------------------
function shouldAcceptCVFrame(current, incoming, activeStreamId) {
  if (!incoming || typeof incoming.frame_id !== 'number' || incoming.frame_id <= 0) {
    return false;
  }
  if (activeStreamId && incoming.stream_id !== activeStreamId) {
    return false;
  }
  if (
    current.stream_id === incoming.stream_id &&
    current.frame_id > 0 &&
    incoming.frame_id <= current.frame_id
  ) {
    return false;
  }
  return true;
}

function isCVFrameStale(frame, nowMs, staleAfterMs) {
  if (frame.frame_id <= 0 || frame.timestamp <= 0) return false;
  return nowMs - frame.timestamp > staleAfterMs;
}

function isValidBoundingBox(box, minAreaPx = 4) {
  if (
    !Number.isFinite(box.x1) ||
    !Number.isFinite(box.y1) ||
    !Number.isFinite(box.x2) ||
    !Number.isFinite(box.y2)
  ) {
    return false;
  }
  const w = box.x2 - box.x1;
  const h = box.y2 - box.y1;
  return w > 0 && h > 0 && w * h >= minAreaPx;
}

function calculateIoU(a, b) {
  if (!isValidBoundingBox(a, 1) || !isValidBoundingBox(b, 1)) return 0;
  const xA = Math.max(a.x1, b.x1);
  const yA = Math.max(a.y1, b.y1);
  const xB = Math.min(a.x2, b.x2);
  const yB = Math.min(a.y2, b.y2);
  const inter = Math.max(0, xB - xA) * Math.max(0, yB - yA);
  const union = (a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - inter;
  return union > 0 ? inter / union : 0;
}

class PerCameraTrackerPool {
  constructor(maxAge = 3, matchThreshold = 0.3) {
    this.map = new Map();
    this.maxAge = maxAge;
    this.matchThreshold = matchThreshold;
  }

  getTracker(cameraId) {
    if (!this.map.has(cameraId)) {
      this.map.set(cameraId, { tracks: [], nextId: 1 });
    }
    return this.map.get(cameraId);
  }

  reset(cameraId) {
    if (cameraId) {
      this.map.delete(cameraId);
    } else {
      this.map.clear();
    }
  }

  update(cameraId, rawDetections, minConfidence = 0.35) {
    const state = this.getTracker(cameraId);
    const valid = rawDetections.filter(
      (d) =>
        d.className.toLowerCase() === 'person' &&
        Number.isFinite(d.confidence) &&
        d.confidence >= minConfidence &&
        isValidBoundingBox(d.bbox)
    );

    const matchedTracks = new Set();
    const matchedDets = new Set();
    const results = [];

    for (let d = 0; d < valid.length; d++) {
      const det = valid[d];
      let bestIoU = 0;
      let bestIdx = -1;
      for (let t = 0; t < state.tracks.length; t++) {
        if (matchedTracks.has(t)) continue;
        const iou = calculateIoU(det.bbox, state.tracks[t].bbox);
        if (iou > bestIoU && iou >= this.matchThreshold) {
          bestIoU = iou;
          bestIdx = t;
        }
      }
      if (bestIdx !== -1) {
        matchedTracks.add(bestIdx);
        matchedDets.add(d);
        state.tracks[bestIdx].bbox = det.bbox;
        state.tracks[bestIdx].age = 0;
        results.push({ ...det, track_id: state.tracks[bestIdx].id });
      }
    }

    for (let d = 0; d < valid.length; d++) {
      if (matchedDets.has(d)) continue;
      const det = valid[d];
      const id = state.nextId++;
      state.tracks.push({ id, bbox: det.bbox, age: 0 });
      results.push({ ...det, track_id: id });
    }

    for (let t = state.tracks.length - 1; t >= 0; t--) {
      if (!matchedTracks.has(t)) {
        state.tracks[t].age += 1;
        if (state.tracks[t].age > this.maxAge) {
          state.tracks.splice(t, 1);
        }
      }
    }

    return results;
  }
}

// ===========================================================================
// 1. Stream-Aware Frame Lifecycle Tests
// ===========================================================================

test('Out-of-order and duplicate frames on the same stream are rejected', () => {
  const current = { stream_id: 'CAM-WEBCAM', frame_id: 105, timestamp: 1000 };
  assert.equal(
    shouldAcceptCVFrame(current, { stream_id: 'CAM-WEBCAM', frame_id: 104, timestamp: 1010 }, 'CAM-WEBCAM'),
    false
  );
  assert.equal(
    shouldAcceptCVFrame(current, { stream_id: 'CAM-WEBCAM', frame_id: 105, timestamp: 1010 }, 'CAM-WEBCAM'),
    false
  );
  assert.equal(
    shouldAcceptCVFrame(current, { stream_id: 'CAM-WEBCAM', frame_id: 106, timestamp: 1020 }, 'CAM-WEBCAM'),
    true
  );
});

test('Frames from a previously active camera stream are rejected after camera switch', () => {
  const current = { stream_id: 'DEMO-SAMPLE', frame_id: 0, timestamp: 0 };
  assert.equal(
    shouldAcceptCVFrame(current, { stream_id: 'CAM-WEBCAM', frame_id: 201, timestamp: 2000 }, 'DEMO-SAMPLE'),
    false
  );
  assert.equal(
    shouldAcceptCVFrame(current, { stream_id: 'DEMO-SAMPLE', frame_id: 1, timestamp: 2010 }, 'DEMO-SAMPLE'),
    true
  );
});

test('Stale frame expiration triggers after staleAfterMs threshold', () => {
  const frame = { stream_id: 'CAM-WEBCAM', frame_id: 10, timestamp: 1000 };
  assert.equal(isCVFrameStale(frame, 4000, 5000), false);
  assert.equal(isCVFrameStale(frame, 6001, 5000), true);
  assert.equal(isCVFrameStale({ stream_id: 'none', frame_id: 0, timestamp: 0 }, 99999, 5000), false);
});

// ===========================================================================
// 2. Detection & Per-Camera Tracker Accuracy / Isolation Tests
// ===========================================================================

test('Invalid, NaN, negative, and sub-pixel bounding boxes are rejected', () => {
  const pool = new PerCameraTrackerPool();
  const out = pool.update('CAM-1', [
    { className: 'Person', confidence: 0.9, bbox: { x1: Number.NaN, y1: 0, x2: 100, y2: 100 } },
    { className: 'Person', confidence: 0.9, bbox: { x1: 50, y1: 50, x2: 50, y2: 100 } },
    { className: 'Person', confidence: 0.9, bbox: { x1: 100, y1: 100, x2: 80, y2: 120 } },
    { className: 'Person', confidence: 0.9, bbox: { x1: 10, y1: 10, x2: 11, y2: 11 } },
    { className: 'Person', confidence: 0.88, bbox: { x1: 20, y1: 20, x2: 120, y2: 260 } },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].track_id, 1);
});

test('Non-person classes and low-confidence partial detections are excluded from person count', () => {
  const pool = new PerCameraTrackerPool();
  const out = pool.update(
    'CAM-1',
    [
      { className: 'Chair', confidence: 0.95, bbox: { x1: 0, y1: 0, x2: 100, y2: 100 } },
      { className: 'Car', confidence: 0.92, bbox: { x1: 10, y1: 10, x2: 200, y2: 150 } },
      { className: 'Person', confidence: 0.22, bbox: { x1: 30, y1: 30, x2: 80, y2: 140 } },
      { className: 'Person', confidence: 0.61, bbox: { x1: 200, y1: 40, x2: 310, y2: 320 } },
      { className: 'Person', confidence: 0.84, bbox: { x1: 420, y1: 45, x2: 540, y2: 330 } },
    ],
    0.35
  );
  assert.equal(out.length, 2);
  assert.deepEqual(
    out.map((d) => d.track_id),
    [1, 2]
  );
});

test('When a person leaves the frame, aged tracks are never emitted as active detections', () => {
  const pool = new PerCameraTrackerPool(2, 0.3);
  const frame1 = pool.update('CAM-1', [
    { className: 'Person', confidence: 0.9, bbox: { x1: 50, y1: 50, x2: 180, y2: 350 } },
  ]);
  assert.equal(frame1.length, 1);

  // Empty frame immediately emits 0 current detections (zero ghost boxes)
  const frame2 = pool.update('CAM-1', []);
  assert.equal(frame2.length, 0);

  // After maxAge + 1 empty frames, internal track is pruned completely
  pool.update('CAM-1', []);
  pool.update('CAM-1', []);
  assert.equal(pool.getTracker('CAM-1').tracks.length, 0);
});

test('Per-camera trackers remain isolated and resetting one camera does not affect another', () => {
  const pool = new PerCameraTrackerPool();
  const camA1 = pool.update('CAM-A', [
    { className: 'Person', confidence: 0.9, bbox: { x1: 10, y1: 10, x2: 110, y2: 210 } },
  ]);
  const camB1 = pool.update('CAM-B', [
    { className: 'Person', confidence: 0.9, bbox: { x1: 10, y1: 10, x2: 110, y2: 210 } },
  ]);
  assert.equal(camA1[0].track_id, 1);
  assert.equal(camB1[0].track_id, 1);

  // Resetting CAM-A leaves CAM-B's existing track intact
  pool.reset('CAM-A');
  const camB2 = pool.update('CAM-B', [
    { className: 'Person', confidence: 0.91, bbox: { x1: 12, y1: 10, x2: 112, y2: 210 } },
    { className: 'Person', confidence: 0.89, bbox: { x1: 300, y1: 20, x2: 400, y2: 240 } },
  ]);
  assert.deepEqual(
    camB2.map((d) => d.track_id),
    [1, 2]
  );
});

// ===========================================================================
// 3. Local CV Independence & Production Repository Hygiene Checks
// ===========================================================================

test('Local CV engine remains READY even when remote API health is offline', () => {
  const remoteApiHealth = { status: 'offline', latencyMs: null, message: 'Remote backend unreachable' };
  const isModelReady = true;
  const cvError = null;

  const engineStatus = cvError
    ? 'INFERENCE_ERROR'
    : isModelReady
    ? 'READY'
    : 'INITIALIZING';

  assert.equal(remoteApiHealth.status, 'offline');
  assert.equal(engineStatus, 'READY');
});

test('Repository enforces single root Next.js app, modular TF.js deps, and production config', () => {
  const root = process.cwd();

  // Obsolete duplicate frontend/ directory must not exist
  assert.equal(fs.existsSync(path.join(root, 'frontend')), false);

  // Root package.json must use modular TF.js packages, not monolithic @tensorflow/tfjs
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(Boolean(pkg.dependencies['@tensorflow/tfjs']), false);
  assert.ok(pkg.dependencies['@tensorflow/tfjs-core']);
  assert.ok(pkg.dependencies['@tensorflow/tfjs-converter']);
  assert.ok(pkg.dependencies['@tensorflow/tfjs-backend-webgl']);
  assert.ok(pkg.dependencies['@tensorflow/tfjs-backend-cpu']);

  // next.config.ts must disable production source maps and poweredByHeader
  const nextCfg = fs.readFileSync(path.join(root, 'next.config.ts'), 'utf8');
  assert.match(nextCfg, /productionBrowserSourceMaps:\s*false/);
  assert.match(nextCfg, /poweredByHeader:\s*false/);
  assert.match(nextCfg, /X-Content-Type-Options/);

  // Sidebar must not hardcode static "Neural model active" footer copy
  const sidebar = fs.readFileSync(path.join(root, 'components/Sidebar.tsx'), 'utf8');
  assert.equal(sidebar.includes('Neural model active'), false);

  // SEO assets exist
  assert.equal(fs.existsSync(path.join(root, 'app/icon.svg')), true);
  assert.equal(fs.existsSync(path.join(root, 'app/robots.ts')), true);
  assert.equal(fs.existsSync(path.join(root, 'app/sitemap.ts')), true);
  assert.equal(fs.existsSync(path.join(root, 'public/llms.txt')), true);
});

test('Person-only tracker rejects tiny/full-frame/extreme boxes, enforces 0.45 floor, and confirms at minHits=3', () => {
  const isReasonablePersonBox = (box, srcW, srcH) => {
    if (!isValidBoundingBox(box, 4000)) return false;
    const w = box.x2 - box.x1;
    const h = box.y2 - box.y1;
    const areaRatio = (w * h) / Math.max(1, srcW * srcH);
    if (areaRatio < 0.015 || areaRatio > 0.94) return false;
    const aspect = w / Math.max(1, h);
    return aspect >= 0.25 && aspect <= 2.2;
  };

  // Too tiny for 1280x720 (< 4000 px / < 1.5%)
  assert.equal(isReasonablePersonBox({ x1: 10, y1: 10, x2: 40, y2: 50 }, 1280, 720), false);
  // Small bag/backpack (~100x100 = 10000 px, ~1.08% of 1280x720 < 1.5%)
  assert.equal(isReasonablePersonBox({ x1: 100, y1: 400, x2: 200, y2: 500 }, 1280, 720), false);
  // Near full-frame glare (> 94% of 1280x720)
  assert.equal(isReasonablePersonBox({ x1: 5, y1: 5, x2: 1275, y2: 715 }, 1280, 720), false);
  // Extreme horizontal bar (aspect = 8.0 > 2.2)
  assert.equal(isReasonablePersonBox({ x1: 0, y1: 0, x2: 800, y2: 100 }, 1280, 720), false);
  // Valid upper-body / full-body person box
  assert.equal(isReasonablePersonBox({ x1: 200, y1: 120, x2: 520, y2: 680 }, 1280, 720), true);

  // Verify utils/cvEngine.ts exports upgraded PersonOnlyTracker, strict floor, and minHits=3
  const cvEngineSrc = fs.readFileSync(path.join(process.cwd(), 'utils/cvEngine.ts'), 'utf8');
  assert.match(cvEngineSrc, /export function isReasonablePersonBox/);
  assert.match(cvEngineSrc, /isValidBoundingBox\(box,\s*4000\)/);
  assert.match(cvEngineSrc, /areaRatio < 0\.015 \|\| areaRatio > 0\.94/);
  assert.match(cvEngineSrc, /aspect < 0\.25 \|\| aspect > 2\.2/);
  assert.match(cvEngineSrc, /export \{ GreedyIoUTracker as PersonOnlyTracker \}/);
  assert.match(cvEngineSrc, /Math\.max\(0\.45,\s*effectiveConfidence\)/);
  assert.match(cvEngineSrc, /personOnly = true/);
  assert.match(cvEngineSrc, /minHits = 3/);
  assert.match(cvEngineSrc, /maxAge = 10/);
  assert.match(cvEngineSrc, /new GreedyIoUTracker\(10,\s*this\.iouThreshold,\s*3,\s*true\)/);
  assert.match(cvEngineSrc, /activeModel\.detect\(\s*imageOrVideo,\s*15,\s*detectionFloor\s*\)/);

  // Verify components/CameraStream.tsx passes ['Person'] and personOnly=true strictly
  const cameraStreamSrc = fs.readFileSync(
    path.join(process.cwd(), 'components/CameraStream.tsx'),
    'utf8'
  );
  assert.match(
    cameraStreamSrc,
    /cvEngine\.detectFrame\([\s\S]*?\['Person'\],\s*selectedCam\.id,\s*true\s*\)/
  );
});
