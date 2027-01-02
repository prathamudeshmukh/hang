# Hang — Design Language

**Status:** approved 2026-11-08
**Reference:** [`design/design-language.html`](./design/design-language.html), the approved
sheet with live motion demos. Earlier explorations are in [`design/explorations/`](./design/explorations/).

---

## 1. Foundations

### The frame

Other people made the content and you chose it. **Hang is the frame.** Every decision below
comes from that.

### Four principles

| Principle | Means | Test |
|---|---|---|
| **The app is the frame** | The content supplies the color; the chrome stays neutral | Cover every image: the screen should feel nearly colorless |
| **Quiet by default** | Wall, ink, space. One accent, used rarely | Vermilion covers ≤ ~2% of Home's pixels |
| **Small rewards for exploring** | Rare, earned moments of delight | Nothing loops; nothing fires more than once per visit |
| **Square to look at, round to touch** | Content has square corners, controls are round | You can tell what's tappable by shape alone |

### Feeling

**Curious on a calm base.** A good bookshop: quiet, but something keeps pulling you
further in. Not a clinical museum, not a cosy desk, not a loud scrapbook.

### How the directions were chosen

Rejected directions, so they aren't tried again by accident:
- Desk (tactile, polaroid stacks)
- Zine (bold color blocks)
- Night Sky (dark, serendipity-led)
- Canvas (infinite map)
- Soft Glass (frosted, Stories-style)
- Issue (weekly magazine)

**Chosen:** Gallery, with the "Today, then collections" Home.

---

## 2. Platform posture

Hang has its own visual identity but follows **Android behaviors**:

- Predictive back gesture (native stack via `expo-router`)
- Edge-to-edge, with transparent system bars; content draws behind them with proper insets
- Touch ripples on pressable elements (subtle, ink at 8% opacity)
- Android sheet behaviour (drag handle, swipe to dismiss)
- Respects the system font scale and the **reduce motion** setting
- **No** Material You dynamic color, **no** bottom tab bar, **no** floating action button

Navigation is a hub: Home → (Collection | Search | Inbox) → Feed → Reader. Everything is
reachable within two levels.

---

## 3. Color

### Surfaces: the Sage room

