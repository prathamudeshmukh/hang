# CLAUDE.md

Guidance for Claude Code when working in this project.

## Project links

| What | Link |
|---|---|
| README (overview, screenshots) | [README.md](./README.md) · [docs/screenshots/](./docs/screenshots/) |
| Spec | [SPEC.md](./SPEC.md) |
| Design language | [DESIGN.md](./DESIGN.md) · [design/design-language.html](./design/design-language.html) |
| Design explorations | [design/explorations/](./design/explorations/) |
| Repo | [github.com/prathamudeshmukh/hang](https://github.com/prathamudeshmukh/hang) (public), `main` |
| Supabase project | `ffofgzyudtloekityjfw` (hosted, linked; `npx supabase … --remote`) |
| Play Console / internal testing | `app.hang`, internal track (set up per #25) |
| CI | [Actions](https://github.com/prathamudeshmukh/hang/actions) · `.github/workflows/ci.yml` |
| Kanban board | [GitHub Project #4 "Hang"](https://github.com/users/prathamudeshmukh/projects/4) |
| Error tracking | — |
| Analytics | — |

Secrets never go in this table. API keys live in env vars / Supabase secrets only.

## Backlog and work status

The **GitHub Project board is the source of truth** for what's planned, next, in progress and done.
Every work item is an issue in this repo, on the board, with a `phase-N` label (`follow-up` for things
found while building).

- Status columns: **Backlog → Ready → In progress → Done**.
- Starting work: move the issue to *In progress*. Finishing: commit with `Closes #N` (or close it) and
  move it to *Done*.
- New work found while building: open an issue (`follow-up` + phase label) and add it to the board
  instead of leaving a note in a doc.
- When a phase starts, break its epic issue into slice issues.
- `PHASE1.md` keeps the slice design and decisions; status lives on the board.

```bash
gh project item-list 4 --owner prathamudeshmukh          # board contents
gh project item-add 4 --owner prathamudeshmukh --url <issue-url>
# set status: gh project item-edit --project-id PVT_kwHOAfqYg84Bq0OP --id <item-id> \
#   --field-id PVTSSF_lAHOAfqYg84Bq0OPzhpJmpk --single-select-option-id <option>
# options: Backlog 6d5d489a · Ready f494413b · In progress 6d3f082b · Done d214da76
```

## What this is

**Hang**: share links from any Android app into collections, then browse them as a
gallery (masonry grid → swipe feed → reader). Personal first; Expo, Android primary.
Read SPEC.md before changing behaviour and DESIGN.md before changing anything visual.

## Status

**Phase 1 (Skeleton) done 2026-11-12** — see `PHASE1.md`. **Phase 2 (Gallery, #10) next**; Up next (#121) lands before its sign-off (#35). All three spikes passed: **0a (extraction)** 87% on 30 HN links
(`spikes/extraction/RESULTS.md`); **0b (motion)** native Reanimated shared transitions ruled out, hand-built hero is the v1
approach, owner marked it passed 2026-11-09; gesture-driven predictive back moves to Phase 2 (`spikes/motion/SPIKE.md`);
**0c (share sheet)** passed on emulator and the owner's phone (`spikes/share/SPIKE.md`).

## Spike 0a — commands

```bash
cd spikes/extraction
pnpm install
pnpm test             # unit tests (Vitest)
pnpm test:coverage    # coverage (80% threshold)
pnpm typecheck
pnpm spike            # run links.txt → out/results.json + out/report.html
pnpm spike hn-links.txt   # main test set: 30 links from the HN front page (2026-11-08)
```

`links.txt` format: one URL per line, optional expected kind after `#`
(`https://youtu.be/abc  # video`). Blank lines and lines starting with `#` are ignored.

## Edge Functions — commands

```bash
cd supabase/functions
deno task test              # unit tests (Deno; @std/expect)
deno task test:coverage     # coverage report
deno task test:integration  # extract against the local stack (`npx supabase start` first); serves the
                            # function, points local Vault at it, secret in supabase/functions/.env
deno task check             # typecheck the entry point
deno lint
```

`_shared/extraction/` is the spike 0a registry, moved here (the spike folder stays frozen); `_shared/edge/` holds what
both functions share (trigger request check, secret, logger). Each function's `handler.ts` is plain TS with injected
ports; its `index.ts` is the only file that reads env or Deno globals. `extract` → `image_url` → trigger → `media`
(thumbnail via `imagescript`, palette). Both triggers read Vault (`extract_url`, `media_url`, shared `extract_secret`).
Deno is installed with `npm i -g deno` (Homebrew builds it from source). Don't run `deno fmt`: its style
differs from the repo's.

## App — commands

```bash
cd app
npm test               # node --test, all src/**/*.test.ts (Node 22.18+ strips types)
npm run test:coverage  # 80% threshold
npm run test:integration  # src/**/*.integration.ts against the local stack (`npx supabase start` first)
npm run typecheck
npm run db:generate    # after changing src/db/schema.ts: new SQLite migration in src/db/migrations
npm run icon           # after changing scripts/icon/iconArt.ts: re-renders the icon and splash PNGs
```

App icon (#74): the mosaic. Its tiles live in `src/theme/hangMark.ts`, shared by `<HangMark size>` (the four-tile
mark, for use inside the app) and `scripts/icon/iconArt.ts`, which is rendered with `@resvg/resvg-js` into
`assets/images` (icon, adaptive foreground over the wall colour, monochrome for themed icons, splash). The PNGs are
committed; prebuild copies them into `android/`, so re-render, prebuild and rebuild to see a change on the phone.

Design foundations (`src/theme/`, #28): tokens for light and dark (`tokens.ts`), the type scale (`typeScale.ts`), `useTheme()` and
`makeStyles()` (`theme.ts`), the three voices (`NameText`, `NoteText`, `ActionText`) and `Pill`. Nothing outside `src/theme`
hard-codes a color, font or size. Fonts are static cuts of Google's OFL variable fonts (Android can't set font axes):
`scripts/build-fonts.py` rebuilds `assets/fonts/` with fonttools 4.55. `android/` is generated: after changing `app.json`
plugins (fonts, `expo-navigation-bar`), run `npx expo prebuild --platform android --no-install` before a native build.
`plugins/withConfigChanges.js` (#65) keeps `MainActivity` alive through font scale, display size, language and bold-text
changes: a recreated activity mounts a second React root and leaves expo-router's global `router` unbound. The root
`<Stack>` is keyed on `fontScale` so text already on screen is laid out again. RN only reads a new font scale on resume,
so test it by leaving Hang, changing the setting and coming back. Plugin tests run with `npm test`.

Auth (`src/auth/`): `authSession.ts` is plain TS with injected ports (Google, Supabase auth, local account,
sync); `appSession.ts` wires the real ones and is the only file that imports native modules.
Launch never waits for the network (#160): `currentUser` reads the stored user, and `requireSession` confirms the token
before every sync, because without one supabase-js sends requests as an anonymous client and a pushed change would be
marked failed for good. A token renewed in the background retries a failed sync; a rejected one signs out, data kept.

Thumbnails (`src/thumbs/`, #27): after every sync, `thumbSync` drops files whose item is gone and downloads missing
ones (signed links, 3 at a time, newest first) into `documentDirectory/thumbs/`; the local-only `thumb_files` table
records them (with the `thumb_path` each was made from) and is wiped with the account. `media` names a thumbnail
after its image (`{user}/thumbs/{id}-{hash(image_url)}.webp`, #107) and removes the earlier one, so a new picture is a
new path: the phone downloads it into a new local file (expo-image caches by uri) and only then drops the old one.

Home (`src/home/`, #30): `readHome(sources, now)` builds Up next's cards (below), the strip prints, the Inbox count
and the collection rows with their covers; `homeCopy.ts` holds the greeting, date and
count words. Item taps open the swipe feed (below). `readHome(sources, { now, syncFailed })` also gives the feature
wall's state (#75, pure `homeWall.ts`): `hanging` with any live item; else `waiting` (*Bringing your wall over…*,
dashed frames) until the local `first_pull` row exists, which the sync engine writes after every error-free pull,
even an empty one (a `sync_state` cursor only appears when rows arrive); a failed sync shows `empty` instead.
`empty` is the how-to (`src/home/howto/`): geometry as plain shapes in `howtoShapes.ts`, drawn by `HowToArt` in the
`SKETCH` tokens, copy in `howtoCopy.ts`. Hang's mark is drawn there as its tiles (`markBounds`): `react-native-svg` ignores `x`/`y` on a
nested `<Svg>` and stops drawing after it. E2E waits on `testID="home-greeting"` (not `home`: Maestro also matches `android:id/home`); `inbox`
is the *Inbox · twelve* pill beside "Recently saved" (#97, copy in `inboxPill`), present only while something is unsorted.

Feed (`src/feed/`, #31): grid cards, strip prints and Up next call `openFeed(ids, start)` (`appFeed.ts`); the ids go
through an in-memory `feedSession` (latest only; a restored route falls back to its start item), not the URL. `readFeed`
keeps that order and re-reads contents live; `originsOf` lets a moved item say *moved to X*. Pages show `summary ?? description`, except an article with reader text, which opens on its first lines (#61:
`db/contentRepository.ts` reads the start of `item_content.text`; an imageless one is a text page, `src/feed/text/`); a link's runs to five lines and its
note adds `savedNote` (*saved 3 days ago*, #54). Read/Watch/Open goes through
`openItem` (records `last_opened_at`, opens the Custom Tab) until Phase 3. A post page (`src/feed/post/`, #59) is its own layout, set as a broadside: `PostMeasure`
sets the words at all eight `post-fit` steps unseen, pure `fitStep` picks the largest that fits the room `postLayout`
works out, and the hero flies the print to `wordsPlace` (the feed reports `wordsTop` with its size). Everything inside `ScreeningRoom`
(`src/theme/ScreeningRoom.tsx`) draws with the always-dark `SCREENING_ROOM` palette. `CollectionChips`
(`src/collections/`) is shared by the share sheet and Move, and ends in **+ New** (#76): the chip turns into a
name field (pure rules in `newCollectionDraft.ts`; a draft with text survives a blur). Enter calls `onCreate`: the
sheet selects the new collection (Save still files; a refused name shows in the footer hint), Move moves into it and
closes. Edge-to-edge means `adjustResize` doesn't lift the sheets: `useSheetLift` does. E2E waits on `testID="feed"`, `feed-counter`, `feed-move`.

Filing from the page (`src/feed/filing/`, #91): `readFeed` gives an unsorted page (or one filed since the feed opened)
a `filing` (pure `filingOf`: chips in `position` order, nothing pre-selected, Inbox only once filed). `FilingRow` draws
it on all five page kinds through `CollectionChips layout="row"` in place of Move; the Pager's `useFiling` (context
`FilingActionsProvider`) files, ticks, and after `MOTION.filedPauseMs` steps to the next page (`pendingAdvance`,
cancelled by a drag). Pure `filingAdvance`: Inbox and TalkBack stay. E2E: `file-from-feed.yaml` ends flow 02.

Carry on (`src/feed/carryOn/`, #123): pure `carryOnStep` (opening → away → asking → answered; any swipe or other
page is silence) and `asksFinished` (a length, not read). `useCarryOn` in the Pager is the page's Read/Watch/Open and
listens to AppState: `openBrowserAsync` resolves at once on Android, so it can't say when you're back. `PageNote` is
every page kind's note line and asks *Finished? · Not yet* in its place; answers go through `items.finish` /
`items.carryOn`. E2E `carry-on.yaml` (end of flow 02): `run.sh` gives the run's link `reading_min` on the hosted row after flow 01.

Let go from the feed (`src/feed/letGo/`, #133): the feed's ⋯ (`MoreButton`, top right; the counter moved left)
opens `FeedMenuSheet` on the shared `FeedSheet` frame (Move uses it too). Pure `menuChoices` (Bring back on a let-go
page; Not now only when `FeedSession.fromUpNext`, set by `pushFeedRoute` from the hero's `home:upnext` scope) and
`standingNote` (the page's note after a no, from the `Origins` snapshot, which now keeps each item's standing:
*let go · today*, *back in AI*, *not now · back in two weeks*). `createFeedNo` does the no and the filing pause (TalkBack
stays); `useFeedNo` wires it, with the *Let go. · Undo* slip. `appUpNext.letGo(itemId)` snapshots whichever slot holds the
item, so Undo works from Home or the feed; `shownPicks` holds what Up next last drew while Home is away, so the hero
lands on a pick said no to in the feed before it fades and its refill slides in. The way back: `LetGoLine` under the
rooms (`letGoCount`) opens `/let-go`, a `PlaceScreen` with `{ kind: 'letGo' }` (`items.listLetGo`, notes *from AI*);
`items.bringBack` files into the Inbox when the room is gone. E2E `let-go.yaml` ends flow 02.

Search (`src/search/`, #141): two contentless FTS5 tables, `items_fts` (an item's own words, through the flat `item_words`
view) and `item_text_fts` (article text), kept by triggers in migration 0013, which is hand-written: Drizzle knows none of
it, so a migration that rebuilds `items` or `item_content` must rebuild the index too. `searchStore.find` gives ids in
strict tiers (title/site/host/author/brand → description/summary/tags/post → article text, words of 3+ letters only),
let-go last; `readResults` turns them into rows with live contents, so the order holds until the words or pills change
(`useSearch`). Pure `words.ts` splits, matches and marks like the index's tokenizer; `filters.ts` counts days like
`savedNote`; `whyMatched` names a hit the row doesn't show. Rooms match by name, never while a pill is on. Rows are hero
faces under the `search` scope. `MarkedText` keys a line on
its marks: Android drops nested underlines that change on mounted text. Node tests don't run Hermes, which has no
`toSorted`. E2E `search.yaml` ends flow 02.

Rename (`src/rename/`, #101): the item's own name lives in `user_title` (nothing server-side writes it), and every
surface reads `displayTitle(item)` (`user_title ?? title ?? shared_title`, pure in `itemTitle.ts`). `items.rename`
stores `userTitleFrom(entry, original)`: a blank or unchanged entry is null, back to the original. The feed's ⋯ offers
*Rename* first (`menuChoices`); the Pager splits it from the no's and opens `RenameSheet` (`useRename`, `appRename.ts`).
E2E `rename.yaml`, near the end of flow 02.

Hero (`src/hero/`, #32): every way into the feed goes through `hero.open({ ids, card, scope })` (`appHero.ts`), and the
feed's `usePreventRemove` sends every way out through `hero.back`. `hero.ts` runs the trip (`trip.ts` reducer:
boarding → flying → settling → leaving, or a plain fading cross-fade) with injected ports; `HeroLayer` (above `<Stack>`)
is the only Reanimated part. Prints register as `HeroFace`s under a `HeroScope` (a place key, `home:strip`,
`home:upnext`), and each wall registers an origin that reveals a print under the opaque feed (`useOrigins.ts`).
The feed route is `transparentModal` with no native animation, so the wall stays drawn under it.

Image pages (`src/feed/image/`, #60): `ImagePageView` draws the image whole on the page with a bottom `Shade`;
`ZoomableImage` (reusable, #64) does pinch, double-tap and pan through `useZoom`, whose math is pure in `zoom.ts`,
and loads `card.original` (the item's `image_url`) once zoomed. `imageChrome.ts` is the feed-wide viewer (one per
open feed, via context): which page's chrome is hidden and whether it's zoomed; the Pager hides the counter, top
shade and status bar from it, stops paging while zoomed, and `useFeedHero` asks it to zoom out before a back closes the feed.

Rewards (`src/rewards/`, #34): each reward's trigger is a pure function (`roomEntry`, `rediscoverEntry` for Up next's From the back;
`textJustArrived`/`thumbJustArrived` in `src/grid/arrival.ts`, kept per cell by `useArrival`). `RoomUnderline` draws
the ink underline once the push settles (`useAfterArrival`), `TextArrival` and `CardMediaBox` play "fetching fills in"
(the box stays dashed while `image_url` is set and no thumbnail has come, for at most 2 minutes), `Develop` runs
Rediscover's develop. No collection tint (DESIGN.md §3). Dev tools (`src/dev/`) exist only in builds made with
`EXPO_PUBLIC_HANG_DEV_TOOLS=1` (`e2e/run.sh` sets it): `hang://dev/rediscover` backdates the newest ready item on the
device so Rediscover has a pick; `hang://dev/upnext` makes the newest save today's Still warm pick (E2E `up-next.yaml`).

Up next (`src/upNext/`, #132): the top of Home. Pure `upNextDay` (the day starts at 04:00; `day`/`evening` halves),
`slots.ts` (Still warm, Fits now; From the back is `pickRediscover`) and `planUpNext` (stored rows + candidates →
picks and new rows: keeps a slot's pick, refills one turned down, lets an opened one go). `upNextStore.settle`, called
from `readHome`, reads and writes the local-only `up_next_picks` and stamps From the back picks, writing nothing once
settled. `UpNextSection` draws the pick and two (`shownPicks` holds an opened card while Home is away so the hero
lands on it); `appUpNext.ts` has Not now, Let go and Undo (`snapshot`/`restore`).

Evening note (`src/evening/`, #124): pure `upcomingNights` (tonight unless it's past the time or 18:00, +1, +2, +3,
+7) and `planEvenings` (Carry on → Still warm → Fits now evening → From the back, a week's quiet per item, tonight
prefers Home's picks bar a daytime Fits now). `createEvening` (`evening.ts`, injected `Notifier`) keeps the plan in the
local-only `evening_notes` (fired rows = named) and prefs in `evening_prefs`; `upNextStore.settle` hangs the night's
item in its slot (`planUpNext`'s `evening`). `appEvening.ts` is the only file that imports expo-notifications:
`startEvening` (from `_layout` while signed in) reschedules on launch and foreground, `appSession` after every sync and
on a wipe. Taps go through `eveningTaps` to `useEveningTap` in `UpNextSection` (pure `tapStep`). UI: `EveningAsk`
under Up next, `EveningLine` at Home's foot (`@expo/ui` time picker). Local notes can't carry a picture (#138).
`hang://dev/evening` pins the newest save and shows its note now (E2E `evening.yaml`, before `up-next.yaml` in 02).

Bar shades (`src/barShades/`, #99): Home, Inbox and collections lay `BarShades` over their scroll. Pure `edgeShades`
says from the scroll offset whether the top shade shows (past the title room, or past a collection's band) and which wall
colour each edge sits on; `useEdgeShades` re-renders only when that changes. A collection's status-bar icons follow the
same crossing (`bandStatusBar`). `Shade` and `useQuickFade` live in `src/theme/`, shared with the feed.

Home motion (#114, DESIGN.md §7 "Home: what changed"): `src/motion/` holds what's shared: `calm.ts` (the curve,
`calmLayout`), `RollingText` (pure `wordRoll`), `PrintPressable` (press-in on every print), `pillPresence`, and the
arrival (`arrival/`: pure `arrivalFor`/`arrivalCue`, `HomeArrival` + `Arrive`, and `splash.ts`, which `_layout`
marks once the splash hides). `src/home/motion/` is Home's: pure `stripHang` (a new print vs the ids Home last showed,
held in `RecentStrip` state; prints wait at their start while `useHomeOnScreen` is false) and pure `peekMove` /
`mostlyOnScreen` (#117: a slot diff keyed by thumbnail file, plus whether the fill changed; `useTileMove` keeps each
tile's last-seen peek and colour and listens to Home's `HomeScroll` signal only while a change waits to be seen;
`MovingPeek`/`FadingPeek`/`FadingFill` play it, and under Reduce motion the tile changes in place). Reanimated layout animations
follow the system Reduce motion setting on their own.

Receding pages (#115, DESIGN.md §7): Home's `Animated.ScrollView` and the collection/Inbox FlashList (through
`renderScrollComponent={DepthScroller}` under `ListDepth`) give their scroll offset on the UI thread through the
`PageDepth` context (`src/home/motion/pageDepth.tsx`). Pure worklet maths in `recede.ts` (`titleRecede`, `recedeSpan`,
`dateRecede`; tokens `MOTION.recede`). `RecedingTitle`/`RecedingDate` wrap the titles and check
`useReducedMotion` themselves: unlike layout animations, scroll-driven styles don't follow it on their own (Reanimated
reads Android's *Remove animations*, `transition_animation_scale`).

Room colours (`src/rooms/`, #85): after every sync `roomColourSync` (wired in `appSession.ts` beside thumbnails)
runs pure `roomHue` (votes = newest 12 palettes, `vibrant ?? dominant`) → `roomColours` (rich per scheme, three print
colours, a grey fallback, each through `readableFill` for 4.5:1) and stores the result in the local-only
`room_colours` table, writing only rooms that changed (every write wakes the live queries). A room whose pictures
give no colour has none and no row (#96): colour only says what hangs there, repeats are fine, nothing makes it unique.
Home's rooms (#117) are colour fields: `readHome` splits `rooms` into `hanging` (tiles, `roomOrder`: newest item first) and `empty` (one line of names under them, `EmptyRooms`, ending in the `NewRoom` pill that grows into a name field). `thumbStore.picturesByCollection` ranks each room's thumbnails in SQLite (photos/videos/posts first, newest, one per `image_url`); pure `roomPeek` turns them into the tile's three slots, or its newest title when the room has neither pictures nor colour; pure `tileWords` drops the name's second line, then the count, at large text sizes. Tiles cast a two-layer shadow and carry a paper grain (pure `roomEdge` over `ROOM_EDGE` tokens; the noise is `assets/images/grain@3x.png`, re-rendered with `npm run grain`, a greyscale PNG from `scripts/grain/`, laid out by pure `grainTiles` because Android's `resizeMode="repeat"` draws it once). `useKeyboardRoom` pads and scrolls Home so the name field clears the keyboard, only while that field is focused (pure `keyboardRoom`, #111). The lists only read the colour:
`listCard` (`src/grid/`) gives a card in a room its `swatch` (id-picked, never on posts or unsorted items), shared by
Home and the feed so the hero lands on the right colour. `Paper` (`src/theme/`) draws a fill and switches its children
to a `paper*` theme whose inks are all the one checked ink; `PrintPaper` falls back to plain `raised`.

Sign-in (#77): the tagline is `signInTagline(unclaimedCount())` (`src/signIn/`), the count only on a device nobody
owns. The route is mounted under the splash while the session restores and the database may still be migrating,
so `sign-in.tsx` draws only the wall until `status` leaves `restoring`.

Leaving the share sheet (#143): ShareActivity and MainActivity share one React host, so `BackHandler.exitApp()` closes
whichever is in front. The sheet closes its own window through `modules/share-sheet` (local Expo module, `finish(openedAt)`),
and ShareActivity finishes itself in `onStop` unless the screen is off: left for another app, its link is in the Inbox.
`useSheetMotion` runs `onLeave` (the push) once, from the slide-out or the unmount.

Duplicate shares (#19): `supabase/functions/_shared/links/linkKey.ts` says when two links are the same thing; the app
imports it by relative path (Metro watches only that folder), so keep it dependency-free. `src/share/sameLink.ts`
finds the live item a share already is, and the capture opens on it (`kind: 'existing'`) instead of saving. The one-off
clean-up is `supabase/functions/scripts/dedupe/run.ts` (dry run unless `--apply`; needs the service-role key).

Reader text (#61): `extract` writes `item_content` for articles (`text` = the `<p>` paragraphs, blank-line separated,
without the title or byline; `_shared/extraction/paragraphs.ts`) before the item turns ready. Articles saved before
that get theirs from `supabase/functions/scripts/backfill-content/run.ts` (dry run unless `--apply`; service-role key).
`scripts/reextract-articles/run.ts` (#93) re-extracts every article only to find shop pages (→ links, content
tombstoned; a `generic` result is a failed fetch, never a shop). Other articles have their *stored* text trimmed to
its first sentence, so a page edited since never replaces what was saved.

Brand (#149): `shopPage` keeps who makes the product (`_shared/extraction/brand.ts`: `product:brand`, `og:brand`, then
JSON-LD) in `items.brand`, for search only (#141). Shop pages saved before get theirs from
`supabase/functions/scripts/backfill-brand/run.ts` (fetches each page again, writes `brand` only; dry run unless `--apply`;
service-role key). Apply it only once the phone runs a version that knows the column: an older one drops it for good.

Post pictures (#110): the mirror keeps a video's or GIF's frame as the post's picture; a post that lists a picture with
no thumbnail says *the picture didn't come through* (`card.pictureLost`). Posts saved before get theirs from
`supabase/functions/scripts/backfill-post-pictures/run.ts` (re-extracts, writes `post` and `image_url`; dry run unless
`--apply`; service-role key). The scripts share `scripts/_shared/supabaseScript.ts`.

A post's further pictures (#64): `extract` writes one `item_pictures` row per picture after the lead
(`extract/itemPictures.ts`, 30 at most with it); the lead stays on `items`, so lists never read the table. Each new
`image_url` there joins `picture_queue`, and `send_next_picture()` wakes `media` with a `picture_id` instead of an
`item_id` (`media/request.ts`), one at a time across all posts: ten at once died on the function's compute limit. A
finished picture sends the next; `pg_cron` calls it every minute for runs that died (five tries). Clients can only read
the table. No address and no thumbnail means the picture is lost. Posts saved before get theirs from
`supabase/functions/scripts/backfill-item-pictures/run.ts` (reads the stored `post.media`, never the source; the
queue paces it; dry run unless `--apply`; service-role key).

On the phone (#64) `item_pictures` is mirrored like `item_content`, and `thumb_files` holds these files too, under the
picture's id. `thumbStore.missing` lists every lead before any of them, and `thumbSync` asks again before each batch, so
a new save never waits behind a big post. Realtime listens to both tables. `readFeed` gives a post page its `pictures`
(pure `postPictures`: lead first, coming ones without a `uri`, lost ones left out); pure `pictureStrip` lays them out for
`usePostFit`, and `PostStrip` draws them. The grid, Home, rooms and the hero still use only the lead.

Pictures full screen (`src/feed/post/viewer/`, #64): `pictureViewer.ts` is a plain store, one per open feed (boarding →
opening → open → closing), and answers back before the feed does (`takesBack`). `PictureViewerLayer` draws it over the
Pager with the image page's `ZoomableImage` and its own `createImageViewer` for the count and zoom. `useViewerFlight`
flies a flyer between the strip and the page: the pages mount only once it lands, and it waits unseen under them with the
current picture drawn, so closing starts at once. The strip's `StripHandle` scrolls to (`reveal`) and finds (`locate`)
a picture. Pull-to-close maths is pure in `viewerMotion.ts`.

YouTube pictures (#107): the `youtube` adapter asks for 16:9 `maxresdefault` (checked with the context's
`imageExists` HEAD port), else `mqdefault`; oEmbed's `hqdefault` is 4:3 with the frame letterboxed. Items saved before
get theirs from `supabase/functions/scripts/backfill-youtube-thumbs/run.ts` (rewrites `image_url` only; dry run unless
`--apply`; service-role key).

Room colour input (#85): `media`'s palette has `vibrant` (most saturated colour covering ≥ 3%, or null), since
`dominant` is often the background. Palettes made before it get it from `supabase/functions/scripts/backfill-palette/run.ts`
(reads stored thumbnails, never the source; dry run unless `--apply`; service-role key).

Local store tests use better-sqlite3 with the real migrations (`src/db/testing/testDb.ts`); the device
uses expo-sqlite. Both are synchronous Drizzle drivers, typed as `HangDb`.

## E2E — commands

```bash
cd app
HANG_E2E_ACCOUNT=<test account email> e2e/run.sh emulator        # builds the release APK, runs both flows
HANG_E2E_ACCOUNT=<test account email> e2e/run.sh phone --i-know  # uninstalls your install; sign back in after
# HANG_E2E_EMPTY_ACCOUNT=<second account, never saves anything> adds 00-empty-home.yaml (the how-to, #75)
# 02 ends by re-sharing into a new collection, `E2E <run id>` (#76). On exit, pass or fail, run.sh soft-deletes the
# run's link and collection on the hosted project (Supabase CLI logged in); HANG_E2E_KEEP_DATA=1 keeps them
# --skip-build reuses android/app/build/outputs/apk/release/app-release.apk
```

Maestro 2.12.1 lives in `~/.maestro` (pinned GitHub release zip, `cli-2.12.1`; Homebrew's tap needs a newer
Xcode). One-time per device: add the test Google account in Settings → Accounts. Flows are in `app/e2e/flows/`;
the numbered ones are entry points, the rest are subflows. The run uninstalls Hang and writes rows to the hosted
project as the test account. If Google's "Checking info" hangs on
the emulator, its DNS proxy has died: start it with `emulator -avd Pixel_6_API_30 -dns-server 8.8.8.8,1.1.1.1`.

## CI and deploys

`.github/workflows/ci.yml` runs on every push to `main` and on PRs: app typecheck, lint, coverage; functions
check, lint, coverage (80% threshold); then `supabase start` for pgTAP and both integration suites. On `main`,
once that passes, it deploys only what changed: `supabase/migrations/**` → `db push --dry-run` then `db push`;
`supabase/functions/**` (not tests/scripts) → `functions deploy`, after migrations, never after a failed push.
Migrations are forward-only: fix a bad one with a new migration.

- Credentials live in the GitHub Environment `production` (deploys from `main` only, no approval):
  `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`. Runtime secrets (`EXTRACT_SECRET`, Vault) stay manual.
- Versions are pinned in the workflow's `env`: Node 22, Deno 2.9.6, Supabase CLI 3.1.0.
- A change to `ci.yml` itself re-runs both deploys.
- Not in CI: E2E (#24), `spikes/`.

## Release (#25)

Every push to `main` that touches the app (`app/**` minus tests and `e2e/`, or `_shared/links/`) runs
`release-android` after `test` and the backend deploys: prebuild → `bundleRelease` → check the AAB has the JS bundle
and isn't debug-signed → Play **internal testing**, status completed. The Play Store updates the phone. Also runs
from the Actions tab (`workflow_dispatch`). No OTA (#112).

- `versionCode` = `git rev-list --count HEAD`, `versionName` = `1.0.<count>`: `app.config.js` reads
  `HANG_VERSION_CODE` (`plugins/releaseVersion.js`); unset locally, so local builds stay 1 / 1.0.0.
- Signing: `plugins/withReleaseSigning.js` signs release builds with the upload key when `HANG_UPLOAD_STORE_FILE`
  (+ `_STORE_PASSWORD`, `_KEY_ALIAS`, `_KEY_PASSWORD`) is set, else debug.keystore (E2E unchanged). Google holds the
  app signing keys. Play signs with three certificates (one for Android 16 and older, a hybrid pair for Android 17), and
  each SHA-1 has its own Android OAuth client: a missing one can fail sign-in with `DEVELOPER_ERROR`.
- `production` secrets: `ANDROID_UPLOAD_KEYSTORE_BASE64`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS`,
  `ANDROID_UPLOAD_KEY_PASSWORD`, `PLAY_SERVICE_ACCOUNT_JSON`; variables: the three `EXPO_PUBLIC_*`.
- A broken release: revert and merge; the next `versionCode` ships. Re-running a commit that already shipped fails
  at upload ("version code already used"); that's harmless.

## Architecture notes

- Imports use explicit `.ts` extensions (`allowImportingTsExtensions`) so the same files run in Deno;
  `deno.json` maps the npm packages.
- Extraction code is written **runtime-agnostic** (web `fetch`, `linkedom`, `@mozilla/readability`)
  so the adapters can move into a Supabase Edge Function (Deno) unchanged. Node-only code
  (DNS lookups for the SSRF guard, file IO) stays in `src/node/`.
- **ContentSource registry:** adapters are tried in order. URL adapters (`youtube`, `vimeo`, `xPost`,
  `externalVideo`, `directVideo`) match on the URL alone; then `shopPage` (#93: product `og:type`, price meta or
  JSON-LD `Product` with `offers` → always a `link`, no reading time); content adapters (`directImage`,
  `imagePage`, `article`) look at the fetched page and may decline by returning `null`. An article's text starts at
  its first sentence (`prose.ts`: leading taglines, `·`-lists and short labels are dropped).
  `generic` always succeeds. An adapter that throws falls back to `generic`.
- Five card kinds: `article`, `video`, `post`, `image`, `link`.

## Conventions

- Follow the user's global rules (immutability, small files, max 3 params, TDD, 80% coverage).
- Every adapter needs fixture-based tests, including at least one failure path that proves the
  fallback to `generic`.
- Don't hit the network in unit tests; inject `fetch`.
