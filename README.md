# Hang

**A personal gallery for things found online.** Share a link (an article, a video, a post, an image) from
any Android app into Hang, hang it in a collection, and come back to it later as a wall of prints, a
lean-back swipe feed, and a reader for anything long.

> "Where does it hang?" is the only question Hang asks when you save.

<p align="center">
  <img src="docs/screenshots/home-top.jpg" width="190" alt="Home: the greeting, Up next's picks and the Recently saved strip">
  <img src="docs/screenshots/home-rooms.jpg" width="190" alt="Home: collections as colour-field tiles">
  <img src="docs/screenshots/collection.jpg" width="190" alt="A collection as a masonry grid with type filters and Shuffle">
  <img src="docs/screenshots/feed.jpg" width="190" alt="The swipe feed, on a link page">
  <img src="docs/screenshots/post.jpg" width="190" alt="The swipe feed, on a post set as a broadside">
</p>

## Why

Read-later apps tend to fail in three ways, and Hang is built against each one:

1. **Saving is a chore.** Most apps make you file at save time, or file nothing. Hang's share sheet opens
   instantly over the app you're in, pre-selects a collection, and lets you skip the question.
2. **Backlogs rot.** Saves pile up newest-first and never come back. Hang opens on **Up next**: at most
   three picks, each saying why (*still warm*, *fits now*, *from the back*), and a guilt-free **Let go**
   for what you'll never get to.
3. **Mixed content looks bad together.** Articles, videos, posts, images and plain links each get a print
   designed for them, hung on the same wall.

The design idea underneath is **the app is the frame**: other people made the content and you chose it,
so the content supplies the colour and the frame stays quiet. A collection takes its colour from the
pictures hanging in it.

## What it does today

- **Share from anywhere.** A translucent sheet over the source app; saving never waits on the network.
  Sharing a link Hang already has opens the existing item instead of making a copy.
- **Server-side extraction.** A Supabase Edge Function reads every link through an adapter registry
  (YouTube, Vimeo, X posts, direct video and images, shop pages, articles via Readability, and a generic
  Open Graph fallback). Every link becomes *something* good-looking; a failed adapter degrades to a link
  card, never an error.
- **Home.** Up next, a Recently saved strip with the Inbox, and collections as colour-field tiles.
- **Collections.** A masonry grid with type filters and Shuffle.
- **Swipe feed.** A full-screen, always-dark "screening room" with a page layout per kind: an article opens
  on its first lines, a post is set as a broadside sized to fit, images zoom with pinch and double-tap.
  Unsorted items can be filed from the page with one tap.
- **Carry on, Not now, Let go.** After you read or watch something, Hang asks *Finished? · Not yet*. Things
  you let go can be brought back.
- **Offline first.** A local SQLite copy of everything, synced with Supabase; thumbnails are kept on device.
- **Motion.** A hand-built hero transition flies each print into the feed and back; Home's pages recede as
  you scroll. Everything follows the system Reduce motion setting.

Coming next: the reader (Phase 3), on-device search, and AI filing with Claude. See the
[project board](https://github.com/users/prathamudeshmukh/projects/4) for status.

## How it's built

```
 Android app (Expo)                          Supabase
 ┌──────────────────────────────┐            ┌──────────────────────────────┐
 │ Share sheet                  │── upsert ─▶│ Postgres (RLS on every table)│
 │ Home / Grid / Feed           │◀── pull ───│   items · collections ·      │
 │ SQLite (expo-sqlite+Drizzle) │            │   item_content               │
 │ Thumbnails on device         │            │        │ insert trigger      │
 └──────────────────────────────┘            │        ▼                     │
                                             │ Edge Functions               │
                                             │   extract: adapter registry  │
                                             │   media: thumbnail + palette │
                                             │ Storage: thumbnails          │
                                             └──────────────────────────────┘
```

| Part | Stack |
|---|---|
| App | Expo 58, React Native 0.88, expo-router, Reanimated 4, Drizzle ORM over expo-sqlite |
| Backend | Supabase: Postgres with RLS, Auth (Google sign-in), Storage, Edge Functions on Deno |
| Extraction | `linkedom`, `@mozilla/readability`, oEmbed; runtime-agnostic so the same code runs in Node and Deno |
| Tests | `node --test` (app), Deno test (functions), pgTAP (database), Maestro (E2E); 80% coverage gate |
| CI | GitHub Actions: typecheck, lint, coverage, integration tests, then deploys migrations and functions from `main` |

## Repository

| Path | What's there |
|---|---|
| [`app/`](app/) | The Expo app |
| [`supabase/`](supabase/) | Migrations, Edge Functions (`extract`, `media`), one-off backfill scripts |
| [`spikes/`](spikes/) | The three spikes that de-risked the project: extraction, motion, share sheet |
| [`design/`](design/) | The design-language sheet and explorations |
| [`SPEC.md`](SPEC.md) | What Hang does and the decisions behind it |
| [`DESIGN.md`](DESIGN.md) | The visual language: colour, type, motion, the five print kinds |

## Running it

You need Node 22.18+, Deno, the Supabase CLI and an Android emulator or device.

```bash
# app
cd app
npm install
npm test                 # unit tests
npx expo run:android     # build and run on the emulator

# backend
npx supabase start       # local stack
cd supabase/functions
deno task test
```

The app needs a Supabase project and a Google OAuth client; see [`CLAUDE.md`](CLAUDE.md) for every
command (integration tests, E2E, icon and font rebuilds).

## Status

A personal project, built for one person on one Android phone, with the path to a public release kept
open (real auth, row-level security, no secrets on device). Phase 1 (the skeleton) is done; Phase 2 (the
gallery) is nearly there.
