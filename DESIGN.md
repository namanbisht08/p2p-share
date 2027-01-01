---
name: Peer 2 Peer
description: File tiles in orbit, then one straight line from your tab to theirs. Dark by default.
colors:
  ground: "#0e1311"
  raised: "#151c19"
  sunk: "#080b0a"
  ink: "#f3f5ef"
  ink-secondary: "#a9b3ac"
  muted: "#87938c"
  rule: "#28322d"
  line: "#5fd38d"
  on-line: "#07140d"
  fault: "#ff7a6e"
  light-ground: "#f7f3e8"
  light-raised: "#fffdf6"
  light-ink: "#1d2f27"
  light-line: "#23774a"
typography:
  display: { fontFamily: "Mona Sans", fontSize: "clamp(40px, 5.6vw, 76px)", fontWeight: 680, lineHeight: 1.04, letterSpacing: "-0.025em" }
  body: { fontFamily: "Mona Sans", fontSize: "16px", fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: "Overpass Mono", fontSize: "12px", fontWeight: 500, letterSpacing: "0.09em" }
---

# Design System: Peer 2 Peer

Approved by the owner on 2026-12-30. Mood taken from getartcraft.com; every drawing, word and line of code is our own. Tokens and components live in `public/site.css`, motion in `public/home-art.js`.

## Colors
- Dark is the default on every page. `html[data-theme=light]` is the light theme, switched on the home page and never saved (the privacy page promises nothing is kept in the browser).
- One accent, the green `--line`: the primary button, the track, a finished transfer, one phrase per heading.
- File kinds have their own colours (photo blue, video red, document yellow, zip purple and so on). Use them only on file tiles and the card about that kind.

## Typography
- Mona Sans, widened (`font-stretch` 110 to 125%) for headings. Overpass Mono for labels, buttons, codes and sizes. Both self-hosted.

## Layout
- Hairlines between plain cells. Home sections sit in a framed column with a sticky numbered tag.
- From 1160px the column leaves room on the right for the edge names.

## Components
- **Buttons:** square, mono, uppercase. One green button per view. A pressed button answers in its own place, with `public/shared/press.js`: `busy` (what it is doing, only if it takes longer than 0.15s, and a second press does nothing), `done` (a tick for 1.6s), `undo` (6 seconds to take it back, with the count) and `sure` (4 seconds to press again, for what cannot be undone and touches other people). No browser confirm boxes.
- **Whiteboard on a phone:** all 14 tools stay in sight, in two rows of seven under the board. The strip is one row that never scrolls: colour (opens the others), size, one option, and the Board menu (up to 1040px wide). Other people show as an arrow, their name and the icon of their tool (`public/board/pointers.js`); out of sight, the name waits at the edge; after 15s without moving it fades to half.
- **Tools & games menu:** every page of the site in five groups, across the page under the bar; on a phone each group is two columns without the small lines. The list lives in `scripts/menu.mjs`; run `npm run menu` after a change.
- **Footer on tool and game pages:** three related links, then the guides, privacy and who made it. It comes from the same script. On games it sits at the end of the start screen, so it is never there during a game. Board, Code share and Compare text fill the screen and have none.
- **File and developer tools:** one page each, all on `public/shared/tools.css`: a heading and one sentence, the tool on hairline cells, then "Good to know". Taking files in, choices and zips are in `public/shared/files.js`; each tool's logic is its own module with unit tests in `test/utilities.test.mjs`. Nothing is sent anywhere. The PDF libraries (`public/pdf/vendor/`) load only once someone opens a file.
- **The route:** two browser windows and one track on every page. The server is a dashed booth below the line and never touches it. The send and receive screens draw it as the courier (below); the guide pages keep the plain diagram.
- **The courier:** the owner's cartoon carries the file from one tab to the other (`public/courier.js`, poses and clips in `public/courier/`). Where he stands is the real share of bytes moved, and their tab fills by the same amount. His pace follows the measured speed: under 64 KB/s he slows and the number turns amber, and when nothing moves for a few seconds he stops. While nobody has opened the link he holds a board with the real QR code on it (on phones, once "Show QR code" is pressed); when someone connects it moves into the "Send this link to someone else" fold. When the file lands, on both sides, he gives a thumbs up, grows over the screen, winks and settles back; it takes three seconds, never blocks a click, and is skipped with reduced motion. On the home page he moonwalks in the hero's bottom left corner with a comic bubble linking to his reels and blog; the bubble stays still, only its tail follows him. At 1100px and below he stands beside the bubble as one comic panel under the tool; on phones he is not on the home page. "Pause motion" stops him, and he never dances while someone waits, sends or receives. On every screen size he moonwalks again between the two tabs, with the same bubble, once a file has arrived and the thumbs up has settled; it stops as soon as another transfer starts. He looks sad when it breaks. He also stands on a piece of the line at the end of the home page, on How it works and on the 404 page.
- **Sounds:** one clip per moment (join, many, big, slow, wait, sent, got, fail), at most one at a time. The Sound button in the bar mutes them; the choice is not saved. To change a clip, replace its file and raise `V` in `courier.js`. `sent` is a soft two-note chime made for this project, kept quieter than the rest because the first clip was too loud. The others are memes the owner chose and other people own; licence-free versions are in `.impeccable/samples/lively/sounds/`.
- **File tile:** rounded square, one colour, one drawing on an 88 grid.

## Motion
- **Orbit:** tiles circle the headline. When files are chosen they fall into "This tab".
- **Letters:** on scroll the headline flies to the top right one letter at a time, last letter first. Each section name then leaves the list at the bottom right, climbs the edge and settles at the top the same way.
- **Words:** section headings and leads light up word by word, tied to scroll, on every screen size.
- **Crossing:** in section 01 the scroll carries a file from one tab to the other.
- **Open and close:** anything that unfolds (text box, QR code, people list, questions) grows and shrinks over about 0.4s and can turn round halfway. Use `fold()` in `index.html`; `<details>` gets it from `site.css`. A press shows at once and lets go over 0.2s. Colour changes on buttons take 0.3s, and the theme cross-fades.
- **Pause:** "Pause motion" on the home page stops the orbit and the card loops. The cards rest after a few plays.
- Tiles fade to a hint when they pass behind the headline block.
- With reduced motion, all of this is still and everything is visible.

## Do's and Don'ts
- Do show progress only when it is real. The one staged transfer is the section 01 picture.
- Do keep the send and receive screens free of marketing: those blocks carry `.mk`.
- Don't save anything in the browser, load anything from another host, or put the file's path through the server in any drawing.
- Don't use glows on anything but file tiles.
