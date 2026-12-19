# SIGHTFORGE: Design System & Visual Specification

SIGHTFORGE uses a **Deep Slate, Crisp Alabaster, Electric Cobalt, Sky Cyan, Warm Amber, and Rose** operations palette—engineered for zero-flicker live camera monitoring, transparent edge computer vision, and instant tabular-numeric readability (`See. Track. Understand.`).

---

## 1. Color Architecture

- **Primary Canvas / Ground**: Deep Slate Navy `--sf-bg` (`#0F141E`)
- **Structural Surfaces**:
  - Elevated Card Surface (`--sf-surface`): `#171E2C`
  - Soft Secondary Surface (`--sf-surface-soft`): `#131925`
  - Secondary Interactive Surface (`--sf-surface-2`): `#1E2738`
  - Hover / Tertiary Surface (`--sf-surface-hover`): `#222C3F`
  - Optical Media Stage (`--sf-video-bg`): `#090D14`
- **Typography & Ink Hierarchy**:
  - Primary Ink (`--sf-ink`): Crisp Alabaster `#F8FAFC`
  - Secondary Ink (`--sf-ink-2`): `#CBD5E1`
  - Muted Metadata (`--sf-ink-muted`): `#94A3B8`
- **Hairline Borders**:
  - Subtle: `rgba(226, 232, 240, 0.08)`
  - Default: `rgba(226, 232, 240, 0.14)`
  - Strong: `rgba(226, 232, 240, 0.26)`
- **Action & Semantic Accents**:
  - Primary CTA / Active Accent: Electric Cobalt `#3B82F6` (hover `#2563EB`, ink `#FFFFFF`)
  - Live / Ready Telemetry: Sky Cyan `#38BDF8`
  - Latency / Warning / Standby: Warm Amber `#F59E0B`
  - Error / Critical / Stop: Rose `#F43F5E` / `#FDA4AF`

---

## 2. Typography, Radii & Motion

- **Display & UI Stack**: `Space Grotesk` (`--font-space-grotesk`) for headings and `Inter` (`--font-inter`) for body/UI controls.
- **Telemetry & Tabular Mono**: `JetBrains Mono` (`--font-jetbrains-mono`) + `font-variant-numeric: tabular-nums` on every counter, latency ms, FPS, frame ID, coordinate, and confidence percentage.
- **Radii**: `8px` (`--sf-radius-sm`), `12px` (`--sf-radius-md`), and `16px` (`--sf-radius-lg`).
- **Motion**: GPU-only transitions (`transform`, `opacity`), `150ms–220ms` timing with `cubic-bezier(0.22, 1, 0.36, 1)`, and full `prefers-reduced-motion: reduce` support.

---

## 3. Adaptive Shell & Architectural Invariants

- **Keep-Alive Live Cameras**: `LiveCamerasPage` stays mounted (`hidden` when on another tab) inside `AppLayout` so webcam streams, `useCVFrame` monotonic frame state, per-camera `GreedyIoUTracker`, and session telemetry persist across navigation.
- **Single Source of Truth**: Threshold controls (`CVControlPanel`, `CameraStream`) read/write `confidenceThreshold` and `iouThreshold` exclusively via `CVSettingsContext`.
- **Person-Only Truthful Telemetry**: Strictly filters to verified `Person` detections with geometry gating and hit-streak confirmation (`minHits = 2`), zero fabricated pose keypoints, and explicit labeling for static demo previews.
