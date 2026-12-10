---
name: Peer 2 Peer
description: Send a file straight from your browser tab to theirs; one green line, two stations, the server off to the side. The mark is P2P with the 2 drawn as the line.
colors:
  line-ink: "#00753a"
  line: "#00964b"
  line-tint: "#dff1e6"
  on-line: "#ffffff"
  signage-black: "#121314"
  on-band: "#f6f5f1"
  band-muted: "#b9bdc2"
  enamel-ground: "#f8f8f7"
  raised-white: "#ffffff"
  ink: "#121314"
  ink-secondary: "#4b4f55"
  muted: "#6b7077"
  hairline: "rgba(18,19,20,.12)"
  hairline-strong: "rgba(18,19,20,.22)"
  signal-wire: "#80868d"
  fault-red: "#c8312a"
  fault-tint: "#f8e3e1"
  night-ground: "#0f1011"
  night-raised: "#18191b"
  night-band: "#000000"
  night-ink: "#ececea"
  night-ink-secondary: "#c3c6ca"
  night-muted: "#9ea3a8"
  night-line: "#1fbf6a"
  night-line-tint: "#11331f"
  night-panel: "#0e2619"
  night-wire: "#6b7077"
  night-fault: "#ff6b5e"
typography:
  display:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(34px, 5.6vw, 64px)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(26px, 3.4vw, 40px)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.005em"
  lead:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(17px, 1.6vw, 20px)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1
  brand:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "-0.01em"
  subhead:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(22px, 2.6vw, 28px)"
    fontWeight: 700
    lineHeight: 1.08
  caption:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
  micro:
    fontFamily: "Overpass, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  mono:
    fontFamily: "Overpass Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "16px"
    fontWeight: 500
    letterSpacing: "0"
    fontFeature: "tnum"
  mono-small:
    fontFamily: "Overpass Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 500
    fontFeature: "tnum"
rounded:
  hairline: "4px"
  control: "6px"
  plate: "8px"
  card: "12px"
  panel: "16px"
  bar: "2px"
  toast: "10px"
  car: "14px"
  car-large: "19px"
  round: "50%"
spacing:
  "4": "4px"
  "8": "8px"
  "12": "12px"
  "16": "16px"
  "20": "20px"
  "24": "24px"
  "32": "32px"
  "40": "40px"
  "56": "56px"
  "72": "72px"
  page-pad: "20px"
  page-pad-wide: "32px"
  max: "1120px"
components:
  button-primary:
    backgroundColor: "{colors.line-ink}"
    textColor: "{colors.on-line}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "0 18px"
    height: "44px"
  button-primary-large:
    backgroundColor: "{colors.line-ink}"
    textColor: "{colors.on-line}"
    rounded: "{rounded.plate}"
    padding: "0 24px"
    height: "52px"
  button-secondary:
    backgroundColor: "{colors.raised-white}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "0 18px"
    height: "44px"
  signage-band:
    backgroundColor: "{colors.signage-black}"
    textColor: "{colors.on-band}"
    typography: "{typography.brand}"
    height: "60px"
  nav-link:
    textColor: "{colors.band-muted}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
  route-bullet:
    backgroundColor: "{colors.line-ink}"
    textColor: "{colors.on-line}"
    rounded: "{rounded.round}"
    size: "32px"
  station:
    backgroundColor: "{colors.raised-white}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.round}"
    size: "64px"
  station-arrived:
    backgroundColor: "{colors.line-ink}"
    textColor: "{colors.on-line}"
    rounded: "{rounded.round}"
    size: "64px"
  car:
    backgroundColor: "{colors.raised-white}"
    textColor: "{colors.line-ink}"
    rounded: "{rounded.car}"
    width: "44px"
    height: "28px"
  card:
    backgroundColor: "{colors.raised-white}"
    rounded: "{rounded.card}"
    padding: "24px"
  server-band:
    backgroundColor: "{colors.line-ink}"
    textColor: "{colors.on-line}"
    rounded: "{rounded.panel}"
    padding: "56px 48px"
  server-band-night:
    backgroundColor: "{colors.night-panel}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.panel}"
    padding: "56px 48px"
---

# Design System: Peer 2 Peer

## Overview

**Creative North Star: "Express Line"**

Peer 2 Peer is drawn as a modernist transit diagram. One green line runs nonstop between two station circles, your tab on the left and theirs on the right. The server is a booth below the line, joined to both stations by a grey dashed signal wire that never touches the track. That one diagram carries the product's whole claim: the file goes straight across, and nothing in the middle holds it. Every page reuses it, from the tool's live route to the guide's large hero route and the broken route on the 404 page.

