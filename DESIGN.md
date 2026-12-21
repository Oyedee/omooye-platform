---
version: alpha
name: OMO-OYE Enterprise
description: Website and admin dashboard for a dealership that buys cars at US auctions and ships them to Nigeria.
colors:
  brand-red: '#fc2000'
  brand-orange: '#ff6600'
  on-orange: '#0a0a0b'
  brand-navy: '#001778'
  navy-600: '#002281'
  navy-500: '#003395'
  navy-950: '#000a3a'
  tag-steel: '#646663'
  canvas: '#f3f4f8'
  surface: '#ffffff'
  surface-sky: '#eaf1fb'
  surface-raised: '#ffffff'
  surface-sunken: '#eceef4'
  ink: '#0b0e1c'
  ink-muted: '#52586b'
  ink-subtle: '#656b7d'
  ink-on-navy: '#ffffff'
  action: '#d41b00'
  action-hover: '#b01600'
  on-action: '#ffffff'
  link: '#003395'
  border: 'rgba(11, 14, 28, 0.09)'
  border-strong: '#8a8f9e'
  focus: '#003395'
  success: '#0d7a3f'
  success-soft: '#e3f4ea'
  warning: '#a14b06'
  warning-soft: '#fdf0dd'
  danger: '#c0150c'
  danger-soft: '#fde7e4'
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontWeight: 800
  sans:
    fontFamily: Plus Jakarta Sans
  mono:
    fontFamily: IBM Plex Mono
    fontWeight: 500
  display-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 72px
    lineHeight: 1.02
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    lineHeight: 1.08
  headline:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    lineHeight: 1.2
  price:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    lineHeight: 1.05
  title:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    lineHeight: 26px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    lineHeight: 28px
  body:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    lineHeight: 24px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    lineHeight: 20px
  label:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    lineHeight: 20px
  eyebrow:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    lineHeight: 16px
  caption:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    lineHeight: 16px
rounded:
  sm: 8px
  md: 12px
  lg: 20px
  xl: 28px
  band: 40px
components:
  button-primary:
    backgroundColor: '{colors.action}'
    textColor: '{colors.on-action}'
    typography: '{typography.label}'
  button-primary-hover:
    backgroundColor: '{colors.action-hover}'
  button-navy:
    backgroundColor: '{colors.brand-navy}'
    textColor: '{colors.ink-on-navy}'
    typography: '{typography.label}'
  button-navy-hover:
    backgroundColor: '{colors.navy-500}'
  button-outline:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
  card:
    backgroundColor: '{colors.surface-raised}'
    rounded: '{rounded.xl}'
  input:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.md}'
    height: 44px
  footer-band:
    backgroundColor: '{colors.brand-navy}'
    textColor: '{colors.ink-on-navy}'
    rounded: '{rounded.band}'
---

## Overview

OMO-OYE sells cars bought at US auctions and shipped to Nigeria. The design follows the company's printed flyers: deep navy, a red-to-orange "heat" accent, heavy headlines, pill tags and numbered steps. These sit on a quiet off-white canvas with white cards, so the photos and prices carry each page.

## Colors

- The page background is `canvas`. Content sits on `surface` cards; `surface-sunken` fills photo wells, chips and table headers; `surface-sky` is for icon discs and quiet highlights.
- `action` (red) is for the one primary action in a view: Find a car, Call, Sign in, Save. Secondary actions are `brand-navy` or outline.
- The heat gradient (`brand-red` to `brand-orange`) is only for display headlines on navy or canvas, step numbers, and the footer's top line. Prices are solid `brand-navy`, so they never read as a warning or compete with the red call to action.
- Status always pairs a `*-soft` fill with its strong colour, an icon and a word, so it never relies on colour alone.
- Small text uses `ink`, `ink-muted` or `ink-subtle`. Each passes 4.5:1 on `canvas` and `surface`. Don't go lighter than `ink-subtle`.
- Input borders use `border-strong` (3:1 against white). Card and divider lines use the low-opacity `border`.

