---
name: MGM Faenza
description: Fantasy club atlas and member tools in green-black and antique brass.
colors:
  paper: "#eee9dd"
  muted: "#b7bcb5"
  copper: "#d69a72"
  teal: "#8ac6bf"
  line: "#3c4440"
  site-bg: "#191d1c"
  app-bg: "#171e1a"
  app-gold: "#dfb77d"
  app-muted: "#c4c7b9"
  nav-bg: "#1b251f"
  active-gold: "#f3ca8c"
  create-gold: "#dab27b"
  forest-panel: "#1b2b21"
  field-bg: "#202722"
  field-border: "#596259"
typography:
  display:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "clamp(60px,7.6vw,104px)"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-.025em"
  app-title:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "44px"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-.025em"
  headline:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-.015em"
  event-title:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.75
  metadata:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  button:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 700
rounded:
  control: "3px"
  circle: "50%"
spacing:
  compact: "8px"
  control-gap: "18px"
  row-gap: "16px"
  panel: "20px"
  gutter: "24px"
  section: "28px"
components:
  button-primary:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.site-bg}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "14px 24px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "14px 24px"
  field:
    backgroundColor: "{colors.field-bg}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "13px 14px"
  venue-filter:
    backgroundColor: "{colors.forest-panel}"
    textColor: "#f8e4bc"
    padding: "10px 16px"
  venue-filter-selected:
    backgroundColor: "{colors.app-gold}"
    textColor: "#18241c"
    padding: "10px 16px"
  venue-popup:
    backgroundColor: "{colors.forest-panel}"
    textColor: "#eee9d9"
    padding: "20px"
  create-action:
    backgroundColor: "{colors.create-gold}"
    textColor: "#17221b"
    rounded: "{rounded.circle}"
    size: "56px"
---

# Design System: MGM Faenza

## Overview

**Creative North Star: "The Club Atlas"**

The incumbent MGM world combines green-black surfaces, warm metal accents, condensed display lettering and a painted local fantasy atlas. The app extends that world with readable member tools and a fixed five-destination navigation bar.

Artwork provides atmosphere; HTML controls carry venue names, dates and actions. Compact, ruled lists and restrained panels preserve room for the map and club information.

**Key Characteristics:**

- Green-black surfaces with copper and antique brass accents.
- Barlow Condensed headings paired with DM Sans text.
- Painted atlas, geometric ornament and consistent stroke SVG icons.

## Colors

### Primary

Copper carries the incumbent website's primary buttons and ornament. App gold marks venue selection and map accents; active gold marks current navigation and focus. The central create action uses its own warmer brass fill.

### Secondary

Teal remains the incumbent site's complementary status and secondary illustration accent.

### Neutral

Paper supplies principal text; muted and app-muted support explanatory copy. Site-bg and app-bg anchor the two shells. Forest-panel supports venue controls and popups; nav-bg distinguishes fixed navigation. Line and field-border provide restrained separation.

**The Metal Accent Rule.** Preserve the existing copper website controls and brass app accents; keep large reading surfaces dark.

## Typography

Local Barlow Condensed (500, 600, 700) is the display family; local DM Sans (400, 500, 600, 700) is the reading and control family. Both fall back to sans-serif. Use the normative hierarchy above: website display, app title, app headline, event title, body, metadata and button.

App headings inherit uppercase first-level headings and balanced wrapping. Map and section-specific headings retain their contextual sizes; event metadata uses tabular numerals. Paragraphs generally stop at 65ch. Mobile navigation labels are 11px, increasing to 12px above the 700px breakpoint; these sizes are for short destination labels only.

## Layout

The website uses a centered maximum 1440px section frame with 5.5vw gutters; mobile sections use 6% gutters. The app constrains main content to 1080px on screens at least 800px wide, the fixed navigation to 720px, and home-body reading content to 960px. App sections use 28px by 24px padding.

The app atlas preserves its full 3:2 artwork with object-fit contain. Its title/control area reserves 144px above the art and a 36px caption strip below; desktop art caps at 810px wide and 540px high. Venue controls remain positioned relative to that art. Bottom navigation has five equal columns, at least 84px height and safe-area-aware padding. The shell reserves calc(96px + env(safe-area-inset-bottom)) beneath content.

Member tools collapse to single-column app panels; the create form caps at 660px. Lists use hairline separators and wrapping text rather than dense card grids. Controls retain at least 44px interaction height; primary buttons are at least 48px high.

**The Whole Atlas Rule.** Keep the complete painted atlas and both interactive venues visible at narrow widths.

## Elevation & Depth

Depth combines tonal forest layers, thin metal outlines, clipped geometric ornament and soft dark shadows. Existing website illustrations may tilt and carry directional shadows. The app keeps its map controls steady; popup and fixed navigation shadows separate actionable layers from artwork. Exact shadow and motion values live in the sidecar. Reduced-motion preferences disable animations and transitions.

## Shapes

Buttons and fields use subtly softened corners; venue filters, panels and map labels stay square. Circles identify the central create action and existing icon controls. Existing diamond and clipped-corner ornament belongs to the fantasy material vocabulary; it does not replace readable control labels.

## Components

### Buttons

Primary buttons use copper, dark text, a thin copper border and a small outlined diamond before the label. Hover lightens the fill; secondary buttons are transparent with paper text and a subdued green-gray border. App focus is a 3px active-gold outline offset 4px. Disabled app buttons use .55 opacity and a waiting cursor.

### Inputs / Fields

Forest fields use a green-gray stroke and paper text, with copper carets. App values use 16px text and labels use 14px. The app focus treatment also applies to inputs, selects and textareas.

### Navigation

Five fixed destinations use consistent stroke icons, muted labels and active-gold selection. The central create action is a raised brass circle (56px), with a larger 29px icon; ordinary icons are 23px. Destination links have at least 58px height.

### Chips

Venue filters are rectangular outlined buttons with 44px minimum height. Expanded map controls and selected filters swap forest fill for app gold and dark text. Existing website status pills remain separate from these action controls.

### Cards / Containers

Venue popups use a forest panel, 20px padding, a soft shadow and 440px maximum width. A 44px close control sits at the top right. Event rows use a 16px gap, 22px vertical padding and a forest divider; dates remain 14px and titles 26px. App member panels are transparent and unboxed.

## Do's and Don'ts

### Do:

- Do retain the illustrated atlas and readable HTML venue controls.
- Do use condensed headings and DM Sans for forms, dates and navigation.
- Do keep mobile controls at least 44px tall and form text at 16px.
- Do preserve safe-area clearance around the fixed app navigation.

### Don't:

- Don't crop away either venue from the app atlas.
- Don't introduce a replacement palette or unrelated display face.
- Don't use tiny display lettering for event metadata or form values.
