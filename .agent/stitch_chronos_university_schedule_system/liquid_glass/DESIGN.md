---
name: Liquid Glass
colors:
  surface: "#f7f9fd"
  surface-dim: "#d8dade"
  surface-bright: "#f7f9fd"
  surface-container-lowest: "#ffffff"
  surface-container-low: "#f2f4f8"
  surface-container: "#eceef2"
  surface-container-high: "#e6e8ec"
  surface-container-highest: "#e0e2e6"
  on-surface: "#191c1f"
  on-surface-variant: "#46464b"
  inverse-surface: "#2d3134"
  inverse-on-surface: "#eff1f5"
  outline: "#77767b"
  outline-variant: "#c7c6cb"
  surface-tint: "#5e5e64"
  primary: "#000000"
  on-primary: "#ffffff"
  primary-container: "#1a1b21"
  on-primary-container: "#83838a"
  inverse-primary: "#c7c6cd"
  secondary: "#005ab7"
  on-secondary: "#ffffff"
  secondary-container: "#0372e4"
  on-secondary-container: "#fefcff"
  tertiary: "#000000"
  on-tertiary: "#ffffff"
  tertiary-container: "#171c25"
  on-tertiary-container: "#7f848f"
  error: "#ba1a1a"
  on-error: "#ffffff"
  error-container: "#ffdad6"
  on-error-container: "#93000a"
  primary-fixed: "#e3e1e9"
  primary-fixed-dim: "#c7c6cd"
  on-primary-fixed: "#1a1b21"
  on-primary-fixed-variant: "#46464c"
  secondary-fixed: "#d7e2ff"
  secondary-fixed-dim: "#abc7ff"
  on-secondary-fixed: "#001b3f"
  on-secondary-fixed-variant: "#00458f"
  tertiary-fixed: "#dee2ef"
  tertiary-fixed-dim: "#c2c6d3"
  on-tertiary-fixed: "#171c25"
  on-tertiary-fixed-variant: "#424751"
  background: "#f7f9fd"
  on-background: "#191c1f"
  surface-variant: "#e0e2e6"
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: 56px
    fontWeight: "700"
    lineHeight: 64px
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: "600"
    lineHeight: 48px
    letterSpacing: -0.025em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 30px
    fontWeight: "600"
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: "600"
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: "600"
    lineHeight: 26px
    letterSpacing: -0.015em
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: "600"
    lineHeight: 22px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: "400"
    lineHeight: 26px
    letterSpacing: -0.01em
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: "400"
    lineHeight: 22px
    letterSpacing: -0.005em
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: "400"
    lineHeight: 18px
    letterSpacing: 0em
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: "600"
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: "600"
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  gutter-lg: 2rem
  margin: 2rem
  margin-mobile: 1rem
  margin-desktop: 3rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system channels an advanced, spatial-grade glassmorphic aesthetic inspired by cutting-edge desktop and spatial operating systems. The personality is hyper-focused, pristine, architectural, and optically refined. It delivers an ethereal tactile quality—balancing physical light physics with digital precision.

Key qualities:

- **Optical Precision:** Every layer balances variable transparency, refractive-style top rim specular highlights, and calibrated backdrop filtration.
- **Physical Weightlessness:** Floating glassy planes hover against a softly graded atmospheric canvas, avoiding dense flat fills.
- **Micro-tactile Depth:** Surfaces feature crisp, razor-sharp 1px light boundaries paired with ambient diffused occlusion, emulating multi-layered polished crystal and liquid acrylic.

## Colors

The palette is rooted in an ultra-clean monochrome and slate foundation with high-precision optical accents:

- **Canvas & Backdrops:** Built around sophisticated cool neutrals ranging between `#E9ECEF`, `#E5E7EB`, and `#DEE2E6`, offering neutral contrast for white refraction and specular rims.
- **Glass Planes:** Base transparent whites ranging from `rgba(255, 255, 255, 0.65)` for deep containers to `rgba(255, 255, 255, 0.85)` for interactive controls and elevated popovers.
- **Light Accents & Rims:** Pure white highlights (`rgba(255, 255, 255, 0.9)`) on top borders, and soft inner rim glows (`rgba(255, 255, 255, 0.4)`).
- **Text & Foreground:** Deep obsidian slate (`#090A0F`) for primary hierarchy, graphite (`#434852`) for secondary labels, and pure white (`#FFFFFF`) on inverted/solid interactive targets.
- **Accent:** Precision system azure (`#0071E3`) reserved for decisive actions, active focus indicators, and semantic toggles.

## Typography

Plus Jakarta Sans provides geometric clarity with subtle rounded warmth, mimicking precision engineered Apple hardware and platform typefaces.

Rules:

- Apply tighter negative letter spacing (`-0.02em` to `-0.03em`) to all headlines to maintain dense, intentional visual grouping across translucent surfaces.
- Never use font weights below `400`. Translucent and blurred surfaces require solid stroke weight to prevent chromatic bleeding and maintain WCAG AAA compliance.
- Labels and captions utilize slightly boosted letter spacing and `600` weight to retain legibility over refractive backgrounds.

## Layout & Spacing