## Themes

The dark values exist in `apps/web/src/styles/tokens.css` under `[data-theme='dark']`, but no screen uses them yet.

| Token          | Light                  | Dark                      |
| -------------- | ---------------------- | ------------------------- |
| canvas         | #f3f4f8                | #060a1c                   |
| surface        | #ffffff                | #0b1129                   |
| surface-raised | #ffffff                | #111a3d                   |
| ink            | #0b0e1c                | #f4f6fb                   |
| ink-muted      | #52586b                | #a9b0c4                   |
| link           | #003395                | #8fa6ff                   |
| border         | rgba(11, 14, 28, 0.09) | rgba(255, 255, 255, 0.09) |
| focus          | #003395                | #ffb27a                   |

## Typography

- Plus Jakarta Sans is the only text face, on the website and in the dashboard. `font-display` sets it extra bold with slightly tight letter spacing for page titles, section titles, the hero and prices. Headlines are in sentence case; only the small eyebrow labels and kicker pills are uppercase.
- Below headlines, hierarchy comes from weight and colour (semibold for titles and labels, regular for body), not extra sizes.
- IBM Plex Mono is only for stock numbers, VIN fragments and enquiry references.
- Display, headline and price sizes scale with the viewport, between a phone minimum and the values above.
- Headings use balanced wrapping and paragraphs use pretty wrapping. Prices, counts and phone numbers use tabular figures.
- Ogaranya is the brand typeface, but its licence forbids serving it as a webfont. Never add its files to the site.

## Layout

- Content is centred at a maximum of 72rem, with 16px side padding on phones and 24px from tablets up.
- The website header is sticky and translucent over the canvas. The desktop links sit in a white pill group, with the phone number as a navy button.
- Vehicle and filter pages put a sticky panel beside the content on large screens: the filters on listings, the price and contact panel on a vehicle page.
- Every control is at least 44px tall.

## Elevation & Depth

- Depth comes from shadows, not borders. `shadow-card` (a 1px ring plus a soft navy-tinted shadow) marks cards, chips and outline buttons. `shadow-lift` is the hover and open state. `shadow-pop` is for menus, the hero search and the sign-in card.
- Photos get a 1px inner hairline (`photo-edge`) so white cars don't merge with white cards.
- Don't mix bordered and shadowed cards in one view.

## Shapes

- Buttons, chips, tags and status badges are pills (fully rounded).
- Cards use `xl`, photo wells inside cards use `lg` (concentric with the card's padding), inputs use `md`, and thumbnails use `sm` to `md`.
- The footer band and its tagline bar use `band` on the top corners only.

## Components

- Vehicle card: an inset photo with the status badge over its top-left corner, then title, specs line, stock number chip, and a divider above the price. The whole card is the link. The WhatsApp button sits above that link.
- Logo: the registered name is OMO-OYE Enterprise, so a small `ink-subtle` caption ("Enterprise" in italics by default, editable in Settings) sits centred under the header logo. It stays quiet so it never competes with the OMO-OYE wordmark.
- Section heading: an optional kicker pill (navy tint with an orange dot), then an extra-bold title, with an optional outline action on the right.
- Dashboard: a light sidebar on the canvas. The current item is a white card with navy text and an orange icon. Tables sit in a white rounded card with a sunken header row. Loading states are skeleton bars, and empty states are a dashed panel.
- Vehicle photos: the main photo opens a full-screen viewer with swipe, arrow buttons, arrow keys and thumbnails. Clicking a photo there zooms it 2.5× towards the click point, and moving the pointer pans it.
- Motion uses Tailwind's `ease-out`, redefined to a strong ease-out curve, at 150–200ms for feedback. Buttons and chips scale to 0.97 when pressed (`pressable`). Card photos zoom 3% on hover. All movement turns off under reduced motion.
