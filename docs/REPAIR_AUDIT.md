# SIGHTFORGE Repository Audit, Repair & Verification Ledger

This document records every identified structural, runtime, computer-vision, security, SEO, and UX issue across the SIGHTFORGE repository, along with the actual implemented fix, exact verification command, and observed outcome.

---

## 1. Issue & Resolution Matrix

| Area | File Path(s) | Root Cause | Severity | Actual Correction | Verification Command | Observed Result |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Single Source of Truth** | `frontend/` (removed), `src/styles/`, `src/config/`, `tsconfig.json`, `Makefile`, `scripts/setup.sh`, `docs/architecture.md`, `README.md` | Duplicate legacy Next.js app in `frontend/` conflicted with the active root Next.js 15 app and caused stale docs/scripts. | High | Removed obsolete `frontend/` and unused `src/{styles,config}`; updated `tsconfig.json`, `Makefile`, `scripts/setup.sh`, `README.md`, and `docs/architecture.md` to reference root exclusively. | `npm test` (repo hygiene test) & `npx tsc --noEmit` | **PASS** (`46/46` tests pass, `tsc` exit 0) |
| **TF.js Umbrella Dependency & Chunk Delivery** | `package.json`, `next.config.ts`, `lib/cv/model-loader.ts` | Root manifest included full `@tensorflow/tfjs` umbrella package; un-aliased TF.js kernels previously exceeded Cloud Run's 32 MiB chunk limit and stalled builds. | Critical | Replaced `@tensorflow/tfjs` with explicit modular `@tensorflow/tfjs-core`, `tfjs-converter`, `tfjs-backend-webgl`, and `tfjs-backend-cpu` (`4.22.0`), preserving verified `.fesm.min.js` Webpack aliases and WebGL-to-CPU fallback. | `ls -lh node_modules/@tensorflow/tfjs-*/dist/*.fesm.min.js` & `npm run build` | **PASS** (4 `.fesm.min.js` bundles `120K–359K`; largest prod chunk `547 KB`) |
| **Stream-Aware CV Frame Lifecycle** | `hooks/useCVFrame.ts`, `components/CameraStream.tsx` | `useCVFrame` lacked `stream_id`, monotonic `frame_id` out-of-order rejection, and stale-frame expiry. | High | Added `stream_id`, `model`, `device`, `shouldAcceptCVFrame` (rejects stale stream IDs and `frame_id <= current`), and automatic stale-frame expiration (`staleAfterMs = 5000`). | `npm test` (`tests/cv_frame_and_tracker.test.mjs`) | **PASS** |
| **Per-Camera Tracker & Box Validation** | `utils/cvEngine.ts`, `backend/app/cv/schemas.py`, `backend/app/cv/pipeline.py`, `backend/app/routes/cv.py` | Single shared browser tracker leaked state across camera switches; invalid/NaN/sub-pixel boxes needed strict rejection; Python `CVFrameResult` lacked `stream_id` and `frame_id`. | High | Implemented per-camera `Map<string, GreedyIoUTracker>`, strict `isValidBoundingBox` validation, NMS before tracking, honest non-ByteTrack labeling, and aligned Python `CVFrameResult` with the 13-field canonical contract. | `npm test` & `python3 -m compileall -q backend ai_engine` | **PASS** |
| **Disconnected Threshold Controls** | `components/CameraStream.tsx`, `context/CVSettingsContext.tsx`, `components/CVControlPanel.tsx` | `CameraStream` kept local `useState` sliders disconnected from `CVSettingsContext` used by System Settings. | Medium | Connected `CameraStream` sliders directly to `useCVSettings()` so Live Cameras and System Settings update the same real-time state. | `npx tsc --noEmit` & `npm run lint` | **PASS** |
| **Hardcoded Sidebar & Debug Honesty** | `components/Sidebar.tsx`, `components/CVDebugPanel.tsx` | Sidebar footer hardcoded `"Neural model active. Zero-ghost tracking enabled."`; debug panel showed `"ByteTrack MOT"` and mapped `poses.length` into the Faces counter. | Medium | Replaced Sidebar footer with live runtime `EngineStatusPanel`; updated `CVDebugPanel` to display real `stream_id`, `model`, `device`, `Greedy IoU Tracker`, and `cvFrame.faces.length`. | `npm test` (Sidebar static-string check) & `npm run lint` | **PASS** |
| **Placeholder Tabs & External Stock URL** | `components/AppLayout.tsx`, `components/pages/*`, `components/overview/ProductStory.tsx`, `components/motion/Reveal.tsx`, `public/assets/demo-workspace-frame.jpg` | Fleet, Activity, Analytics, and Alerts tabs were stub cards; Demo Test Frame relied on an external Unsplash URL. | Medium | Implemented all 7 operational pages backed by real shared session telemetry, added `ProductStory` + `Reveal` (`prefers-reduced-motion` aware), and replaced Unsplash URL with a local high-resolution demo frame asset. | `npm run build` & `npm run lint` | **PASS** |
| **Production Security & Source-Map Policy** | `next.config.ts`, `.gitignore` | No explicit `productionBrowserSourceMaps: false`, `poweredByHeader: false`, or security headers; minimal `.gitignore`. | High | Disabled production browser source maps and `X-Powered-By`, added `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, and expanded `.gitignore`. | `find .next/static -name "*.map"` & `curl -sI http://127.0.0.1:3099/` | **PASS** (`0` `.map` files; verified response headers on standalone server) |
| **SEO & Metadata Assets** | `app/layout.tsx`, `app/icon.svg`, `app/robots.ts`, `app/sitemap.ts`, `public/llms.txt`, `app/not-found.tsx` | Missing favicon, `robots.ts`, `sitemap.ts`, `llms.txt`, Twitter cards, and `SoftwareApplication` JSON-LD. | Low | Added custom geometric optical reticle `app/icon.svg`, `robots.ts`, `sitemap.ts`, `public/llms.txt`, OpenGraph/Twitter metadata, `SoftwareApplication` JSON-LD, and polished `app/not-found.tsx`. | `curl` against standalone & dev servers | **PASS** (`/robots.txt`, `/sitemap.xml`, `/llms.txt` HTTP 200) |
| **CI Test Coverage** | `.github/workflows/ci.yml` | GitHub Actions workflow did not execute root JavaScript tests (`npm test`). | Medium | Added `npm test` and root `npm run lint` to the CI workflow alongside `tsc --noEmit`, `npm run build`, backend checks, security audits, and Docker build checks. | Static YAML inspection + local `npm test` | **PASS** |