The ground is enamel white, flat and calm. A black signage band with a thin white rule along its top carries the mark and nav on every page. Numbered steps use round route bullets with white numerals. All words are set in Overpass, and every code, size, limit and timer in Overpass Mono with tabular figures. Density is moderate and steady: wide 72px section rhythm, short sentence-case copy, and one green voice that marks the line, the primary action and arrival. Dark mode is the night platform: near-black ground, pure-black band, and a brighter line green that carries dark text.

The signature is the car, a pill holding a document icon. In the tool it travels the track with real transfer progress, left to right. On the guide's hero it makes one authored run into the destination station, which then fills green with a check. With reduced motion, the arrival is shown at once.

**Key Characteristics:**
- One line, two stations, server off the line: the diagram is the brand.
- Black signage band with a white top rule; green signage-plate buttons.
- Round route bullets with white numerals for every ordered sequence.
- Overpass for words, Overpass Mono with tabular figures for every figure.
- Flat: hairline borders and tonal panels, no drop shadows.
- One left-to-right motion axis, one exponential ease-out.

## Colors

Signage colours: one transit green in two strengths, signage black, enamel white, and quiet greys for everything that is not the line.

### Primary
- **Line Ink** (`line-ink`): the working green. Primary buttons, route bullets, the arrived station, the progress fill on the track, the car's outline and icon, "more" links, focus rings, caret and accent colour, and the drenched "what our server sees" band. It is the only green that carries white text in light mode (white on it measures 5.82:1). As text on the enamel ground it measures 5.48:1.
- **Line** (`line`): the track itself, station rings, the active and past dots in the guide's stop index, and the vertical connector between strip-map stops. It is a line colour, not a fill for text: white on it measures only 3.84:1.
- **Line Tint** (`line-tint`): text selection only.
- **Night Line** (`night-line`): in dark mode it takes both roles, line and line ink. It carries near-black text (night ground on it measures 7.91:1), so primary buttons and route bullets switch to dark numerals and labels at night.

### Neutral
- **Signage Black** (`signage-black`): the band behind the brand and nav, and the guide's closing call. Pure black (`night-band`) at night.
- **On Band** (`on-band`) and **Band Muted** (`band-muted`): band text; the muted grey is for inactive nav links (9.85:1 on the band).
- **Enamel Ground** (`enamel-ground`): page background, also the booth's knock-out behind its label.
- **Raised White** (`raised-white`): stations, cards, tables, the link field, the car body.
- **Ink** (`ink`), **Ink Secondary** (`ink-secondary`), **Muted** (`muted`): headings and strong text; body copy in the guide and tool; captions, sizes, breadcrumbs and the booth. Muted measures about 4.5:1 on light ground (4.69:1 on enamel, 4.99:1 on white), so it stays at 13px and up and never goes lighter.
- **Hairline** and **Hairline Strong**: section dividers, card and table borders; the strong one for secondary-button borders, the void route and unvisited index dots.
- **Signal Wire** (`signal-wire`): the dashed server wire only.
- **Night tokens**: `night-ground`, `night-raised`, `night-ink`, `night-ink-secondary`, `night-muted`, `night-line-tint`, `night-wire` replace their light counterparts under `prefers-color-scheme: dark`. **Night Panel** (`night-panel`) is the deep green ground of the server band at night, with night-ink text (13.55:1) and night-line headings and icons (6.66:1).

### Tertiary
- **Fault Red** (`fault-red`, `night-fault` at night) with **Fault Tint**: failed status dots, the blocked-path marker on the strict-network route, and an armed Stop sharing link. Never decorative.

### Named Rules
**The Two Greens Rule.** In light mode, `line` draws and `line-ink` carries. Text never sits on `line` (3.84:1). Anything holding white type uses `line-ink` (5.82:1).

**The One Voice Rule.** Green means the line: the track, the action that starts a transfer, and arrival. Nothing else on the page is green, and no second accent hue exists.

## Typography

**Display Font:** Overpass (with system-ui, -apple-system, Segoe UI)
**Body Font:** Overpass
**Label/Mono Font:** Overpass Mono (with ui-monospace, SF Mono, Menlo)

**Character:** Overpass is a highway-signage face, so the whole site reads like wayfinding: firm, legible, slightly condensed bold headings with tight tracking. Overpass Mono is the timetable: codes, sizes, limits and rates line up in tabular figures.

