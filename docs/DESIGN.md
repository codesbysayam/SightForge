# SIGHTFORGE: Design System & Visual Specification

SIGHTFORGE implements a light-only, precision industrial computer-vision interface (`See. Track. Understand.`) designed for real-time edge inference and truthful operational observability.

---

## 1. Color Architecture (60 / 30 / 10 Rule)

- **60% Dominant Warm Off-White Canvas**: `--sf-canvas: #F6F7F3`
- **30% Structural Surfaces & Hairline Borders**:
  - Primary Surface: `--sf-surface: #FFFFFF`
  - Soft / Secondary Surface: `--sf-surface-soft: #F0F2ED`
  - Hover / Tertiary Surfaces: `--sf-surface-hover: #F3F5F0`, `--sf-surface-tertiary: #E6EAE2`
  - Hairline Borders: `--sf-border: #DCE1D9`, `--sf-border-subtle: #EAECE6`, `--sf-border-strong: #C5CDC2`
- **10% Purposeful Brand & Semantic Accents**:
  - Primary Action Yellow: `--sf-yellow: #E7B900` (hover `#D4A900`, soft `#FFF8E3`, accessible ink `#211D0C`)
  - Operational Green: `--sf-green: #397B50` (ink `#245736`, tint `#EDF6EF`)
  - Alert Crimson / Pink: `--sf-danger: #B94747`, `--sf-pink: #C85F78` (ink `#8F2D46`, tint `#FFF0F2`)
  - Technical Slate Blue: `--sf-blue: #426E9C` (ink `#2A4E73`, tint `#EDF3F9`)
- **Optical Media Stage**: `--sf-video-stage: #171B18` is strictly scoped to the 16:9 optical video viewport inside light-framed cards.
- **Light-Only**: `color-scheme: light` enforced globally; no dark mode toggle or dark page chrome.

---

## 2. Typography & Tabular Precision

- **Display & UI Sans**: `Plus Jakarta Sans` (`400`, `500`, `600`, `700`, `800`) via `next/font/google` (`--font-plus-jakarta`).
- **Telemetry & Numeric Mono**: `JetBrains Mono` (`400`, `500`, `600`, `700`) via `next/font/google` (`--font-jetbrains-mono`), paired with `font-variant-numeric: tabular-nums` (`.sf-kpi`, `.sf-kpi-lg`) for frame IDs, latency ms, FPS, confidence scores, and coordinates.
- **Hierarchy Scale**: `.sf-display`, `.sf-h1`, `.sf-h2`, `.sf-h3`, `.sf-kicker`, `.sf-body`, `.sf-caption`, `.sf-micro` with `text-wrap: balance` on display and section headings.

---

## 3. Adaptive Shell & Operational Pages

- **Top Navigation Bar (64px mobile/tablet, 72px desktop)**: Custom optical focus-frame SVG mark (`SightforgeMark`), active workspace breadcrumb & station switcher, honest runtime telemetry (`Stream status`, conditional `Visible tracks` & `Inference time`), Engine health trigger, contextual quick action, and Operator Session menu.
- **Desktop Sidebar (`lg+`)**: Collapsible rail (`256px` expanded / `76px` icon rail) covering 8 operational views (`Platform Overview`, `Live Cameras`, `Fleet Grid`, `Activity Log`, `CV Analytics`, `Zones & Alerts`, `System Settings`, `Edge Engine`) anchored by a live `EngineStatusPanel`.
- **Tablet Navigation (`md` 768px-1023px)**: Compact `76px` icon rail preserving maximum viewport width, paired with an accessible slide-out full drawer when expanded from the top bar.
- **Mobile Navigation Drawer (`<768px`)**: Slide-out drawer (`280px`) with Escape-key dismissal, backdrop click dismissal, all 8 views, and runtime engine summary without exceeding the 15% sticky viewport budget.
- **Accessibility & Motion**: Zero horizontal overflow, `2px solid #E7B900` focus-visible rings, touch targets `>= 40px` (`44px` on mobile), explicit text + icon state pairing, and full `prefers-reduced-motion` support.
