# SIGHTFORGE: Design System & Visual Specification (Lando Norris × Bruno Simon)

SIGHTFORGE pairs **Lando Norris’s motorsport graphite ground, vivid lime actions, tight display tracking, and crisp flat contrast** with **Bruno Simon’s playful diorama energy, coral/gold interactive accents, and spatial telemetry cues**—built transparently over real browser-local COCO-SSD inference (`See. Track. Understand.`).

---

## 1. Color Architecture

- **Primary Canvas / Ground**: Graphite `--sf-canvas` / `--ln-bg` (`#282C20`)
- **Structural Surfaces**:
  - Raised Surface (`--sf-surface` / `--ln-surface-raised`): `#323728`
  - Recessed Soft Surface (`--sf-surface-soft`): `#2F3426`
  - Hover / Tertiary Surface: `#3A402E` / `#414834`
  - Optical Media Stage (`--sf-video-stage`): `#1C1F16`
- **Typography & Ink Hierarchy**:
  - Primary Ink (`--sf-ink` / `--ln-ink`): Warm Mist `#F4F4ED`
  - Secondary Ink (`--sf-ink-secondary` / `--ln-ink-variant`): Silver `#DDE1D2`
  - Muted Metadata (`--sf-ink-muted` / `--ln-ink-muted`): Muted Lime `#B4B8A5`
  - Subtle Large Accent Only (`--sf-ink-subtle`): Slate `#535450` (never small body text)
- **Hairline Borders**:
  - Subtle: `rgba(244, 244, 237, 0.10)`
  - Default: `rgba(244, 244, 237, 0.16)`
  - Strong: `rgba(244, 244, 237, 0.28)`
- **High-Voltage & Diorama Accents**:
  - Primary CTA Accent: Vivid Lime `#D2FF00` (hover `#BFEA1A`, ink `#282C20`)
  - Secondary Lime Accent: `#B2C73A`
  - Playful Interactive / Spatial Accents: Terracotta Coral `#DF6C4F`, Warm Gold `#ECD06F`

---

## 2. Typography, Radii & Motion

- **Display & UI Stack**: `'Brier'`, `'Mona Sans Variable'`, bundled `Plus Jakarta Sans` (`--font-plus-jakarta`) with clean system sans fallbacks.
- **Telemetry & Tabular Mono**: Bundled `JetBrains Mono` (`--font-jetbrains-mono`) + `font-variant-numeric: tabular-nums` on every counter, latency ms, FPS, frame ID, coordinate, and confidence percentage.
- **Display Tracking**: `-0.03em` (`display` / `h1`), `-0.036em` (`h2`), `-0.028em` (`h3`).
- **Signature Radii**: `7.2px` (`--radius-sm` for buttons, inputs, badges) and `9.87px` (`--radius-md` for panels, cards, stages).
- **Depth & Motion**: Flat contrast-driven surfaces; snappy `cubic-bezier(0.65, 0.05, 0, 1)` transitions, `750ms` ambient timing, `DioramaStage` subtle perspective tilt, and strict `prefers-reduced-motion: reduce` opt-out.

---

## 3. Adaptive Shell & Architectural Invariants

- **Keep-Alive Live Cameras**: `LiveCamerasPage` stays mounted (`hidden` when on another tab) inside `AppLayout` so webcam streams, `useCVFrame` monotonic frame state, per-camera `GreedyIoUTracker`, and session telemetry persist across navigation.
- **Single Source of Truth**: Threshold controls (`CVControlPanel`, `CameraStream`) read/write `confidenceThreshold` and `iouThreshold` exclusively via `CVSettingsContext`.
- **Truthful Telemetry**: Zero fabricated detections, pose keypoints, or synthetic charts. Static demo previews are explicitly distinguished from live hardware camera streams.
