# MacroBrain — Architecture Decisions

A living record of the tech stack and the reasoning behind it. This project is
built strictly from the **Systematic Implementation Plan** in
`Fitness_App_Architecture_Plan.pdf`, one phase at a time.

> **Product:** A resume-grade fitness tracking PWA for body recomposition —
> log food, track precise macros (protein/carbs/fat) and calories, and timestamp
> meals. Built entirely on free tiers.

---

## Technology Stack

| Layer            | Choice                                  | Why |
| ---------------- | --------------------------------------- | --- |
| Framework        | **Next.js 16** (App Router)             | Modern React Server Components, file-based routing, built-in API routes for the OpenFoodFacts proxy, first-class PWA/metadata support. |
| Language         | **TypeScript**                          | Type safety across DB models, API responses, and UI. |
| Styling          | **Tailwind CSS v4**                     | Utility-first, fast, themeable via `@theme`. Zero hand-written CSS files. |
| UI feedback      | **sonner**                              | Polished, accessible toast notifications. |
| Backend / Auth   | **Supabase** (Postgres + Auth + RLS)    | Generous free tier, hosted Postgres, built-in auth, Row Level Security for per-user data isolation. |
| Supabase client  | **@supabase/ssr** + **@supabase/supabase-js** | Cookie-based auth that works across Server Components, Route Handlers, and middleware. |
| Nutrition data   | **OpenFoodFacts API**                   | 100% free, open-source, no paid API keys, huge food database. |
| Architecture     | **PWA** (manifest + service worker)     | Installable, app-like mobile experience, offline app shell. |
| Hosting (target) | **Vercel** free tier                    | Native Next.js host; zero-config deploys. |

### Versions installed (Phase 0)

- Next.js `16.2.7`, React `19.2.4`
- Tailwind CSS `^4` (`@tailwindcss/postcss`)
- `@supabase/supabase-js` `^2`, `@supabase/ssr` `^0.10`
- sonner `^2`

---

## Key Decisions

### D1 — Supabase via cookie-based SSR, three utilities
Following the plan's "client/server/proxy" split — which also matches Next.js
16's renamed `proxy` file convention (formerly `middleware`):
- `src/lib/supabase/client.ts` — browser client for Client Components.
- `src/lib/supabase/server.ts` — server client (async, reads Next.js cookies)
  for Server Components, Route Handlers, and Server Actions.
- `src/lib/supabase/proxy.ts` — the **proxy** helper: refreshes the auth session
  on every request. Wired into the root `src/proxy.ts`.

### D2 — Zero-config Phase 0
The proxy short-circuits when Supabase env vars are absent, so the app
runs immediately after scaffolding with no `.env.local`. Real keys are added in
Phase 1. Template lives in `.env.local.example`.

### D3 — PWA without extra dependencies
Rather than a heavyweight PWA plugin (compatibility risk with Next 16 +
Turbopack), we use:
- `src/app/manifest.ts` — Next's native manifest metadata route
  (served at `/manifest.webmanifest`).
- `public/sw.js` — a small, hand-written service worker (network-first
  navigation, cache-first static assets, offline app-shell fallback).
- `src/components/service-worker-register.tsx` — registers the SW in production.

### D4 — Icons as SVG
`public/icon.svg` and `public/icon-maskable.svg` are crisp vector icons valid
for installable PWAs. _Follow-up:_ generate rasterized 192/512 PNG fallbacks for
the broadest legacy support before production launch.

### D5 — Dark-first design system
A signature look defined in `src/app/globals.css`: dark background, emerald
brand accent, per-macro colors (protein/carbs/fat), an `.bg-aurora` ambient
glow, and a `.glass` glassmorphism utility for cards. Geist font family.

### D6 — shadcn/ui deferred
The plan suggests shadcn/ui for components. We will initialize it when we start
building real components (Phase 2 dashboard) to avoid premature config. Tailwind
v4 + the design tokens above are the foundation it will sit on.