### Hierarchy
- **Display** (700, `clamp(34px, 5.6vw, 64px)`, 1.02): one H1 per page, left-aligned, balanced wrap.
- **Headline** (700, `clamp(26px, 3.4vw, 40px)`, 1.08): section headings in the guide and the closing band. Privacy uses a smaller step, `clamp(22px, 2.6vw, 28px)`.
- **Title** (600, 19px, 1.3): stop titles and card headings; 17px inside path cards, the server band and FAQ questions.
- **Lead** (400, `clamp(17px, 1.6vw, 20px)`, 1.5, ink-secondary): the opening paragraph under each heading, 58 to 62ch.
- **Body** (400, 16px, 1.55): running copy at 66ch max in the guide and privacy page.
- **Label** (600, 15px, 1): buttons and nav; route-station labels bold at 15px (17px on the large route).
- **Mono** (500, 16px link field; 13 to 14px for sizes, meta and terms): every figure, the share link, the `/t/` code example, table values.

### Named Rules
**The Timetable Rule.** Every number a person might compare (sizes, counts, limits, timers, speeds, codes) is set in Overpass Mono or with tabular numerals. Prose numbers in sentences stay in Overpass.

**The Sentence Case Rule.** Headings, buttons and labels are sentence case, never uppercase or letter-spaced. Signage hierarchy comes from weight and size alone.

## Layout

A single centred column, 1120px max, with 20px side padding that grows to 32px at 720px (plus safe-area insets). Sections stack at 72px vertical padding, divided by a hairline. Page tops are 40px on phones and 72px from 720px.

- **Tool (`/`):** H1 and lede left-aligned (820px max), then the full-width route with the origin station as the Choose files button, then a 640px panel of cards (link field, QR row, file rows). When someone joins, the transfer rows move above the link.
- **Guide (`/how-it-works`):** breadcrumb, H1 and answer block (760px) with the primary action, then the large route as the hero. From 1000px the article sits beside a 200px sticky stop index (64px gap). Below 1000px the index is hidden.
- **Route sizing:** station diameter 64px and track 8px on phones, 88px and 10px from 720px. The large guide route uses 72/10 then 112/12. The small path-card routes use 40/6.
- **Strip-map stops:** a 32px bullet column and a text column; a 3-column row variant from 860px.
- **Tables** scroll sideways inside a padded scroller; the comparison table restacks under 600px into labelled rows (each cell prefixed with its column name).
- **Breakpoints in use:** 560px (nav collapses to the primary button; booth drops its long clause), 600px (table restack), 720px (padding, route size), 860px (three-up rows, closing band goes two-column), 1000px (sticky index).

## Elevation & Depth

Flat. There are no drop shadows. Depth comes from tone and line: raised-white cards on the enamel ground, hairline borders, black bands, and the drenched green server band. The band's thin white top rule is drawn with an inset shadow (`inset 0 4px 0 band, inset 0 5px 0 rgba(246,245,241,.85)`), which is a rule, not elevation. On the black closing band the primary button gets a 1px light ring so the green plate reads against black.

### Named Rules
**The Enamel Rule.** Surfaces are flat plates. Separate them with a hairline or a tone change, never a shadow.

## Shapes

Circles and straight runs. Stations, bullets, status dots, index dots and file icons are full circles. The track is a straight bar with square ends that tucks under both station rings. The car is a pill (14px radius on 28px height). The signal wire is a dashed U, 1.5px, with 14px lower corners, opening upward to the station centres. Rectangles are gently rounded and step up with size: 4px for inline terms and focus rings, 6px for nav links, 8px for button plates and the QR frame, 12px for cards and tables, 16px for the server band (square and full-bleed on phones).

## Components

### Buttons
Signage plates: solid, flat, firm.
- **Shape:** gently rounded plate (8px), 44px tall, 52px for the large variant.
- **Primary (go):** line-ink plate with on-line label, 600 15px Overpass, 18px side padding (24px and 16px type when large). One per view where the person acts: Send a file, Choose files.
- **Hover / Focus:** hover darkens the plate by mixing 12% ink into line-ink over 150ms; active scales to 0.98; focus is a 2px line-ink outline at 3px offset.
- **Secondary:** raised-white plate with a hairline-strong border and ink label; hover darkens the border to ink-secondary. Disabled sits at 45% opacity.
- **Quiet:** an underlined muted text button for Stop sharing and similar; it turns fault red when armed.

### Signage Band and Navigation
- Black band, 60px tall, white rule along the top. The band carries the wordmark alone: 700 18px "Peer 2 Peer", whose 2 is set in night-line green. The P2P mark is not used in the band.
- **The mark:** the letters P2P standing on one track. The two P's are the peers (on-band in the band, white in the icon); the 2 and the track it runs into are one green stroke, so the "2" literally is the line between them. Round caps and joins, 6-unit strokes on a 96x48 grid. It appears only as the favicon and app icon, white on a line-ink square, with the 2 and track in a pale line tint (#a8ecc4).
- Nav links sit right: band-muted at rest, on-band on hover and for the current page, 44px hit targets. The last item is a primary go button. Under 560px only the button remains.

