---
name: OmniDownloader
colors:
  surface: '#0b1326'
  surface-dim: '#0b1326'
  surface-bright: '#31394d'
  surface-container-lowest: '#060e20'
  surface-container-low: '#131b2e'
  surface-container: '#171f33'
  surface-container-high: '#222a3d'
  surface-container-highest: '#2d3449'
  on-surface: '#dae2fd'
  on-surface-variant: '#c2c6d6'
  inverse-surface: '#dae2fd'
  inverse-on-surface: '#283044'
  outline: '#8c909f'
  outline-variant: '#424754'
  surface-tint: '#adc6ff'
  primary: '#adc6ff'
  on-primary: '#002e6a'
  primary-container: '#4d8eff'
  on-primary-container: '#00285d'
  inverse-primary: '#005ac2'
  secondary: '#4cd7f6'
  on-secondary: '#003640'
  secondary-container: '#03b5d3'
  on-secondary-container: '#00424e'
  tertiary: '#4edea3'
  on-tertiary: '#003824'
  tertiary-container: '#00a572'
  on-tertiary-container: '#00311f'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d8e2ff'
  primary-fixed-dim: '#adc6ff'
  on-primary-fixed: '#001a42'
  on-primary-fixed-variant: '#004395'
  secondary-fixed: '#acedff'
  secondary-fixed-dim: '#4cd7f6'
  on-secondary-fixed: '#001f26'
  on-secondary-fixed-variant: '#004e5c'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#0b1326'
  on-background: '#dae2fd'
  surface-variant: '#2d3449'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system is built for resilience, speed, and clarity. It employs a **Corporate / Modern** design style with high-contrast functional accents, engineered specifically for high-performance utility across unstable or low-connectivity environments. The aesthetic evokes absolute reliability, precision, and uninterrupted digital flow, reducing cognitive load for users managing heavy data tasks.

## Colors

The core palette is anchored in deep slate and navy tones to minimize eye strain and optimize OLED battery consumption during long downloads. 

- **Primary (`#3B82F6`):** Electric blue dedicated to primary actions, interactive controls, and 2px accessibility focus rings.
- **Secondary / Accent (`#06B6D4`):** Vibrant cyan reserved strictly for progress indicators, speed metrics, and active data streams.
- **Semantic Status Colors:** Success green (`#10B981`) for completed tasks, warning amber (`#F59E0B`) for paused or throttled states, and error red (`#EF4444`) for failed connections.
- **Neutrals:** Deep backgrounds (`#0F172A`) paired with distinct surface containers (`#1E293B`) to establish clear hierarchy without relying on heavy borders.

## Typography

Typography prioritizes absolute legibility across dense data displays and varied viewing distances—from mobile devices to smart TVs. Inter is utilized with strict weight discipline. Large headers scale down gracefully on mobile viewports to prevent clipping, while tabular figures should be enforced for all speed indicators, file sizes, and countdown timers to maintain vertical alignment.

## Layout & Spacing

This design system uses a strict 4px base grid system, translating to fluid spacing tokens from `space-xs` (4px) to `space-xl` (32px). 

- **Layout Grid:** A responsive 12-column fluid grid system for desktop and tablet form factors, collapsing to a single-column stack on mobile devices.
- **Adaptation:** Outer canvas margins scale from 16px on mobile to 24px on tablet and 32px on desktop. Touch targets maintain a minimum of 48px height to ensure accessibility in adverse usage conditions.

## Elevation & Depth

Depth is conveyed primarily through **tonal layers**, utilizing subtle shifts between the deep slate background (`#0F172A`) and elevated surface containers (`#1E293B`). 

- **Shadows:** Ambient, extra-diffused dark shadows with low opacity are applied to floating action buttons and active modal overlays to lift them cleanly from the canvas.
- **Outlines:** Low-contrast ghost borders (`rgba(255, 255, 255, 0.08)`) separate dense data lists without introducing visual noise.

## Shapes

The shape language is purposefully **Rounded (Level 2)** to maintain a friendly yet industrial digital workspace. 
- Cards, containers, and primary modals utilize `rounded-xl` (12px) and `rounded-2xl` (16px) radii.
- Interactive controls, chips, and status badges employ fully rounded pill shapes to isolate data points and status indicators cleanly from background containers.

## Components

- **Buttons:** Solid electric blue primary buttons with high-contrast text, accompanied by ghost and tonal variants. All buttons must display a distinct 2px electric blue focus ring upon keyboard or accessibility navigation.
- **Chips & Status Badges:** Pill-shaped indicators combining semantic background tints with matching text colors for active, paused, queued, and error states.
- **Progress Bars:** Dual-tone tracks utilizing deep slate backgrounds with vibrant cyan (`#06B6D4`) fill indicators, paired directly with real-time speed and ETA typography.
- **Input Fields:** Deep surface text inputs featuring 1px ghost borders that transition to a 2px electric blue stroke upon focus.
- **Cards:** Elevated surface containers (`#1E293B`) featuring 12px to 16px corner radii, housing active download payloads, file metadata, and contextual action menus.
- **Navigation:** Adaptive layouts supporting collapsible desktop sidebars and mobile bottom navigation bars.
- **Resilience Modules:** High-contrast offline banner alerts and inline error-recovery cards designed for instant readability in low-connectivity regions.