### D7 — Database types ahead of tables
`src/types/database.ts` encodes the `profiles` and `food_logs` schemas from the
plan so the app is strongly typed before the tables/RLS are created (in the
Database Schema step, just before Phase 1).

### D8 — Schema migration, RLS, and onboarding-state design
Schema lives in `supabase/migrations/0001_init_schema.sql` (run in the Supabase
SQL Editor). Decisions baked in:
- **RLS on both tables**, owner-only policies (`auth.uid() = id` / `= user_id`)
  for select/insert/update (+ delete on `food_logs`). Per-user isolation.
- **Nullable goal/targets on `profiles`** + an `on_auth_user_created` trigger
  that inserts a profile stub at signup. The app treats `goal_type IS NULL` as
  "needs onboarding", which drives the Phase 1 redirect logic.
- **`updated_at` auto-touch trigger**, `food_logs.user_id` defaults to
  `auth.uid()`, and a `(user_id, consumed_at desc)` index for dashboard/history.
- Kept the **exact columns from the PDF** (no extra weight/height columns) per
  the plan; targets are computed in the onboarding UI and persisted.

---

### D9 — Phase 1: Auth + Onboarding architecture
- **Email/Password auth** via the Supabase **browser client** in client
  components (`auth-form.tsx`, `sign-out-button.tsx`) so we get fluid `sonner`
  toasts; `router.refresh()` after each auth action re-reads the session on the
  server. The `proxy` keeps cookies in sync.
- **Server-side route gating** (no flicker): `/` redirects → `/login` if no
  user, → `/onboarding` if `goal_type IS NULL`, else shows the app.
  `/login` and `/onboarding` redirect away when not applicable.
- **Multi-step onboarding** (`onboarding-flow.tsx`): goal → metrics → review,
  with a progress bar and animated steps. Captures weight/height/age/sex/goal,
  computes targets live, and persists everything in one `profiles` UPDATE.
- **Macro math** lives in `src/lib/nutrition.ts` (pure functions): Mifflin-St
  Jeor BMR → TDEE (×1.4 assumed activity) → goal calorie multiplier
  (fat_loss ×0.8 / muscle ×1.1) → protein from bodyweight (2.0 / 1.8 g·kg⁻¹),
  fat at 25% of kcal, carbs as the remainder. Activity level is a constant for
  now, easy to promote to a field later.

### D10 — Phase 2: Dashboard with SVG rings
- **`progress-ring.tsx`** — a reusable client SVG ring that animates fill on
  mount (`stroke-dashoffset` transition). Used for the big calorie ring and the
  three macro rings (protein/carbs/fat, color-coded via design tokens).
- Dashboard (`/`) is a **Server Component**: sums today's `food_logs` and
  compares to `profiles` targets. Calorie ring shows kcal **left** (or turns
  pink and shows kcal **over** past target).
- **"Today" boundary** is computed in server-local time. Good enough for a
  single-user app; if multi-tz support is needed later, store a user timezone or
  move the day-window calc client-side. (Noted for Phase 4 analytics.)
- "Logged today" list is forward-compatible with Phase 3 logging (empty state
  for now).

### D11 — Phase 3: Search & Logging
- **`/api/foods/search`** route proxies OpenFoodFacts server-side: sets the
  OFF-requested `User-Agent`, trims the payload via `fields`, normalizes to
  per-100g macros, drops entries without a name or calories, caches identical
  queries 1h, and times out at 8s. No API key needed (100% free).
- **Debounced search** (`use-debounce.ts`, 350 ms) with `AbortController` to
  cancel in-flight requests; client component `food-search.tsx`.
- **Logging sheet** (`log-food-sheet.tsx`): bottom-sheet on mobile / centered
  card on desktop. Captures serving size (g), meal type (auto-defaulted by time
  of day), and an editable timestamp; shows a live scaled macro preview; inserts
  into `food_logs` via the browser client (RLS-guarded), then `router.refresh()`
  repaints the dashboard.
- Entry points from the dashboard: a primary "＋ Log Food" button and a tappable
  empty state, both → `/log`.

