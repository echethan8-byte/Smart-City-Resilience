---
name: Ecological Intelligence & Urban Resilience
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#3f4944'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
  outline: '#6f7973'
  outline-variant: '#bec9c2'
  surface-tint: '#1b6b51'
  primary: '#004532'
  on-primary: '#ffffff'
  primary-container: '#065f46'
  on-primary-container: '#8bd6b7'
  inverse-primary: '#8bd6b6'
  secondary: '#006c49'
  on-secondary: '#ffffff'
  secondary-container: '#6cf8bb'
  on-secondary-container: '#00714d'
  tertiary: '#7f000f'
  on-tertiary: '#ffffff'
  tertiary-container: '#a9081a'
  on-tertiary-container: '#ffb5af'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#a6f2d1'
  primary-fixed-dim: '#8bd6b6'
  on-primary-fixed: '#002116'
  on-primary-fixed-variant: '#00513b'
  secondary-fixed: '#6ffbbe'
  secondary-fixed-dim: '#4edea3'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#005236'
  tertiary-fixed: '#ffdad7'
  tertiary-fixed-dim: '#ffb3ad'
  on-tertiary-fixed: '#410004'
  on-tertiary-fixed-variant: '#930013'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 18px
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.04em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.01em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 0.75rem
  gutter-desktop: 1.25rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system is engineered for civic researchers, urban planners, and environmental policymakers monitoring urban heat islands (UHI), land surface temperatures (LST), and green cover indices. The brand personality embodies precision, environmental urgency, clarity, and scientific authority. It bridges raw geospatial satellite analytics with intuitive, field-ready mobile intelligence.

The visual style embraces modern ecological minimalism combined with crisp, high-density analytical components. Surfaces are predominantly light, airy, and clean, framed by deep forest emerald accents, luminous mint progress indicators, and high-visibility heat risk warnings. Visual hierarchy prioritizes quick spatial comprehension on mobile viewports through crisp structural cards, compact data badges, and scannable ecological telemetry.

## Colors

The color palette reflects natural canopy density paired with urgent environmental telemetry:

- **Primary (`#065f46` - Deep Forest Emerald):** The foundational brand color used for top-level headers, primary active indicators, critical branding badges, and key interactive state triggers. An intermediate shade (`#047857`) serves as hover or active focal points.
- **Secondary (`#10b981` - Vibrant Mint):** Represents thriving vegetation, positive environmental deltas, positive NDVI scores, and interactive micro-highlights.
- **Tertiary & Risk Severity Tiers:**
  - **Severe / Very High Risk (`#ef4444` Crimson):** Critical surface temperature anomalies, extreme heat stress alerts, and severe canopy loss.
  - **Elevated / High Risk (`#f59e0b` Amber):** Warming trends and cautionary urban heat buildup.
  - **Moderate (`#eab308` Yellow):** Transitional urban surface conditions.
  - **Stable / Water / Cool Infrastructure (`#0284c7` Cerulean Blue):** Water bodies, cooling corridors, and non-thermal features.
- **Neutrals:** Crisp off-white backgrounds (`#f8fafc` to `#f1f5f9`) establish high contrast against dark slate text (`#0f172a` primary text, `#475569` secondary captions) with soft, deliberate structural borders (`#e2e8f0`).

## Typography

The typography couples the humanistic, legible curves of **Plus Jakarta Sans** for mobile interfaces with the technical precision of **JetBrains Mono** for scientific metrics, coordinates, sensor timestamps, and delta indicators.

- **Headlines & Titles:** Rendered in bold/extrabold weights with tight tracking to give dashboards an editorial, authoritative command without sacrificing vertical space on compact screens.
- **Body:** Scaled for optimal screen readability under direct outdoor sunlight, relying on high contrast against light card containers.
- **Labels & Numerical Telemetry:** All ecological indicators (e.g., `+4.8 pp`, `34.2 °C`, `NDVI ≥ 0.6`) utilize tabular figures via the monospaced label stack, preventing UI jitter during real-time data streaming and comparison.

## Layout & Spacing