### Route Bullets
- 32px line-ink circle with a white 700 15px tabular numeral (dark numeral at night). Used for ordered steps. In the guide's strip map a 6px line-green connector runs from one bullet down to the next.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** raised white on enamel ground.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px hairline.
- **Internal Padding:** 24px for path cards; 8px to 20px for tool rows and the QR row. Tables share the same skin, with 14px by 20px cells and the header row on enamel ground.

### Inputs / Fields
- **Link field:** a card holding the share link in 500 16px Overpass Mono, with the host in muted and the code in bold ink, select-all on click, followed by Copy and Share plates.
- **Progress:** a 4px rounded bar in hairline with a line-ink fill per file row, alongside a mono rate and size.

### Status
- 10px dots before a plain status sentence: line for connected, fault red for failed, muted with a slow opacity breathe while waiting.

### FAQ Divider List
- Questions as 600 17px summaries, 60px minimum height between hairlines, with a muted chevron that turns over 200ms. Hover turns the question line-ink. No cards, no shading.

### The Server Band
- The guide's "what our server sees" section. In light mode it is drenched in line ink with white text, 16px radius, 56px by 48px padding, two columns of Sees and Never sees with 20px line icons. At night it becomes the deep green night panel with a thin line-tinted border, night-ink text and night-line headings and icons. The privacy page's "never" panel uses the same light treatment.

### Closing Band
- The guide ends on a black signage band: headline in on-band, one sentence in band-muted, and a large go button with a light ring.

### Ad Slot
- Guide pages only. A slot sits between sections, ruled top and bottom with a 12px muted "Advertisement" label and a 250px minimum frame. It stays `hidden` and out of the layout until a publisher ID is set in `<meta name="ads-client">`.

### Footer Credit
- A hairline-topped muted footer with a short line and links. The credit "Made by Naman Singh Bisht" carries the 28px round avatar. This is the only place the avatar appears.

### The Route (signature)
The diagram is the system's signature component.
- **Parts:** two station circles (raised white, line-green ring the width of the track, ink-secondary icon), a line-green track between them, bold labels above each station with a muted sub-line, and the booth below: muted text in a knock-out on the ground, with "Our server" in ink-secondary semibold, hung from the dashed wire.
- **Origin as action:** on the tool the origin station is the Choose files button, filled line ink with a white icon. It scales to 1.04 on hover and 0.97 when pressed.
- **States:** *run*: the car appears and a line-ink fill grows along the track to the progress value. *arrived*: the car hides and the destination fills line ink with a check. *void* (link ended, 404, blocked path): the track becomes a hairline-strong dashed rule and station rings grey out; a red-ringed cross marks a blocked gap. *fade*: contents fade out over 600ms before the next state.
- **The car:** a 44 by 28px pill (60 by 38px on the large route) with a 2px line-ink outline around a document icon. Its position is driven by the real transfer fraction, eased linearly over 350ms per update.
- **Authored run:** on the guide hero the car runs once from 0 to 1 over 2.4s with the system ease after a 0.5s delay, then the destination shows arrival. With reduced motion the page sets the arrived state on load.

## Do's and Don'ts

### Do:
- **Do** draw the server off the line: a booth below the track, wired by a grey dashed line to both station centres, never touching the track.
- **Do** put white text only on line ink in light mode; use `line` for strokes, rings, dots and the track.
- **Do** set every comparable figure in Overpass Mono or tabular numerals.
- **Do** use route bullets with numerals for any ordered sequence, and the strip-map connector when steps stack.
- **Do** move left to right: sender on the left, receiver on the right, the car travelling toward them.
- **Do** animate only colour, opacity, transform and the progress value, with `cubic-bezier(.16,1,.3,1)`; under reduced motion, show the end state.
- **Do** keep muted text at 13px or larger; at about 4.5:1 on light ground it has no contrast to spare.
- **Do** keep ads on guide pages only, hidden until a publisher ID exists.
- **Do** keep the maker's avatar in the footer credit only.

### Don't:
- **Don't** put text on `line` green in light mode (3.84:1 with white).
- **Don't** let the wire, the booth or any server element touch or cross the track.
- **Don't** add a second accent hue, gradients, glows or drop shadows.
- **Don't** use uppercase, letter-spaced labels or small kicker lines above headings.
- **Don't** place ads on the send screen, receive links, privacy or 404 page.
- **Don't** place the avatar near files, stations or the receive flow; a receiver must never think the maker sent the file.
- **Don't** use cloud, upload or drop-zone imagery; the file goes across the line, never up.
