# SIGHTFORGE — Real-Time Computer Vision Platform

> **See. Track. Understand.**

SIGHTFORGE is a light-first computer vision operations platform with two clearly separated runtime modes:

1. **Browser-Local Edge Mode (Default, Zero API Keys Required)**: Runs directly from the root Next.js 15 application using modular TensorFlow.js (`@tensorflow/tfjs-core`, `@tensorflow/tfjs-converter`, `@tensorflow/tfjs-backend-webgl`, `@tensorflow/tfjs-backend-cpu`), `@tensorflow-models/coco-ssd` (`lite_mobilenet_v2`), and a per-camera client-side **Greedy IoU Tracker**.
2. **Optional Self-Hosted Python Backend Mode (`backend/` + `vision_engine/`)**: Adds FastAPI REST endpoints, Ultralytics **YOLOv8** person detection, **YOLOv8-Pose** (17 COCO keypoints), **ByteTrack** multi-object tracking, and server-side RTSP camera ingestion.

---

## Repository Structure (Single Source of Truth)

The **root directory** is the sole active web application:

- `app/` — Next.js 15 App Router pages, SEO routes (`robots.ts`, `sitemap.ts`, `icon.svg`), error boundaries, and health endpoints (`/gateway/health`, `/gateway/health/live`, `/gateway/health/ready`).
- `components/` — Operations UI (`AppLayout`, `Header`, `Sidebar`, `CameraStream`, `CameraPermissionView`, `ObjectDetectionOverlay`, `CVControlPanel`, `CVDebugPanel`, `pages/*`, `overview/ProductStory`, `motion/Reveal`).
- `context/` — `CVSettingsContext` for real-time confidence and IoU threshold synchronization.
- `hooks/` — `useCamera` (browser `getUserMedia` lifecycle) and `useCVFrame` (stream-aware monotonic frame acceptance and stale-frame expiry).
- `lib/` — Modular TensorFlow.js model loader (`lib/cv/model-loader.ts`), person detection helper, strict JSON API client (`lib/api.ts`), and backend health probe (`lib/api/health.ts`).
- `utils/` — `CVModelEngine`, per-camera `GreedyIoUTracker`, box validation, and NMS.
- `backend/` & `vision_engine/` — Optional FastAPI and PyTorch/YOLOv8 services.
- `tests/` — Automated Node.js unit test suites (`npm test`).

---

## Canonical CV Frame Contract

Both TypeScript (`hooks/useCVFrame.ts`) and Python (`backend/app/cv/schemas.py`) emit the same canonical 13-field frame schema:

```json
{
  "stream_id": "CAM-WEBCAM",
  "frame_id": 1001,
  "timestamp": 1735689600000,
  "frame_width": 1280,
  "frame_height": 720,
  "detections": [],
  "poses": [],
  "faces": [],
  "person_count": 0,
  "tracked_person_count": 0,
  "inference_ms": 18.4,
  "model": "coco-ssd:lite_mobilenet_v2",
  "device": "webgl"
}
```

### Frame State & Tracking Guarantees
- **Atomic Replacement**: Every accepted frame replaces previous detections atomically; detections are never merged across frames.
- **Out-of-Order & Stream-Mismatch Protection**: Frames with `frame_id <= lastFrameId` or belonging to a previous `stream_id` are rejected.
- **Stale-Frame Expiry**: If a stream drops or stalls past `staleAfterMs`, stale frames are automatically cleared.
- **Zero-Ghost Empty Frames**: When no person is detected, `detections: []`, `person_count: 0`, and `tracked_person_count: 0` clear the `<canvas>` overlay immediately.
- **Honest Capability Boundaries**: Browser COCO-SSD never fabricates pose keypoints; pose skeletons are rendered only when supplied by the optional YOLOv8-Pose backend.

---

## Local Development & Verification

```bash
# Install root dependencies
npm install

# Run development server on port 3000
npm run dev

# Type-check, lint, test, and build production standalone bundle
npx tsc --noEmit
npm run lint
npm test
npm run build
```

See `docs/STANDALONE_DEPLOYMENT.md` for standalone HTTPS deployment guidance (required for testing browser camera access outside embedded previews) and `docs/REPAIR_AUDIT.md` for the full audit and verification ledger.