This design system uses a flexible grid optimized for density and readability on touch screens:

- **Mobile Viewports (under 768px):** Adopts a 4-column fluid layout with `1rem` outer canvas padding and `0.75rem` gutters. Metric cards stack in a 2x2 grid or horizontal swipe tracks.
- **Tablet / Split Screen (768px - 1024px):** Expands to an 8-column system where map viewports and analytical charts rest side-by-side.
- **Rhythm & Touch Density:** Component internal paddings follow strict increments of `0.25rem`. Touch targets conform to a minimum interactive height of `44px` with `0.5rem` minimum gaps between adjacent actions to ensure field usability.

## Elevation & Depth

Visual hierarchy uses tonal surface stacking paired with soft ambient diffusion:

- **Base Canvas:** Neutral base (`#f8fafc`) setting an expansive stage.
- **Card Containers (Level 1):** Solid white (`#ffffff`) background bounded by a crisp `1px` border (`#e2e8f0`). Elevated slightly with an ambient shadow: `0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.03)`.
- **Active / Alert Overlay (Level 2):** Floating inspection sheets, bottom sheets, and sticky map controllers use an elevated shadow: `0 10px 15px -3px rgba(6, 95, 70, 0.08), 0 4px 6px -4px rgba(6, 95, 70, 0.04)` with subtle green-tinted occlusion.
- **Micro Overlays:** Backdrop blur filters (`backdrop-blur-md` with `rgba(255, 255, 255, 0.85)`) on navigation headers and floating geospatial pill toggles maintain context while reading maps.

## Shapes

The design uses a refined balance between soft geometric containers and fully rounded status indicators:

- **Metric Cards & Map Frames:** Styled with `rounded-lg` (`1rem` / `16px`) corners, establishing a contemporary, friendly aesthetic that prevents visual harshness when multiple cards sit closely.
- **Badges, Filter Chips, and Tags:** Styled with pill geometries (`rounded-full` / `9999px`) to immediately convey interactivity or distinct status categories (e.g., project badge `PRJ-20`, status alerts).
- **Form Inputs & Action Buttons:** Calibrated at `0.5rem` (`8px`) to maintain strong structural form.

## Components

### Metric & KPI Cards
- Encased in white containers with `1px` border (`#e2e8f0`) and `rounded-lg`.
- Feature a circular icon avatar (`40x40px`) on the left with a 10% tinted background matching the metric type (e.g., mint green for vegetation, light coral for LST).
- Pair primary metrics in `Plus Jakarta Sans` bold with comparative deltas (`vs 2005`) in `JetBrains Mono` accompanied by directional trend arrows (`▲` / `▼`).

### Badges & Pill Indicators
- **Project Identifiers:** Deep emerald background (`#065f46`) with white monospaced text and a subtle inner stroke.
- **Thermal Warning Tags:** 4-tier risk chips (Low: `#10b981`, Moderate: `#eab308`, High: `#f59e0b`, Very High: `#ef4444`) with 12% tinted backgrounds, saturated text, and leading status dots.

### Buttons & Interactive Controls
- **Primary Buttons:** Solid deep emerald fill (`#065f46`), crisp white typography, `44px` height, and `0.5rem` radius with subtle active depression scaling.
- **Segmented Index Switchers (NDVI / LST / NDBI / LULC):** Horizontal pill rail where the active segment gains a solid emerald or risk-toned background with an icon and bold label, while inactive segments sit on a transparent ground with low-contrast slate icons.

### Data Visualizations & Environmental Maps
- **Map Legends:** Float over geospatial canvases with frosted glass backdrops (`rgba(255, 255, 255, 0.9)`), containing compact vertical gradient bars or discrete swatch lists paired with `label-sm` ranges.
- **Charts:** Line charts use smoothed splines (`stroke-width: 2.5px`) with circular coordinate points. Donut distribution charts include a centered aggregate metric and clear horizontal legend chips.
- **Insight Banners:** Grounded by a vertical left accent bar (`3px` width) in emerald or warning tones, housing an icon and concise bullet recommendations.