### D12 — Phase 4: History & Analytics
- **`/history`** (Server Component) pulls the last 7 calendar days of
  `food_logs`, buckets them by server-local day, and computes per-day totals.
- **Weekly aggregation**: daily averages over *days that have logs* (labeled
  "X of 7 days logged") — more meaningful than dividing by a fixed 7 when the
  user is just starting.
- **`week-bar-chart.tsx`** (client): CSS/flex bar chart with a dashed target
  line and mount animation; bars over target turn pink (reuses the macro color
  tokens). No charting library — keeps the bundle lean.
- **Timeline**: per-day cards (Today / Yesterday / weekday) with day totals and
  a chronological meal list. Empty days are skipped in the timeline but still
  shown in the chart.
- Same server-local "today" assumption as the dashboard (see D10).

### D13 — Dashboard UI/UX overhaul (premium native feel)
Presentation-only elevation (data/logic untouched):
- **`(app)` route group** with a shared `layout.tsx` that renders a persistent
  **bottom navigation** (Home / History / Profile, `bottom-nav.tsx`) and a
  **Log FAB** (`log-fab.tsx`). Home + History moved into the group; URLs
  unchanged. `/login`, `/onboarding`, `/log` stay outside (no nav).
- **New Profile page** (`/profile`) — identity, daily targets, raw metrics, and
  sign-out (relocated here from the dashboard header).
- **Integrated macros**: animated glowing **`MacroBar`** linear bars for
  protein/carbs/fat live inside the calorie hero card.
- **Deeper glassmorphism**: `glass`/`glass-nav` utilities (blur + saturate,
  `border-white/10`), a moody body background with fixed emerald/cyan radial
  glows, and a blurred emerald glow behind the hero card.
- Safe-area-aware sticky nav/FAB (`env(safe-area-inset-bottom)`) for true PWA
  feel; pages get `pb-28` to clear the nav.
- **History + Log screens** brought to the same standard: emerald glow behind
  the weekly card, glowing chart bars + macro/meal accent dots, premium food
  result cards (kcal badge + per-100g macros), and a native grabber-handle
  bottom sheet. Presentation only.

## Database Schema

**`profiles`** — `id` (uuid → auth.users), `goal_type` (`fat_loss` |
`muscle_building`), **raw metrics** `weight_kg`, `height_cm`, `age`, `sex`
(`male` | `female`) [migration 0002], `target_calories`, `target_protein`,
`target_carbs`, `target_fat`, `updated_at`.

**`food_logs`** — `id` (uuid PK), `user_id` (uuid → profiles.id), `food_name`,
`calories`, `protein_g`, `carbs_g`, `fat_g`, `meal_type` (breakfast | lunch |
dinner | snack), `consumed_at` (timestamptz).

---

## Implementation Phases

- [x] **Phase 0 — Scaffolding (Foundations):** Next.js 16 + Tailwind v4,
      Supabase client/server/proxy utilities, PWA manifest + service worker,
      sonner + clean starting layout, this document.
- [x] **Database Schema** — `0001_init_schema.sql` (tables + RLS + triggers),
      `0002_profile_metrics.sql` (weight/height/age/sex).
- [x] **Phase 1 — Authentication & User Setup:** Email/Password auth page,
      server-gated routing, multi-step onboarding, macro target calculation,
      persisted to `profiles`.
- [x] **Phase 2 — Core Dashboard:** today's totals vs. targets with animated
      SVG calorie + macro rings (`progress-ring.tsx`), mobile-first, "logged
      today" list with empty state.
- [x] **Phase 3 — Search & Logging:** OpenFoodFacts API proxy route, debounced
      search, logging sheet (serving size + meal type + timestamp), Supabase
      `food_logs` insert that updates the dashboard live.
- [x] **Phase 4 — History & Analytics:** 7-day calorie trend chart with target
      line, weekly daily-average macros, and a per-day meal timeline. 🎉 All
      planned phases complete.
- [ ] Phase 3 — Search & Logging (OpenFoodFacts + debounced search)
- [ ] Phase 4 — History & Analytics (timeline + weekly aggregation)
