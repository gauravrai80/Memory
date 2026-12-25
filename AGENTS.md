## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

## Architecture

- Pages read and write the database (Supabase/Postgres) directly from the browser under RLS (queries in `src/lib/archive-data.ts`); no server functions. Why: every rule is enforced by policies, and signed-out visitors may read.
- Media lives in the private `memories` bucket and is shown through short-lived signed URLs batched per page. Why: the workspace blocks public buckets.
- Membership is a `member` row in `user_roles`, granted by the `join_archive` RPC or the signup trigger when the invitation code matches its stored hash. Writes check `has_role`. Why: browsing is open, contributing is invite-only.
- Comments are written and deleted only through `add_comment` / `delete_comment`; `comments.user_id` is not selectable. Why: anonymous comments must not expose the author.
- A memory's visibility (`memories.visibility`, default private) and its chosen viewers (`memory_viewers`) change only through the `set_memory_access` RPC; every read rule (media, likes, comments, stored files) defers to the `memories` SELECT policy, and query caches are refetched when the signed-in person changes. Why: privacy must hold in one place, and a private memory must never linger after sign-out.
- Each file of a memory uploads on its own (a few in parallel, resumable chunks above the size set in `src/lib/archive.ts`) and the memory row is written only after its files are in storage; a failed file never discards the ones that arrived. Why: the owner requires per-file retry without losing finished uploads.
- Downloads never reuse gallery links: a single file gets a fresh short-lived signed link at click time, and a ZIP re-reads the selection under RLS and streams the originals together in the browser (`src/lib/downloads.ts`). Why: storage and RLS decide access at the moment of download, so private files can't leak and no server has to hold large archives.
- Upload limits and accepted types live in `src/lib/archive.ts` and mirror the bucket's settings; change both together.
- The home page is a three.js scene built with React Three Fiber (`src/components/scene/`), lazy-loaded behind `ClientOnly`, with a still CSS collage as the fallback for reduced motion, no WebGL or weak devices. Before any change to the scene, its rendering or its performance, small fixes included, read the `3d-game` skill when it is in your skill list. Why: flicker, freezes and lag in a three.js scene have causes that the obvious fix misses.
- Motion split: GSAP drives the camera, cursor and magnetic pulls; Framer Motion drives interface and in-view transitions; Lenis smooths page scroll (`data-lenis-prevent` on anything that scrolls on its own). Every animation is gated by `useMotionOk`. Why: the owner's brief names these tools, and reduced-motion visitors must get a still version.
- Dark pages wrap their content in the `.room` class (inverted tokens in `src/styles.css`) instead of using hard-coded dark colours. Why: shared controls then adapt on both light and dark pages.
