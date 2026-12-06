# SIGHTFORGE: Design System & Visual Specification

SIGHTFORGE implements a light-only, high-legibility operational interface (`See. Track. Understand.`) designed for real-time computer vision observability.

---

## 1. Color Architecture (65 / 25 / 10 Rule)

- **65% Dominant Warm Stone Canvas**: `--sf-bg: #F7F7F3`
- **25% Architectural Surfaces**: `--sf-surface: #FFFFFF`, `--sf-surface-soft: #F2F3EF`, `--sf-surface-warm: #FFF9E8`
- **10% Purposeful Accent Budget**:
  - Primary Action Yellow: `--sf-yellow: #E7B900` (hover `#D4A800`, accessible dark ink `#7A5B00`)
  - Operational Green: `--sf-green: #3F8F5B` (ink `#256D41`, soft `#EEF8F0`)
  - Alert Crimson/Pink: `--sf-pink: #D96B83` (ink `#9F1239`, soft `#FFF0F3`)
  - Technical Slate Blue: `--sf-blue: #4D78A8` (ink `#2C527A`, soft `#EEF4FB`)
- **Borders & Ink**: `--sf-border: #D9DCD5`, `--sf-border-subtle: #ECEEEA`, `--sf-ink: #1B1D1A`, `--sf-ink-secondary: #555B55`, `--sf-ink-muted: #747A73`.
- **Light-Only**: `color-scheme: light` enforced globally; no dark mode toggle or dark console surfaces outside the 16:9 media stage.

---

## 2. Typography & Tabular Precision

- **Primary Sans**: `Montserrat` (`400`, `500`, `600`, `700`) via `next/font/google` (`--font-montserrat`).
- **Telemetry & Metrics**: Monospace with `font-variant-numeric: tabular-nums` (`.sf-kpi`) for all frame IDs, latency ms, FPS, confidence scores, and coordinates.
- **Headlines**: Balanced line wrapping (`text-wrap: balance`) with one primary `<h1>` per active workspace view.

---

## 3. Navigation & Operational Pages

- **Header (68px)**: Custom geometric optical focus-frame SVG mark (`SightforgeMark`), unboxed live telemetry readout (`Connected`, `Tracks`, `Latency`), and runtime engine state with explicit text + icon pairing.
- **Sidebar**: Persistent desktop drawer (240px expanded / 68px collapsed) and mobile slide-out drawer covering 7 complete views (`Platform Overview`, `Live Cameras`, `Fleet Grid`, `Activity Log`, `CV Analytics`, `Zones & Alerts`, `System Settings`), anchored by a dynamic runtime `EngineStatusPanel` (never static copy).
- **Responsive Integrity**: Zero horizontal overflow across 320px–2560px, accessible focus-visible rings (`2px solid #E7B900`), touch targets ≥ 40px, and full `prefers-reduced-motion` compliance.