The layout follows a fluid-responsive 12-column grid system anchored by breathable ambient margins:

- **Desktop (1024px+):** 12 columns, `gutter-lg` (32px), `margin-desktop` (48px) safe edge inset.
- **Tablet (768px - 1023px):** 8 columns, `gutter` (24px), `margin` (32px) outer canvas margins.
- **Mobile (<768px):** 4 columns, `gutter-sm` (16px), `margin-mobile` (16px) margins.

Glass cards require generous internal padding (`space-lg` to `space-xl`) to establish negative visual boundaries without needing heavy opaque fills.

## Elevation & Depth

Elevation is achieved using optical glass physics: a combination of high-radius backdrop diffusion, dual-boundary light injection, and low-opacity ambient occlusion.

### The Glass Recipe

1. **Backdrop Blur:** Minimum `24px` to `40px` blur (`backdrop-filter: blur(24px) saturate(180%)`).
2. **Surface Fill:** Linear gradient from `rgba(255, 255, 255, 0.72)` at the top to `rgba(255, 255, 255, 0.52)` at the bottom.
3. **Specular Rim (Border):** 1px perimeter border set to `rgba(255, 255, 255, 0.6)`. The top edge is accented with an additional highlight: `border-t: 1px solid rgba(255, 255, 255, 0.9)`.
4. **Inner Specular Reflection:** Subtle inset shadow: `inset 0 1px 1px 0 rgba(255, 255, 255, 0.8), inset 0 -1px 1px 0 rgba(0, 0, 0, 0.03)`.
5. **Occlusion Drop Shadows:**
   - **Level 1 (Dock & Embedded Controls):** `0 4px 16px -2px rgba(0, 0, 0, 0.04), 0 1px 2px 0 rgba(0, 0, 0, 0.02)`.
   - **Level 2 (Cards & Panels):** `0 12px 32px -4px rgba(9, 10, 15, 0.06), 0 4px 12px -2px rgba(9, 10, 15, 0.03)`.
   - **Level 3 (Modals, Overlays, Floating Menus):** `0 24px 64px -8px rgba(9, 10, 15, 0.12), 0 8px 24px -4px rgba(9, 10, 15, 0.04)`.

## Shapes

Shapes echo continuous Apple-style squircle curves (`smooth-corners`) using high corner smoothing.

- **Micro Controls (Tooltips, Badges, Toggles):** 8px (`rounded-md`).
- **Standard Controls (Buttons, Inputs, Selectors):** 12px–16px (`rounded-lg`).
- **Floating Panels, Sheet Trays & Cards:** 24px (`rounded-xl`).
- **Outer Windows & System Modals:** 32px to 40px (`rounded-2xl`).
- **Pills & Status Indicators:** Fully rounded circular radiuses (`rounded-full`).

## Components

### Buttons

- **Primary:** High-contrast pure black obsidian core (`#090A0F`), text in `#FFFFFF`, with an ultra-subtle top rim `inset 0 1px 0 0 rgba(255,255,255,0.2)`. Hover shifts to `#1D1F27` with a soft scale of `1.01`.
- **Glass / Secondary:** `rgba(255, 255, 255, 0.65)` fill, `backdrop-blur-md`, 1px border `rgba(255, 255, 255, 0.8)`, text in `#090A0F`. Hover shifts fill to `rgba(255, 255, 255, 0.85)` and enhances the top specular rim.
- **Ghost:** Transparent background, text `#434852`, active background hover `rgba(255, 255, 255, 0.4)`.

### Cards & Panels

- Translucent container with `backdrop-blur-xl`, `border: 1px solid rgba(255, 255, 255, 0.65)`, top-edge highlight `border-t-white/90`, and Level 2 elevation shadow.
- Inner elements sit directly on the glass surface or within sunken glass recesses (`rgba(0, 0, 0, 0.03)` with `inset 0 1px 2px rgba(0,0,0,0.06)`).

### Input Fields

- Recessed frosted capsule with `rgba(255, 255, 255, 0.5)` background, `backdrop-blur-md`, and 1px border in `rgba(0, 0, 0, 0.08)`.
- **Focus:** Border transitions to system accent `#0071E3` with an outer soft glow ring `0 0 0 3px rgba(0, 113, 227, 0.18)` and surface fill whitening to `rgba(255, 255, 255, 0.9)`.

### Chips & Badges

- Compact pill-shaped modules. Background `rgba(255, 255, 255, 0.6)`, 1px border `rgba(255, 255, 255, 0.75)`, text `#090A0F`.
- Selected state turns solid `#090A0F` with `#FFFFFF` text.

### Checkboxes & Radios

- 20px squircle containers with `rgba(255, 255, 255, 0.7)` fill and 1px rim.
- Checked state switches to `#0071E3` with an inset specular gleam and a crisp white vector checkmark.

### Floating Dock / Navigation Bar

- Autonomous floating glass capsule suspended above the canvas margin.
- `backdrop-blur-2xl`, linear gradient fill (`rgba(255, 255, 255, 0.8)` to `rgba(255, 255, 255, 0.6)`), full outer rim with top light reflection, housing icon items that reveal liquid pill selection tabs on hover.