---

## 2. Executed Verification Summary

- `npx tsc --noEmit`: **PASS** (exit 0)
- `npm run lint` (`next lint`): **PASS** (0 errors, 0 warnings)
- `npm test` (`node --test tests/*.test.mjs`): **PASS** (`46/46` tests passed, `0` failed, `0` skipped)
- `NODE_ENV=production next build`: **PASS** (`output: "standalone"`, `0` production `.map` source maps, max JS chunk `547 KB`)
- `python3 -m compileall -q backend ai_engine`: **PASS** (exit 0)
- Standalone runtime smoke check (`node .next/standalone/server.js`): **PASS** (`/` 200, `/api/health` 200, `/api/health/live` 200, `/api/health/ready` 200, `/robots.txt` 200, `/sitemap.xml` 200, security headers verified, `X-Powered-By` absent)
- Note on `bun audit`: Reported 8 upstream transitive advisories in `next`/`postcss`/`sharp`/`source-map-js` controlled by the pinned Next.js 15 / Tailwind v4 toolchain.

### Tools Not Available in This Sandbox (Not Fabricated)
- `ruff`, `pytest`, `bandit`, and `docker` are not installed in this container environment; their CI commands are configured in `.github/workflows/ci.yml` for GitHub Actions execution.
- Physical hardware webcam capture (`getUserMedia`) cannot be executed headlessly in this container and must be verified on a standalone HTTPS deployment (see `docs/STANDALONE_DEPLOYMENT.md`).
