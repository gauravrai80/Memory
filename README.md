# The 2026 Archive

A private, shared scrapbook of one office's favourite moments from 2026. Teammates add photos and
videos, and everyone can wander through them as printed photographs floating in a dark room rather
than as a conventional gallery.

> "Some moments deserve to stay forever."

## Contents

- [What it does](#what-it-does)
- [Pages](#pages)
- [Who can do what](#who-can-do-what)
- [Uploading rules](#uploading-rules)
- [Design](#design)
- [How it is built](#how-it-is-built)
- [Project layout](#project-layout)
- [Data model](#data-model)
- [Running it locally](#running-it-locally)
- [Scripts](#scripts)
- [Conventions](#conventions)

## What it does

- **Browse memories** — every photo and video from the year, searchable and filterable by type,
  person and tag. Filters live in the page address, so a filtered view can be shared as a link.
- **Add a memory** — a title, a date in 2026, an optional note and tags, and up to 30 photos or
  videos at once, with per-file progress and thumbnails made in the browser.
- **React** — like a memory, comment on it under your name or anonymously, and download the
  original file.
- **Our People** — a portrait wall of every team member, each with their own collection and a
  heart to mark them as one of your favourite people. Favourites are your own list and are never
  mutual.
- **Choose who sees it** — every upload asks "Who can see this memory?": everyone, or only the
  favourite people you tick. New memories are private until you choose Everyone, and you can
  change this later from the memory itself.
- **Recap** — the year in numbers: memories kept, photos, videos, contributors.
- **Manage your own** — edit or remove memories you added and delete your own comments.

There is deliberately **no timeline** or month-by-month view.

## Pages

| Address | Page |
| --- | --- |
| `/` | Home: a 3D room of floating prints with the headline and a memory count loaded with the page |
| `/memories` | All Memories: a deep collage wall |
| `/photos` | Photos: large, off-grid editorial spreads |
| `/videos` | Videos: a dark "screenings" list |
| `/people` | Our People: the portrait wall |
| `/people/$id` | One person's collection |
| `/recap` | The year in numbers |
| `/add` | Add a memory (members only) |
| `/auth` | Sign in or join, by email or Google |
| `/reset-password` | Choose a new password |

Navigation is a round "26" emblem that opens a ring of destinations, instead of a top bar.

## Who can do what

| | Visitor (signed out) | Signed in, not a member | Member |
| --- | --- | --- | --- |
| Browse, search, watch public memories | Yes | Yes | Yes |
| See a private memory | No | Only if chosen | Only the uploader and the people they chose |
| Mark favourite people | No | No | Yes |
| Download | Yes | Yes | Yes |
| Like and comment | No | No | Yes |
| Add a memory | No | No | Yes |
| Edit or remove a memory | No | No | Only their own |

Becoming a member needs the office **invitation code**, entered when joining or afterwards:

```text
Meenamma
```

Capital and small letters do not matter. Only a hash of the code is stored, so it cannot be read
back from the database. A wrong code is refused.

A private memory is protected in the database and in file storage, not just hidden: its photos,
videos, likes and comments are unreadable to anyone but the uploader and the people they chose.
Removing someone from your favourites also stops sharing your private memories with them.

Anonymous comments never reveal their author: the author column is not readable, and comments are
written and deleted only through two database functions.

## Uploading rules

- Photos: JPG, PNG or WEBP, up to **25 MB** each.
- Videos: MP4 or MOV, up to **200 MB** each.
- Up to **30 files** per memory.
- The memory's date must be a real day in **2026**.

These limits are defined in `src/lib/archive.ts` and mirrored in the storage bucket's settings.
Change both together.

### Uploading several at once

Pick or drop up to 30 photos and videos together. Each one shows its name, type and size, can
carry its own short note, and can be removed before sending. Files upload a few at a time with
their own progress; large videos go up in resumable chunks. If one fails, the others stay safe:
retry it, or save the memory without it.

### Downloading

Every photo and video has a download mark (on the print, in the viewer and beside the like
button) that saves the original file in its original format. "Select to download" in any
gallery lets you pick several, or all visible, and saves them as `The-2026-Archive-Memories.zip`
with `Photos/` and `Videos/` folders (up to 1 GB per ZIP). Private memories can only be
downloaded by the uploader and the people they chose; anything else is left out of a ZIP.

## Design

The archive should feel like an experimental, cinematic art piece, not a template website.

- **Palette** — warm ivory `#F4EFE6`, paper beige `#E9DFD1`, deep charcoal `#292923`, terracotta
  `#A65338`, muted olive `#66705B`, warm brown `#96765C`.
- **Type** — Playfair Display for oversized headlines, DM Sans for the interface, DM Mono for
  dates and small labels.
- **Surfaces** — paper textures, subtle grain, fine borders; light pages alternate with dark
  cinematic ones.
- **Motion** — camera moves, parallax, drifting prints, an ink curtain between pages, a custom
  cursor and magnetic buttons. Visitors who prefer reduced motion, and devices without WebGL, get
  a still collage instead.
- **Avoided on purpose** — purple, bright blue, neon, glass effects, rounded photo cards,
  three-column grids, a centred hero and anything that looks like a dashboard.

Until real memories are added, the home page shows twelve generated sample photographs.

## How it is built

- **Framework** — TanStack Start (React 19, TanStack Router, TanStack Query), TypeScript in strict
  mode, built with Vite.
- **Styling** — Tailwind CSS v4 with semantic colour tokens in `src/styles.css`; shadcn/ui
  components restyled to the design. Dark pages wrap their content in the `.room` class, which
  inverts the tokens.
- **3D** — three.js through React Three Fiber, lazy-loaded in the browser only.
- **Motion** — GSAP for the camera, cursor and magnetic pulls; Framer Motion for interface and
  in-view transitions; Lenis for smooth scrolling. Everything is gated by `useMotionOk`.
- **Backend** — a hosted Postgres database, sign-in and file storage (Supabase-compatible). Pages
  read and write it directly from the browser; every rule is enforced by row-level security
  policies, so there are no custom server functions.
- **Media** — stored in a private bucket named `memories` and shown through short-lived signed
  links, requested in one batch per page.

## Project layout

```text
src/
  routes/               One file per page (file-based routing)
  components/
    scene/              The 3D home scene
    chrome/             Emblem navigation, cursor, page curtain, smooth scroll
    galleries/          Collage wall, photo spreads, video reel
    ui/                 Shared interface controls
    upload-form.tsx     Add-a-memory sheet
    lightbox.tsx        Full-screen viewer
    memory-panel.tsx    Likes, comments, edit, delete, download
  lib/
    archive.ts          Limits, accepted file types, date rules
    archive-data.ts     Every database query and write
    upload.ts           Upload with progress and thumbnails
    samples.ts          Sample photographs for the empty archive
  hooks/
    use-auth.tsx        Session and membership
    use-motion-ok.ts    Reduced-motion and pointer checks
  integrations/         Generated backend clients (do not edit by hand)
  styles.css            Design tokens and global styles
supabase/               Backend configuration
```

## Data model

| Table | Holds |
| --- | --- |
| `profiles` | Display name and avatar for each account |
| `user_roles` | Membership (`member`) per account |
| `archive_invites` | The hashed invitation code |
| `memories` | Title, date, note, tags and owner of each memory |
| `memory_media` | The photos and videos inside a memory |
| `favourite_people` | Each member's own list of favourites |
| `memory_viewers` | The favourites a private memory is shared with |
| `likes` | One like per member per memory |
| `comments` | Comments, optionally anonymous |

Membership is granted by the `join_archive` database function, or automatically at sign-up, when
the code matches the stored hash. Writes check membership with `has_role`. Comments go through
`add_comment` and `delete_comment`.

## Running it locally

You need [Bun](https://bun.sh).

```sh
git clone <this-repository-url>
cd <repository-name>
bun install
bun run dev
```

The app opens at `http://localhost:8080`. It needs a `.env` file with the backend's address and
public key:

```sh
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_URL=...
SUPABASE_PUBLISHABLE_KEY=...
```

Never put private keys in this file or in the repository.

## Scripts

| Command | Does |
| --- | --- |
| `bun run dev` | Start the development server |
| `bun run build` | Build for production |
| `bun run preview` | Serve the production build |
| `bun run lint` | Check the code with Oxlint |
| `bun run format` | Format with Prettier |
| `bun run test` | Run the tests with Vitest |

## Conventions

- Fix lint findings in the code; do not disable a rule, add an ignore or add a cast.
- Keep files under 600 lines; move a component, hook or helper into its own file.
- Use the colour tokens, never hard-coded colours.
- Every animation must have a still version for reduced-motion visitors.
- Do not add a timeline, and do not remove a working memory feature.
