# SIGHTFORGE: System Architecture

SIGHTFORGE uses a **single root Next.js 15 application** as the sole active web console, paired with optional Python FastAPI and PyTorch/YOLOv8 services for server-side RTSP ingestion and ByteTrack/Pose inference.

## Repository Layout

- **Root Next.js 15 Application (`app/`, `components/`, `context/`, `hooks/`, `lib/`, `utils/`, `config/`, `public/`)**:
  - React 19, Tailwind CSS v4 (light-only design system), `motion` v12, `recharts`, and modular TensorFlow.js (`@tensorflow/tfjs-core`, `@tensorflow/tfjs-converter`, `@tensorflow/tfjs-backend-webgl`, `@tensorflow/tfjs-backend-cpu`, `@tensorflow-models/coco-ssd`).
  - Standalone production output (`output: "standalone"`), disabled production source maps (`productionBrowserSourceMaps: false`), and security response headers in `next.config.ts`.
  - Built-in Next.js gateway health routes (`/gateway/health`, `/gateway/health/live`, `/gateway/health/ready`) that operate cleanly in local-edge mode when `BACKEND_URL` is unset.
- **`backend/`**: Optional FastAPI REST Gateway using SQLAlchemy, Pydantic v2, Alembic, YOLOv8 detector/pose/ByteTrack pipeline (`backend/app/cv/`), and `/api/v1/cv/*` endpoints.
- **`vision_engine/`**: Optional isolated PyTorch-based computer vision worker daemon.
- **`docker/`**: Production container definitions (`docker/Dockerfile.frontend` builds from repository root; `Dockerfile.backend` and `Dockerfile.ai` build the Python services).
- **`tests/`**: Automated Node.js unit test suite (`node --test tests/*.test.mjs`).
- **`docs/`**: Architecture, design specification, standalone HTTPS deployment guide, and `REPAIR_AUDIT.md`.

## Runtime Modes & Independence

1. **Browser-Local Edge Mode (Default)**:
   - Acquires local webcam frames via `navigator.mediaDevices.getUserMedia` (`hooks/useCamera.ts`).
   - Runs modular TensorFlow.js COCO-SSD (`lite_mobilenet_v2`) with WebGL backend and automatic CPU fallback (`lib/cv/model-loader.ts`).
   - Isolates per-camera tracking via `GreedyIoUTracker` (`utils/cvEngine.ts`) and enforces monotonic `frame_id` / `stream_id` acceptance in `hooks/useCVFrame.ts`.
   - Remains completely operational even when no remote Python backend is configured or when a remote API is offline.

2. **Optional Remote Python Backend Mode**:
   - Activated when `NEXT_PUBLIC_BACKEND_URL` / `BACKEND_URL` points to a deployed SIGHTFORGE FastAPI server.
   - Syncs confidence & IoU threshold updates via `POST /api/v1/cv/config` and serves YOLOv8 detection, YOLOv8-Pose 17-keypoint skeletons, ByteTrack MOT, and RTSP ingestion.
