---
name: "CarePoint Design System"
description: "Calm, clinical-grade appointment and family care portal built on pale gray-blue canvases, crisp white cards, deep navy typography, cobalt-blue primary actions, and soft pastel schedule states."
---

## Overview

CarePoint is a responsive patient and clinician appointment booking system designed for clarity, warmth, and effortless family coordination. The visual language pairs a pale gray-blue canvas with elevated white cards, subtle hairline borders, deep navy text, and cobalt-blue primary actions. Statuses and calendar events use soft pastel tints paired with explicit text labels so schedule density remains calm and scannable across desktop and mobile.

## Colors

The palette anchors on a rich Cobalt Blue primary for key actions and active navigation states, set against a cool pale gray-blue canvas (`#E8EDF5`) and pure white card surfaces (`#FFFFFF`). Deep navy (`#0F1E3D`) provides crisp legibility for headings and primary data, while soft pastel event tints distinguish appointment statuses without visual noise.

```yaml
colors:
  canvas-bg: "#E8EDF5"
  surface-card: "#FFFFFF"
  surface-subtle: "#F5F7FB"
  border-subtle: "#E2E8F0"
  navy: "#0F1E3D"
  slate-muted: "#5B6B8C"
  cobalt: "#1B4EE3"
  on-cobalt: "#FFFFFF"
  cobalt-soft: "#EEF3FF"
  event-lavender: "#F3EEFF"
  event-lavender-border: "#D4C4FC"
  event-lavender-text: "#4A2C91"
  event-mint: "#ECFDF3"
  event-mint-border: "#A6F4C5"
  event-mint-text: "#065F46"
  event-sky: "#EFF6FF"
  event-sky-border: "#BFDBFE"
  event-sky-text: "#1E40AF"
  event-amber: "#FFFBEB"
  event-amber-border: "#FDE68A"
  event-amber-text: "#92400E"
  event-rose: "#FFF1F2"
  event-rose-border: "#FECDD3"
  event-rose-text: "#9F1239"
  light:
    primary: "#1B4EE3"
    on-primary: "#FFFFFF"
    primary-container: "#EEF3FF"
    on-primary-container: "#002584"
    secondary: "#4B5B9A"
    on-secondary: "#FFFFFF"
    secondary-container: "#DDE1FF"
    on-secondary-container: "#1B2B68"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#E8EDF5"
    on-background: "#0F1E3D"
    surface: "#FFFFFF"
    on-surface: "#0F1E3D"
    surface-variant: "#F5F7FB"
    on-surface-variant: "#5B6B8C"
    surface-container-low: "#F8FAFC"
    surface-container: "#F1F5F9"
    surface-container-high: "#E8EDF5"
    outline: "#747687"
    outline-variant: "#E2E8F0"
```

## Typography

**Red Hat Text** brings geometric clarity and approachable warmth to headings and navigation, while **Instrument Sans** delivers clean, legible body copy, form labels, and dense calendar metadata. **Spline Sans Mono** is reserved for OTP digits, time slots, and clinical codes. All numeric timestamps and dates use `tabular-nums`.

```yaml
typography:
  display-md:
    fontFamily: "Red Hat Text"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.1px
  title-lg:
    fontFamily: "Red Hat Text"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0.5px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop views use a framed white application shell (`max-w-[1280px]`) centered on the pale gray-blue canvas, with a 280px left sidebar for the mini month calendar and upcoming appointments list beside the fluid weekly calendar grid. Mobile views (`390px`) use single-column stacks with generous 16px horizontal page padding and 12px–16px vertical rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy relies on tonal contrast between the pale gray-blue canvas (`#E8EDF5`) and crisp white cards (`#FFFFFF`), reinforced by 1px subtle borders (`#E2E8F0`). Primary app shells and floating detail popovers use soft, diffused ambient shadows (`0 8px 24px -4px rgba(15, 30, 61, 0.08)`), avoiding heavy drop shadows or dark outlines.

## Shapes

Generous rounded corners create an approachable clinical feel: pill shapes (`9999px`) for primary buttons, navigation tabs, and status badges; `16px`–`24px` for outer application shells and cards; and `12px` for calendar event blocks, date pills, and form inputs.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are calm, crisp, and purposeful. Hover and selection states respond within 120ms so slot picking and date switching feel immediate, while floating detail panels enter smoothly over 200ms with deceleration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Reassuring, clear, and respectful—concise clinical precision without cold jargon.
- **Capitalization:** Sentence case for headings, buttons, navigation items, and status labels (e.g., "Book appointment", "Next available date").
- **Action Labels:** Use clear verb phrases naming the outcome ("Send OTP", "View availability", "Confirm booking", "View appointment").
- **Status Pairing:** Never rely on color alone; every calendar event and status pill pairs a soft pastel tint with an explicit text label ("Confirmed", "Pending", "Completed", "Cancelled").
- **Dates & Times:** Use concise, scannable formats with `tabular-nums` (e.g., `Wed, Dec 3`, `10:30 AM – 11:00 AM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