The pale grey-green that print rooms paint their walls, with green-black ink. Green sits opposite vermilion, so the
accent carries further at the same small size. Chosen 2026-11-18 (#79) from four mocked directions
(`.lavish/color-directions.html`): *Tuned* (today's warm paper with the failures fixed), *Limewash* (chalky, warmer)
and *Ultramarine* (cool white, blue accent, dropping vermilion) were turned down.

| Token | Light | Dark | Use |
|---|---|---|---|
| `wall` | `#EDF0EA` | `#161C18` | Default background: Home, collections, search, sheets |
| `wallDeep` | `#E2E7DE` | `#111612` | The feature wall: Today on Home (greeting, Up next, Recently saved) |
| `raised` | `#F9FAF6` | `#202823` | Chips, inputs, the share sheet's selected state |
| `rule` | `#D6DCD2` | `#323C35` | Hairlines, dividers, unselected chip borders |
| `ink` | `#151D18` | `#E6ECE6` | Primary text, primary buttons |
| `ink-2` | `#46524A` | `#AAB6AD` | Secondary text |
| `ink-3` | `#5A665E` | `#8F9C92` | Catalogue notes, placeholders (≥ 4.5:1 on wall, raised and wallDeep) |
| `screen` | `#080A09` | `#080A09` | Screening room: swipe feed and video, **always dark** |
| `screen-ink` | `#EEF2EC` | `#EEF2EC` | Text in the screening room |
| `screen-rule` | screen-ink at 30% | same | Outlined pills and hairlines in the screening room |

Light or dark follows the system setting. Never pure black on the wall. The dark wall stays a clear step above
`screen` (≥ 1.12:1), so going into the feed still reads as entering another room in dark mode.

### The feature wall

Galleries paint the wall behind the main piece a shade deeper. On Home, Today (greeting, Recently saved,
Up next) sits on `wallDeep`, bleeding to the screen edges and up behind the status bar; the collections hang on
the plain wall below. It is a tone, never an accent, and appears nowhere else.

### Accent: vermilion

`accent = #C23B20` (dark mode: `#F0714F`). It's Hang's signature and is used only for:
- Save button in the share sheet
- Unsorted-Inbox dot on "Recently saved"
- Search caret and match underline
- The finish stroke on a read item
- Destructive confirmation (delete)

Nothing else. If something new "needs" an accent, use `ink` instead.

Text on the accent (the Save and Take down labels) is `onAccent`: white in light mode, the dark wall's green-black
in dark mode, ≥ 4.5:1 in both. (The old screen-ink label measured 3.9:1 and 3.2:1.)

### A collection's colour comes from its pictures

Each collection takes a rich colour from its own pictures (decided 2026-11-19, #85; reverses #34's "collections stay
ink"). The icon's tiles stand in for what you save; a room coloured by what you saved ties the app to its icon.
It avoids #34's problem because the colour is always a filled area with ink chosen for it, never a coloured line or
text that has to clear 3:1 on both walls.

**How it's chosen** (on the device, after every sync; `src/rooms/`): the collection's newest 12 live items with a
palette vote with `palette.vibrant ?? palette.dominant`. Greyish colours (saturation < 0.15, lightness < 0.08 or
> 0.92) are dropped; the rest group into 12 hue families of 30°. Weight = recency (newest 1.0, −0.05 per step) ×
kind (link previews 0.5, often logos; everything else 1.0). The heaviest family wins and its colours are averaged.
The current family stays until another outweighs it by 25%.
All grey → a grey room (the wall's grey-green). No pictures → **no colour** (#96, 2026-11-21): a room of words is
paper and ink, and an emptied room forgets its colour.

**What colour is for:** saying what's in a room, nothing else (#96). It isn't there to tell rooms apart: two rooms of
red pictures are both oxblood, and that's fine. A colour is never made up, so nothing makes rooms distinct.

**Made rich:** lightness 0.30–0.50 on the light wall; 0.22–0.38 with a little less saturation on the dark wall, so
it doesn't glow. **Reds** (hue 345°–25°) go deep to oxblood (saturation ≤ 0.5, lightness 0.22–0.32; dark 0.18–0.28) so a
red room never passes for vermilion. A room's three print colours are **shades of its one hue**: the colour, a
lighter and a darker one (0.08 apart, closer in a narrow range), so neighbours differ but a print's hue always says
which room it hangs in (decided 2026-11-20). Every fill is a gentle
gradient whose two ends both clear 4.5:1 with its ink: ink `#151D18` or screen ink `#EEF2EC`, whichever reads
better; a colour that can't is pushed away from its ink until it does. Inside a fill every ink is that one ink.

| Where | How |
|---|---|
| Home · room tiles | The whole tile is the room's fill, written on in its ink, with three small thumbnails along its foot (§8 "Rooms on Home"); no colour → plain `raised`, and with no pictures either, the newest title in place of the thumbnails |
| Collection header | The title painted in the colour from the top of the screen (behind the status bar) to just under the underline; the underline draws in its ink; the status bar icons follow it until it scrolls away. Kind filters, Shuffle and notes stay on the wall |
| Prints without a picture | Articles without an image, videos without a poster, wall-label links, failed reads: on one of the room's three shades, picked by the item's id, the same in the collection, Recently saved and Up next |
| Fetching | A print still being read, and a picture still downloading, wait on their colour with *fetching…* instead of a dashed outline; the picture cross-fades over it. One that never comes or fails to load leaves the colour |
| Hero | A text print's frame flies from its colour to the screening room's, and back |

**Never tinted:** a print's picture; posts (ruled, unboxed); a room without colour (unpainted header, `raised` prints); unsorted items (plain paper and the dashed outline:
colour means "hung in a room"); chips, Shuffle, kind filters, the share sheet and Move; vermilion's five uses; the
screening room. Moving an item gives it the new room's colour.

Turned down along the way: a colour per item (a mosaic), the mark beside the greeting, a painted feature wall,
assigned icon colours per collection (and again in #96 as a fallback for rooms of words), making rooms' colours
unique, a paint-chip cover, a colour per site, a colour from the name. A colour you choose stays a deferred idea (SPEC §3).

### Reader themes

| Theme | Background | Text |
|---|---|---|
| Light | `#EDF0EA` | `#151D18` |
| Dark | `#161C18` | `#E6ECE6` |

The Sage room's wall and ink, following the system mode (#152, decided 2027-01-01). A remembered override comes with the
type settings, with a pure black and possibly a warm paper, mocked then. Turned down: #152's warm ivory and warm
charcoal, the sign-in paper, switching by time of day.

---

## 4. Typography

**Two families, three voices.**

| Voice | Face | Rule |
|---|---|---|
| **Names** | Newsreader, upright | Anything with a name: collections, item titles, reader text |
| **Notes** | Newsreader, *italic* | Anything *about* a thing: durations, sources, dates, counts, empty states, prompts |
| **Actions** | Hanken Grotesk | Anything you *do*: buttons, filters, small card titles, inputs |

Newsreader's optical-size axis is set automatically from the point size.

### Scale

| Token | Face | Size / line | Weight | Use |
|---|---|---|---|---|
| `display-l` | Newsreader | 56 / 1.0, −3% | 350 | Page titles: "Good evening", a collection's, the Inbox's. One line; a long one wraps (#115) |
| `display` | Newsreader | 40 / 1.0, −3% | 350 | *Hang* on sign-in, a label page's title in the feed |
| `title-l` | Newsreader | 30 / 1.05, −2% | 350 | Swipe feed title |
| `title` | Newsreader | 26 / 1.1, −2% | 400 | Reader headline |
| `title-m` | Newsreader | 22 / 1.15 | 400 | The first Up next pick's title, under its wide print |
| `title-s` | Newsreader | 18 / 1.15 | 400 | Section names, Up next's rows, room labels and a room of words' title on Home |
| `body-read` | Newsreader | 17 / 1.6 | 400 | Reader body (user can adjust 15–21) |
| `note` | Newsreader *italic* | 13 / 1.35 | 400 | Catalogue notes |
| `byline` | Newsreader | 14 / 1.3 | 400 | A post card's author, above its words |
| `label` | Newsreader *italic* | 14 / 1.35 | 400 | An imageless link's description on its wall label, in `ink-2` |
| `action` | Hanken Grotesk | 15 / 1.2 | 600 | Buttons |
| `action-s` | Hanken Grotesk | 13 / 1.2 | 600 | Chips, filters |
| `card` | Hanken Grotesk | 13 / 1.25 | 500 | Card titles in the masonry grid |
| `post-fit` | Newsreader *italic* | 56 · 48 · 40 · 36 · 30 · 26 · 22 · 19, leading 1.02–1.42 | 350 (56–36) / 400 | A post page's words: the largest step that fits (§8) |

Minimum rendered size is 12sp for anything functional. Everything scales with the system font size.

### Catalogue notes: format

`11 min · Aeon` · `14 min · YouTube` · `post · 3 Nov` · `saved in March` · `read · 8 Nov`

- Lowercase except proper nouns; parts separated by ` · `
- Durations: `N min` (round up); videos over an hour: `1 h 20`
- Relative dates in words ("in March", "yesterday"), never "3d ago"

---

## 5. Shape

| Element | Radius |
|---|---|
| Content (images, video frames, post cards, thumbnails, reader hero) | **2px** (`print`) |
| Buttons, chips, filters, search field | **full pill** |
| Bottom sheets | **24px** top corners (`sheet`) |
| Phone-level containers (screening room, reader) | 0 (full bleed) |

Elevation is nearly flat: no shadows on the wall. Sheets cast one (`0 -8 24 / 25%`), and so do Home's room tiles
(#117): a room is an object you walk into, a print is not. Prints, the strip and Up next stay flat.

- **Room tile shadow**, two layers: dark `0 3 9 / 30%` + `0 15 33 / 22%` (black); light `0 1.5 4.5 / 12%` +
  `0 12 27 / 12%` (ink `#151D18`).
- **Paper grain:** a fine greyscale noise (`assets/images/grain@3x.png`, rendered by `npm run grain`) over the fill,
  clipped to the tile, under the words and thumbnails. Soft-light at 52.5% on a room's colour; on plain paper
  multiply at 5.25% in light, screen at 3.15% in dark (about half the mock's strength, lowered twice on the phone).
Post cards are drawn with **top and bottom rules**, not boxes.

---

## 6. Iconography and labels

- Controls are **words** in Hanken Grotesk ("Read", "Later", "Move", "Shuffle", "Save"), like
  gallery signage.
- Icons appear only for **back, search, more (⋯), play**. The set is **Phosphor Light**, 1.25px
  stroke, 22dp, colored `ink`.
- Never an icon and label together for the same action.
- **App icon:** the mosaic (#74, chosen on the phone 2026-11-18): a masonry of colour tiles on wall-coloured
  gutters. What you keep supplies the colour, as in the app. The themed icon uses four monochrome tiles. The splash fills those tiles with the mountain,
  waves, birds and flower from the gallery, inside the 66dp safe zone. Rejected: nail, frame, wire and letter marks; inked texture; a clothes peg.
  Explorations: `design/explorations/06`–`09`.

---

## 7. Motion

Durations: `quick 180ms` · `base 340ms` · `slow 600ms`. Easing: `cubic-bezier(.2,.7,.1,1)`
(calm ease-out). **No bounce or overshoot anywhere.**

### Continuity (the backbone)

The same print travels with you:

| From → To | Motion |
|---|---|
| Grid card → swipe feed | The tapped image grows from its grid position to full-bleed; the wall cross-fades to `screen` (340ms) |
| Feed → reader | The page unfolds at the top: the image settles to its own proportions, the pills go, and the text runs on below the lines already read. A half-read article fades straight to its place instead (§8, #152) |
| Reader → feed | From the top of the article, the opening reversed. From anywhere else, and always under Reduce motion, a fade to the feed page as it was left |
| Feed → wall | Exact reverse, back to the item's *current* grid position |
| Home strip / Up next → feed | Same rule as grid cards |

The flyer moves on its own curve, `cubic-bezier(.3,0,.1,1)` over 340ms in both directions (`MOTION.flight`): the
calm ease-out made a long trip jump and then drift, so the print now lifts off before it travels. The ground under
it keeps the calm curve over the same 340ms: the wall cross-fading to `screen` going out, and the feed fading off
the wall coming back. Coming back, the feed's text leaves with the print (180ms) instead of blinking out. Chosen on
the owner's phone, 2026-11-13 (#33).

Implementation: a **hand-built hero** (Spike 0b ruled out Reanimated's native shared transitions on
Android). The flyer only launches once its image is drawn, and is only removed once the destination
image is drawn, so there's never a flash.

### Four rewards

| Moment | Motion | Frequency |
|---|---|---|
| **From the back develops** | Blur 8→0, saturation 0→1, brightness 1.3→1 over 1600ms | Up next's *from the back* card (Rediscover's pick): only the day's first pick, on the sight that picks it; a refill just slides up (#132) |
| **Fetching fills in** | Two beats. Text lands: the card comes in from the fetching card's 50% ink (340ms); while an image is on its way its box stays dashed. Image lands: it cross-fades over the dashed box (700ms) | Once each, only while the card is on screen (grid and Recently saved) |
| **Entering a room** | A 2px ink underline draws left to right under the collection title (600ms), once the push has settled. Not in the Inbox | Each entry into a collection |
| **Finishing a read** | One vermilion stroke strikes through "unread", then *read · 8 Nov* fades in | Once, on a tap on **Mark as read** at the end of an article (#152); reaching the end doesn't mark it |

### Home: what changed (#114)

Home moves only when something changed, and each moment plays once. Chosen 2026-11-29 from
`.lavish/home-motion.html`.

| Moment | Motion | When |
|---|---|---|
| **The splash lands** | The four illustrated tiles move together for 560ms. The pictures fade into solid colours as the mark shrinks to 20dp beside the date. Date and greeting wait 310ms. Saved items arrive independently. | Once on cold launch into Home, including an empty library. Reduced motion puts the mark in place immediately. |
| **The lights come up** | Date fades (340ms) · greeting rises 8dp (600ms, +60ms) · section names · strip prints drop 6dp, 45ms apart · Up next's cards, the *from the back* one's develop starting with it · rooms rise 6dp, 60ms apart. Settled by ~1.1s | The first time Home is shown for an account in each app process, as the splash lifts (or right after sign-in). Never on a font-size remount, a resume, a refresh or coming back from the feed |
| **A new piece is hung** | The other strip prints slide along from where they hung (340ms); new prints drop 10dp in, front first, 45ms apart, then fill in as usual | Any print new to the strip since Home was last on screen (shared here or synced in). A print shared from another app waits at its start until you come back |
| **A room rehangs** | Each thumbnail slides to its new slot (600ms); a new one drops 14dp in from 92% (480ms, +120ms), wherever it ranks; one that leaves slides 12dp out and fades (340ms). The fill cross-fades when the room's colour changes (600ms); words ↔ pictures cross-fade (340ms). A room that moved up on the wall slides there first (340ms) | The room's thumbnails or colour changed: a new picture, a card ranked in after the photos, one that left, one that finished downloading. Plays the first time at least half the tile is on screen after it. Reduce motion: the tile changes in place |
| **Words change in place** | The changed word steps up and out (180ms), the new one rises in (340ms); only the words from the first that differs move | The Inbox count, room counts, the Collections count, the greeting turning over. The Inbox pill and its dot fade in (340ms) and out (180ms) |

**Prints press in:** anything square that opens something (strip prints, Up next's cards, room tiles, the grid cards
everywhere) sinks to 0.97 over 120ms under the finger and comes back over 180ms, on top of the ripple. Round
controls, ＋ New room and feed pages keep the ripple only.

Turned down: a custom pull to refresh that hangs the mark's tiles (big for what it gives; a still mark can't say
"still working" without looping).

### Pages recede as they scroll (#115)

Kept 2026-12-02 after a try on the phone. Both follow the finger only; nothing plays by itself.

| What | Motion |
|---|---|
| **A page's title falls back** | Home's greeting, a collection's title and the Inbox's move at 0.25 of the scroll, so they nearly hold still while the page slides over them, fading and shrinking to 94% toward their margin. The fade lasts until what follows the title (20dp below) has covered it, so a wrapped title takes longer. A collection's band clips its title as it sinks. Home's date line scrolls with the page and fades over the first 70dp |

Tried first: the greeting at 40pt and 0.65 of the scroll, fading over 180dp. Too little room to fall back, and on a
collection it still read as scrolling up. Turned down: a two-line 76pt greeting, a "what's new" headline or a
picture mosaic in the greeting's place, drift on the feed's cards (the hero would land off). Room pictures drifted
in their cells too, until the tiles became colour fields (#117): at 50dp drift reads as jitter.

### Reduce motion

When the system setting is on: every transition becomes a 120ms crossfade, and the rewards
show their end state instantly. Pages scroll flat: titles and pictures stay put (#115). Nothing is lost except the
movement itself.

### Haptics

Light tick on Save, on moving an item, and on the finish moment. Nowhere else.

---

## 8. Components

### Cards (masonry grid)

| Kind | Anatomy |
|---|---|
| `article` | Lead image at its real aspect ratio (no image → title set in Newsreader on `raised`, or its room's colour, §3) · card title · *note: `9 min · site`* |
| `video` | Thumbnail at its aspect ratio with a centred play triangle · title · *`14 min · YouTube`*. Cards that open another app show *`opens in TikTok`* |
| `post` | Between two hairline rules: the author's name in upright Newsreader (14), then the text in Newsreader italic; media below, if any · *`post · 3 Nov`* (when it was posted). No name → `@handle` in its place; no date → *`post · x.com`* (the site: the handle is already in the byline, #59) |
| `image` | Image at its aspect ratio · title, if any · *`image · pinterest.com`* / *`image · screenshot`* |
| `link` | Open Graph image · title · *`site`*. **No image: a wall label** on `raised`: the title in Newsreader (`title-s`, 4 lines), then the site's description in `label` (italic, `ink-2`, 4 lines); below it only *`site`*, so the site appears once. No description → the title alone |
| pending | Dashed `ink-3` outline at a 4:5 ratio (in a collection: its room's colour, §3) · *`fetching…`* · the raw URL below at 50% opacity |
| failed | Same as `link` from whatever was found; *`couldn't read this · retry`* |

Grid: 2 columns, 10dp gutter, 14dp vertical rhythm, 16dp screen margins.

Reviewed kind by kind on 2026-11-16 (`.lavish/print-kinds.html`). Posts gained their author and links their wall label.
Mocked and turned down: serif titles and a "first page" for articles; a film-black mat or a corner stamp instead of
the play disc on videos; a hanging quote mark for posts (breaks the ruled post); a bare print or source-only note for
images; the host as a nameplate for links (every link from one site still looks the same).

### The way into the Inbox (#97)

While something is unsorted, *Recently saved* carries the vermilion dot and, at the row's right, an outline `s` pill
*Inbox · twelve* (words up to twelve, digits after). Only the pill opens the Inbox; the name is a plain heading.
Nothing unsorted, no pill. At large font sizes the row wraps and the pill drops under the name. Rejected: a *see all*
print at the end of the strip (found only by scrolling, and square means content).

### Shades at the system bars (#99)

Home, the Inbox and collections scroll pictures under the status bar and the navigation bar, so each bar gets a
wall-coloured shade: 85% of the wall across the bar itself, then a fade to clear over the 24dp beyond it. The bottom
one is always there; under the gesture handle it is only a faint wash. The top one arrives (quick fade) only once
something scrolls under the status bar, never over a screen's title or a collection's painted band, so nothing changes
at rest. Each takes the colour of the wall it sits on (`wallDeep` over Home's feature wall). Rejected: Android's own
contrast band (a flat grey, not the wall), shading only for 3-button navigation (Expo can't tell the mode; a height
cutoff is a guess, a native check is too much), and a shade that follows the scroll frame by frame.

### Up next on Home (#122)

The top of Today, under the greeting, before *Recently saved*. Hang's answer to "what first?" (SPEC §5). The section
name is a plain *Up next* in `title-s`: no "For you", no badge, no count.

- **The pick and two:** the first card (Carry on → Still warm → Fits now → From the back) is a full-width 16:9 print, its title under it in Newsreader 22 (two lines). The other two are
  rows: a 72dp square print, the title in `title-s` (two lines) and the note line. Fewer picks, fewer cards: one is
  only the wide print; none, no section at all (no placeholder).
- **The reason is the note,** in `ink-2` so it reads before anything else: *still warm · saved Sunday*,
  *fits tonight · 33 min*, *from the back · saved in November*, *carry on · 12 min left* when known.
- **Not now · Let go** are words on every card's note line, at its right (`action-s`, `ink-3`, 48dp targets). Seeing
  them says you're allowed to say no. The same two words are in the feed's overflow. *Let go* never asks to confirm: a
  line *Let go. · Undo* (note voice, 5s) takes it back. Archiving isn't destructive, so no vermilion.
- **After a no:** the card fades (180ms) and the next candidate slides up into its place (340ms, calm curve). With
  nothing next, the section closes the same way. Reduce motion: they swap in place.
- **Taps:** a print opens the feed on that pick through the hero; the feed holds Up next's cards in this order.
- **After an open:** the card stays while the feed is open, so the hero lands back on it; then it fades and the
  section closes up, the same motion as after a no, and nothing takes its place (#132). Opened elsewhere, it's simply
  gone the next time Home shows.
- **In the feed (#133):** a ⋯ at the top right on every page kind: a 44dp target around a 34dp `veil` disc with three
  dots in screen ink, hidden with the chrome on image pages. The counter moves to the top left, same pill. The ⋯ opens
  a sheet in Move's frame (raised paper, handle, scrim, fade): the item's title on one line and its note, then the
  words in the action voice, each with a note saying what happens: *Rename* (*how it shows on your wall*, #101), then
  *Not now* (*back in two weeks*, only when the feed came from Up next), *Let go* (*off the wall, kept under let go*),
  or *Bring back* on a let-go item. Nothing else goes in it; Move stays a pill.
- **Rename (#101):** *Rename* swaps the ⋯ sheet for one in the same frame: the name in an ink-bordered field, selected,
  and under it *was: …* (the original) whenever the field differs from it. Enter saves, the scrim or back keeps the
  name. A cleared or unchanged field goes back to the original. The sheet closes and the page's title changes in place;
  no Undo, no advance. Added 2026-12-18: rename is rare and about the item, so it joins the no's rather than taking a
  pill beside Move.
- **Let go / Bring back in the feed:** the page stays and says so on its note line (*let go · today*, *back in
  Recipes*, *not now · back in two weeks*), then the feed moves on after the filing pause (a drag cancels it; TalkBack
  stays; the last page just stays). Only Let go shows *Let go. · Undo* (5s) on a raised slip over the foot of the page,
  like a snackbar, so it reads over the pills. Bring back returns it to its
  room, or the Inbox when it had none or the room is gone. A no said to an Up next pick in the feed holds its card
  until the hero lands, then it fades and the slot refills.
- **The way back:** while anything is let go, a note-voice line *let go · four* (*let go* is the 44dp tap) sits on its
  own row under the rooms' line. Home always draws its rooms, so the line is there under the how-to too when
  everything is let go. It opens a place screen without a band or underline: *Let go*, the count, prints newest let go first, each noting where it goes back to (*from AI*, *from the
  Inbox*); with nothing left, *Nothing let go.* Search finds let-go items too (#141), but only this line lists them all.
- **Flat,** like every print (§5).

Chosen 2026-12-03 (`.lavish/up-next-cards.html`, real wall) over three equal rows (choosing comes back) and three
portrait prints across (titles shrink to card size, reasons wrap); and over a ⋯ sheet (two taps per no, hidden) or
swiping cards away (undiscoverable, and Home already scrolls). The feed's ⋯, the let-go line and screen were drawn
2026-12-10 (`.lavish/let-go-feed.html`), over a ⋯ at the top left (where Back lives), Share/Copy in the sheet, pages
that drop out of the feed, and a Bring back word on each let-go print.

### Evening note (#124)

One notification a night (SPEC §5), naming one of Up next's items, never a count. It reads like the card arriving:
**the item's title** (a post's author, else the site, when it has none) over **Up next's reason for that night**
(*fits tonight · 25 min*, *still warm · saved Sunday*). No "Hang says", no question, no sound. It names one of the
cards Home shows that day, and Home hangs the item a later night names in its slot, so the two always agree. Hang's
icon for now; the item's thumbnail is #138 (expo-notifications can't put a picture on a local Android note).

- **The ask:** once, the first time Up next has a card, a line under the cards in the note voice, like *Let go. ·
  Undo*: *One of these each evening? · Yes · No* (`ink-2`, then two `action-s` words). Only *Yes* brings up Android's
  prompt, so a no never spends one of its two. Either answer and the line is gone for good.
- **The switch:** a second line at Home's foot, under *signed in as …*: *evening note at* **8:30 pm** *· turn off*,
  or *evening note off · turn on*. The time is the tap (Android's own clock picker); it's an evening note, so an earlier choice starts at 6:00 pm.
  Turning it on where Android
  already said no for good opens Hang's page in Android settings.
- **A tap** opens Home, waits for its arrival to settle, then the hero flies from that Up next card into the feed,
  as a tap on the card would. An item gone from Up next by then leaves you on Home. A tap that brings back
  another screen (a room, the feed) leaves you there: it's let go after 10s rather than flying off later.

Decided 2026-12-11 (grilling): settings stay a foot line until there's a third one, the ask lives in Up next
rather than at first launch or after a first Carry on, 20:30 by default, and an evening visit to Hang skips that
night's note.

### Search (#141)

- **Way in:** the magnifier (§6) at the top right of Home, level with the date, in a 44dp target.
- **Pills:** when and kind, one choice each; a second tap turns one off. Two rows while the field is empty; once
  something is typed they fold into one row that scrolls sideways, chosen pills first, leaving the room to the results.
  When: *Today · Yesterday · This week · Last week · Past month*, counted like the *saved …* notes, so a pill and a row
  never disagree. Kind: *Articles · Videos · Posts · Images · Links*.
- **Rooms:** rooms whose names match the words come first, in a result's shape: a 50dp square in the
  room's colour, its name, then *room · twelve things*. A tap opens the room. A pill hides them.
- **Results:** rows, not a grid: a 50dp thumbnail (a paper square without one), the title in two lines, then a note
  line (*in Furniture · saved 3 days ago · ikea.com*). Matched words are underlined in vermilion. Let-go items come
  last, under a quiet *let go*.
  Matches in the title, site or brand come before those in the description, and those before the article's text. The
  order holds until the words or pills change, so a row you come back to is where you left it.
- **Why it matched:** the note line says so (*by IKEA*, *in the text*) only when the hit isn't in a word already on
  the row; otherwise the underline says it.

Chosen 2026-12-30 (`.lavish/search.html`) over the word *Search* on Home (the top of Home has no text controls) and two
rows of pills at all times (too little room for results above the keyboard).

### Rooms on Home (#117)

Under *Collections · twelve* (every room, empty ones included), rooms with something in them hang as a two-column
wall of square tiles (12dp between columns, 16dp between rows). The colour carries the room; the pictures only hint.

- **Field:** the whole tile is the room's fill (§3), written on in its ink. Grey rooms stay grey; a room whose pictures
  give no colour is plain `raised` paper. It casts a soft shadow and carries a paper grain (§5).
- **Words:** inside, top-left, 12dp in: the name in `title` (26), up to two lines then cut off, and the count under it
  as a bare word in `note` (*eight*). A screen reader hears *AI, eight things*.
- **Thumbnails:** three equal squares across the foot (about 50dp on a 412dp phone), 4dp apart, 2dp radius, a faint
  hairline, cover-cropped. Photos, videos and posts first, then articles and links; newest first within each; one per
  picture (`image_url`), so a card saved twice shows once. Only downloaded pictures count; missing slots stay bare
  (no outline, no shade).
- **No pictures, no colour:** the newest item's title in `note`, italic, where the thumbnails go.
- **Large text:** the tile stays square and the thumbnails stay put; the name drops to one line, then the count goes.
- **Order:** the room whose newest item was saved most recently comes first. Moving an older item in doesn't bring a
  room up. Manual reorder waits for housekeeping.
- **Empty rooms** fold into one line under the tiles: *nothing hanging yet*, then their names in `title-s` (44dp
  taps, `·` between), in the order they were made. With none empty, only the pill.
- **＋ New room:** an outline pill at the end of that line. Tapping it grows it into a full-width name field on its own
  row (*Name the room*); Enter creates, empty or tapping away cancels. The new room's name joins the line.

Chosen 2026-12-02 (`.lavish/home-rooms-d1.html`) over #106's mosaic, which on a real wall showed half-words of
link-preview cards, duplicates side by side, and empty rooms as half the scroll. Turned down: one print per tile,
words only, colour bands, fanned or 40dp thumbnails, outlines or shades for missing slots. Before that (#106, over a
flat list of rows): an equal 2×2 mosaic, a shelf of prints per room, one cover per tile, the name over the pictures,
a painted name band.

### Empty Home: the how-to (#75)

While no live item is on the device, the feature wall teaches the one thing nobody can discover: things get in by
sharing from another app. Under the heading *Things get here from other apps.* hang three 88dp square prints in a
column, each with its step beside it like a wall label (the name in `title-s`, a note in `note`, `ink-2`). The
drawings are flat blocks of ink at low alpha (`SKETCH` in `tokens.ts`): another app's page, the same page with its
Share button in solid ink under a tap halo, then a share sheet whose row holds Hang's mark in full colour. A washed-teal
picture travels from the page to the sheet's preview; it and the mark are the only colour. Nothing is tappable.
It returns whenever the wall empties.

While the first pull is still bringing an account's wall onto a new device: *Bringing your wall over…* over three
dashed strip-size frames, where a returning user's prints are about to land.

Chosen from four rounds of sheets (`design/explorations/10`–`13`); turned down: line drawings, numbered wall text,
strip-size prints in a row (too small, too busy), masonry, one large share sheet, a sideways strip.

### Sign-in (#77)

A seated visitor looks up at a wall of prints. Under the illustration, Hang in Newsreader Display Book
sits beside the 32dp mark, with a two-line italic invitation below. A filled Google pill stays at the foot.
When there are unclaimed shares, the link count and instructions replace the invitation. Content scrolls
when larger type or a sign-in error needs more space.

After the splash lifts, the four tiles on the wall open into prints. The rest of the collection follows.
The visitor tilts her head, her scarf moves and sunlight crosses the wall. The whole entrance plays once
over 2.4 seconds, with the button available throughout. Reduced motion shows the finished scene immediately.
On signed-out launches the same splash mark lands on the gallery wall before the prints spread out.
An in-app copy takes over from the native splash so that the animation can follow the measured layout.

### Share sheet

Appears translucent over the source app, with a 40% black scrim.

1. Drag handle
2. Item preview: a 50dp print + title (Newsreader 17) + *`aeon.co · reading it now…`*
3. Prompt: **Where does it hang?** (Newsreader 15)
4. Collection chips (pills), last-used or AI pick selected (`ink` fill), plus a *＋ New* chip
5. Footer: *Swipe down to leave it in Inbox* (note) · **Save** (vermilion pill)

**A link it already has** (#19): the item's real print and title; the note says *already hanging in Tech · since
3 Nov* (or *already in your Inbox · since yesterday*), or for a read one the finish stroke through *unread* then
*read · 8 Nov · in Tech*. Its collection's chip is selected and there's no button: *Swipe down to leave it in Tech*.
Picking another chip brings Save and *Moves it from Tech*. Re-sharing doesn't bump it in Recently saved.

### Swipe feed (screening room)

Media fills the top ~56%; below it are the note, title (`title-l`), a video's channel (in the note voice, #108) and a
one-to-two-line summary. The words sit on the pills, a rhythm above them, so a short page's spare room opens under
the picture, where its spill glows, never as black under the words (#94); an article's opening still runs from the top.
**Wide pictures** (#95): a picture is cropped to fill the box (kept from its top) unless that would cut more than a
tenth of its width; then it's drawn whole, centred in the box, on the spill's glow of itself instead of `raised`, so
a link card's words and a video's frame stay whole. The hero lands on that rect.
**Label pages** (#109): a page with no picture and no reader text (a link's wall label; a video or post whose
picture never came) is the label, edge to edge: its print's room colour (dark scheme) or plain `raised`, the note
where a post's sits, the title in `display` (8 lines) and the description under it centred in the room, the pills on
the colour. The print's frame grows to fill the page.
**Link pages** (#54): a link has nothing behind *Open* but the site, so its page says more: the description runs to five
lines, and the note adds how long it has hung (*aeon.co · saved 3 days ago*: today, yesterday, 2–6 days ago, last
week, 2–4 weeks ago, then *in March*, or *in March 2025* from another year). Other kinds keep their note and two lines.
Actions are pills: **Read/Watch** (filled `screen-ink`), **Later**, **Move**.
**Filing from the page** (#91): an unsorted item's page (from any way in: Inbox, strip, Rediscover) carries
*Where does it hang?* over one sideways-scrolling row of chips, just above the pills, in the collections' fixed
order with nothing selected and no Inbox chip, ending in **+ New**. Move leaves these pages: the row does its job.
Post fit and an article's opening count the row as taken. One tap files the item (the move tick), the note turns
*moved to X*, and after a short pause (~400ms, `MOTION`) the feed pages to the next page, whatever it is; the last
page stays. A swipe during the pause cancels it. A page filed this visit keeps its row (its chip filled, Inbox added
at the end) until the feed closes: another chip re-files and moves on again; Inbox un-files and stays. **+ New**'s
Enter creates, files and moves on; a refused name takes the prompt's place, and the row lifts above the keyboard.
On image pages the row hides with the rest of the chrome. With TalkBack on, filing announces *Hung in X* and stays.
**Back from Read/Watch** (#123): the page that sent you out asks once, in its note line's place, ***Finished? ·
Not yet*** (`action-s`, `ink`, 48dp targets), the words-for-no of Up next's cards; the main pill stays, so going back to
the source is still one tap. An answer fades the note line back in saying what it did (*carry on*, *read · today*);
a swipe or a back leaves it unanswered and nothing changes. TalkBack announces the question once. Never on an item
with no length, or one already read.
**Projector spill** (#79): under a page with a picture, the picture itself, mirrored, blurred (radius 40) and at
32%, glows down the top 70% of the room below the media box and fades into `screen`, as if the screen were lit by
what's on it. The colour only ever comes from that page's picture; it leaves with the text on the way back. Not on
post, image or text pages. Swipe up
for the next item. The counter appears as a note in the top-right: *4 of 12*.

**By kind, once opened** (chosen 2026-11-16, `.lavish/print-opened.html`). The main pill keeps one plain word:
**Read**, **Watch** or **Open**, whether or not it leaves Hang.

| Kind | Feed page | Main pill |
|---|---|---|
| `article` | Its **opening lines** in `body-read` (`ink-2`) take the summary's place, so reading starts on the feed: as many whole lines as fit between title and pills, cut with an ellipsis, a blank line between paragraphs, no drop cap. With no picture it's a **text page**: no media box, the note and title (`title-l`) sit where a post's note does and the opening runs down to the pills; the print's frame lands on that text block. No reader text → the summary (#61) | **Read** (or a tap on the text) continues in the reader at the next line; no reader text → Custom Tab |
| `video` | Plays **muted** once its page settles, with a hairline progress line along the bottom of the frame; it stops when you swipe away | **Watch** (or a tap on the frame) goes full screen in the screening room, with sound. Videos that can't play inline open their app |
| `post` | **The post is the page, set as a broadside** (see *Post pages* below) | **Move** is filled; **Open** (to the post on its site) is the outlined pill, since the snapshot is usually enough |
| `image` | **Full bleed**: the image fills the page, fit whole on `screen`; the note and pills sit on a shade at the bottom. Tap hides them, pinch zooms (see *Image pages* below) | **Move** is filled; **Open** goes to the source |
| `link` | As above (#54) | **Open** → Custom Tab |

Turned down: Read going straight to the reader (an article first shows a summary), video playing only when asked, a
post with its media on top, a tap-to-zoom image on the usual split page, and pills that name their destination
(*Open in X*, *Watch in TikTok*).

**Image pages** (#60, decided 2026-11-17).

- **Zoom:** pinch, or double-tap at a spot: 2.5×, or until it fills the width for an image taller than the screen
  (a long screenshot becomes a readable column). Double-tap again → 1×. At most 5×. A pan stops at the image's
  edges with a little give, then eases back; no bounce.
- **Zoomed, the image holds the screen:** swipes pan instead of changing items, and back zooms out before it closes
  the feed.
- **Sharp when it matters:** past 1.2× the original image loads from its source and cross-fades over the thumbnail.
  Offline, or refused by the site, the thumbnail stays.
- **Chrome:** a tap hides everything (both shades, note, title, pills, counter, status bar); zooming hides it too.
  Only a tap brings it back; every new page starts with its chrome. Reduce motion: no fade.
- **Hero:** the flight lands on the image's rect fitted to the whole page.

**Post pages: a broadside** (approved 2026-11-16, `.lavish/post-feed-page.html`; the contract is in
`.impeccable/surfaces/app-src-feed-feedmediaview-tsx.md`). The words are sized until they own the page.

- **Order, top to bottom:** the note (*post · 3 Nov*; no posted date → *post · x.com*), the words, the imprint,
  then (with media) one `rule` hairline seam and the pictures. Pills at the foot; the spare room sits above them.
- **One fitted size:** the words are Newsreader italic at the largest step of **56 · 48 · 40 · 36 · 30 · 26 · 22 ·
  19sp** that fits between the note and the imprint (the `post-fit` ladder, §4). 56 to 36 use the 350 weight; 56 and 48
  let a short post own the page instead of floating at the top (#110). The ladder is the only freedom: sizes are
  never in-between.
- **Never scrolls:** swiping is the feed's navigation. Below 19sp the words stop with an ellipsis, and Open has the
  rest. At large system font scales the same ladder scales and clamps the same way.
- **Imprint, not a header:** directly under the last line, the author's name in upright Newsreader 16 then
  *@handle* in `screen-ink` at 64%. No name → *@handle* alone. Who said it signs the words; it never comes first.
- **The picture answers:** across the seam, at its own shape, capped at 40% of the page height (a tall picture sits
  narrower, left-aligned). The words fit the space left above. Tapping a picture opens it full screen (below).
- **Several pictures** (#64) sit in one strip at one height, in posting order, 10 apart, and scroll sideways off both
  edges of the page. The first sets the height, taking at most 85% of the measure so the next one always shows; the
  40% cap still holds. A very wide first picture is cropped at the sides to keep the strip at least 120 tall, and no
  later picture is wider than the measure. One on its way holds its place dashed, in the first one's shape; one that
  was lost is left out and the strip closes up.
  A video or GIF answers with its frame (#110).
- **A picture full screen** (#64): the picture whole on the screen and a count, *3 of 12* (none for a single picture),
  nothing else. Swipe sideways for the next; pinch and double-tap zoom as on image pages, into the original. A tap or
  a zoom hides the count, a tap or the next picture brings it back. Back closes it, zooming out first; so does pulling
  the picture down, which shrinks it and lets the post show through (past 96dp or a quick flick; less, and it settles
  back). It grows out of its place in the strip and shrinks back on the hero's flight curve, and the strip has moved to
  the last picture seen. Reduce motion: a cross-fade. TalkBack: the page offers *View pictures*; each reads *Picture
  3 of 12*, with next and previous.
- **No picture came** (the post lists some, none has a thumbnail): across the seam, one line in the note voice,
  *the picture didn't come through*, so words ending on a colon still lead somewhere. Not a frame: dashed means
  still coming (#110).
- **No words** (a picture-only post): the pictures take the words' place, in the room they'd have
  had, with no seam; the imprint signs under it.
- **A tap on the words does nothing:** they're already read whole, and Open sits at the foot.
- **No quote marks, boxes, avatars or counts.** The grid print's two rules fade out on the way in: the page has no frame.
- **Arrival:** the hero flight lands the print on the words' place (the measure, top-aligned under the note, at the
  print's own shape) and scales it on the flight curve; its rules
  fade, the words settle at their fitted size, and the imprint and pills fade in 120ms behind. Reduce motion: a
  120ms cross-fade.

Mocked and turned down for post pages: a pull quote (centred, no rules), the grid print scaled up between rules, a
signed letter with a square avatar, an epigraph (small, isolated) and subtitles over the picture.
The flight carries a blank print that fades into the screen as it lands (chosen 2026-11-16, #59); flying the print's own
words and scaling them into the page was turned down as not worth new flight code.

### Reader

Decided 2027-01-01 and 02 (#152), each look and motion from a mock. Not built yet; slices 3 to 7 (type settings, chapter
line, technical articles, picture zoom and offline, find) each get their own round of questions and mocks.

**The page:** full-bleed hero image · note · headline · byline note · body in `body-read`. No drop cap: it would re-wrap
the lines just read in the feed. Text follows the system font size; long press selects (highlights: #153). Code and wide
tables scroll sideways in their own box. Sideways swipes do nothing.

**The top:** the status bar stays on a plain strip of the wall, with a 2px progress line along its lower edge, in the
text's ink over a faint track. Neither shows over the hero; both fade in once it has scrolled away. The line says where
you are, so it goes back too, and is full at the last paragraph. The chapter line will take its place. Turned down: the
line on the very top edge (curved corners, the notification swipe), hiding the status bar.

**Controls:** one round ⋯, low in the middle, opens a sheet in the reader's own colours with **Open original** and
**Share**. It grows into a pill (Aa, find, ⋯). A tap on the text shows or hides it and scrolling hides it; it shows when an
article opens, and stays with TalkBack on. Rename, Move and Let go stay in the feed.

**Links:** the text's ink over a fine 1px line, soft but at least 3:1; pressing one lays a soft wash of ink behind it.
Footnote numbers are small and raised, with a larger touch area. A link opens in the Custom Tab (until #153's sheet) and
closing it returns to the same line; a footnote moves within the article, and Back returns to the sentence first.

**Pictures:** in the column, small ones at their own size, loaded from the original site shortly before they're reached.
The line being read never moves when one arrives.

**What can't be shown:** a YouTube video is its picture with a play button and opens YouTube; a lost picture keeps a dashed
frame, as on posts; anything else is a quiet line. Only gaps Hang can detect are marked, and it never claims an
article is complete.

**Picking it up again:** a half-read article opens at the paragraph you were on, a little below the top, with a soft wash
behind it and *where you left off* above, both gone after about 1.5s. Left in the first tenth, or already read: the
usual opening. The feed page's note says how long is left.

**Stopping:** the reader never asks *Finished?*. Left partway, the article carries on (Up next); left in the first tenth,
nothing changes; at the end without marking it, it stays unread. **The end:** Hang's four-tile mark over *unread* and
**Mark as read**; a tap draws the vermilion stroke, it reads *read · today*, and the button becomes **Mark as unread**.

---

## 9. Copy voice

Short, warm and literal. Gallery language used lightly: *hang*, *wall*, *room*, never forced.

| Context | Copy |
|---|---|
| Share prompt | Where does it hang? |
| Dismiss hint | Swipe down to leave it in Inbox |
| Greeting | Good morning / Good afternoon / Good evening |
| Empty collection | An empty wall. Share anything from another app to hang it here. |
| Empty Inbox (#91) | Everything’s hung. |
| Empty Home (how-to, #75) | Things get here from other apps. · **Open anything**: A page, a video, a post: whatever you’re looking at. · **Tap Share**: Usually in the top bar, or under ⋮. · **Pick Hang**: It may be under More. |
| First pull on a new device | Bringing your wall over… |
| Sign-in, shares waiting | 1 link waiting to hang. Sign in to keep it. / 3 links waiting to hang. Sign in to keep them. |
| New collection (sheet, Move) | **+ New** chip · placeholder: Name the room |
| Empty search | Nothing hangs under that name yet. |
| Fetch failed | couldn't read this · retry |
| Offline share | fetching… |
| Delete confirm | Take it down? (vermilion **Take down**) |
| Up next reasons | still warm · saved Sunday · fits tonight · 33 min · from the back · saved in November |
| Up next actions | Not now · Let go · after Let go: *Let go.* **Undo** |
| Back from Read/Watch (#123) | **Finished?** · **Not yet** · then *carry on* or *read · today* |
| Reader, what can't be shown (#152) | the picture didn't come through · the picture needs a connection · something here is only in the original · **Open** |
| Reader, place and end (#152) | where you left off · 4 min left · **Mark as read** / **Mark as unread** |

---

## 10. Accessibility

- Text contrast meets AA (4.5:1 body; 3:1 large text and UI), verified for every token in both themes
- Touch targets ≥ 48dp, including chips
- Every card has a content description built as *"{kind}, {title}, {note}"*
- Supports system font scale up to 200%; the masonry grid drops to one column above 150%
- Reduce motion respected (§7)
- Video never autoplays with sound
