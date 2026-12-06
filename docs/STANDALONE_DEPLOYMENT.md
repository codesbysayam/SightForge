# SIGHTFORGE Standalone HTTPS Deployment Guide

SIGHTFORGE builds as a self-contained Next.js 15 standalone application (`output: "standalone"`) that runs independently of Google AI Studio. Browser webcam capture (`getUserMedia`) and local TensorFlow.js COCO-SSD inference require **HTTPS** (or `http://localhost` during local development) and require **no API keys**.

## 1. Environment Variables

### Required
None for standalone browser-edge mode (safe defaults live in `config/env.ts`).

### Optional Public Configuration (non-secret)
| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | `SIGHTFORGE` | Brand display name |
| `NEXT_PUBLIC_APP_VERSION` | `1.0.0` | Version label |
| `NEXT_PUBLIC_DEFAULT_CAMERA` | `user` | Preferred camera facingMode (`user` or `environment`) |
| `NEXT_PUBLIC_CV_ENGINE` | `coco-ssd` | Client CV engine label |
| `NEXT_PUBLIC_CV_CONFIDENCE` | `0.35` | Default detection confidence threshold (`0.05`–`0.95`) |
| `NEXT_PUBLIC_CV_IOU_THRESHOLD` | `0.45` | Default NMS / IoU threshold (`0.05`–`0.95`) |
| `NEXT_PUBLIC_API_URL` | `/api` | Frontend health/API base URL |
| `NEXT_PUBLIC_BACKEND_URL` | *(empty)* | Optional external FastAPI backend URL |

### Optional Server-Side Only (never prefix with `NEXT_PUBLIC_`)
- `BACKEND_URL` — Server-side probe URL for `/api/health` and `/api/health/ready` when an external FastAPI backend is deployed.
- `PORT` (default `3000`) and `HOSTNAME` (default `0.0.0.0`).

## 2. Build and Run Standalone (Node.js 20+)

```bash
npm ci
npm run build
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
PORT=3000 HOSTNAME=0.0.0.0 node .next/standalone/server.js
```

Verify health endpoints:
- `GET /api/health` → HTTP 200 JSON (`status: "ok"`, `mode: "local-edge"`)
- `GET /api/health/live` → HTTP 200 JSON (`status: "alive"`)
- `GET /api/health/ready` → HTTP 200 JSON (`status: "ready"`) or HTTP 503 if an external backend is configured and unreachable.

## 3. Standalone HTTPS via Docker + Nginx / Cloud Run

### Option A: Google Cloud Run (managed TLS/HTTPS)
```bash
gcloud run deploy sightforge \
  --source . \
  --region asia-southeast1 \
  --port 3000 \
  --allow-unauthenticated
```
Cloud Run automatically serves over HTTPS (`https://*.run.app`), satisfying browser `window.isSecureContext` for `navigator.mediaDevices.getUserMedia`.

### Option B: Docker Frontend Container behind HTTPS Reverse Proxy
```bash
docker build -f docker/Dockerfile.frontend -t sightforge-web:latest .
docker run -d --name sightforge-web -p 3000:3000 -e PORT=3000 sightforge-web:latest
```
Terminate TLS in Nginx/Caddy/Cloudflare and include:
```nginx
add_header Permissions-Policy "camera=(self), microphone=()" always;
```
