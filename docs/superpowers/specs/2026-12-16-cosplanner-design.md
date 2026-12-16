# Cosplanner — Design

Date: 2026-12-16

## Intent

Cosplanner is a whimsical, encouraging web app for planning and building cosplays. Its main job is to track progress on each costume: what still needs making or buying, how much has been spent, how long it has taken, and which upcoming events it's for. Making progress should feel fun and rewarding.

It will be used by several people with their own accounts. For now it runs locally (`npm run dev`) against a free Supabase cloud project for testing. Later it deploys to Vercel, and later still gets iOS/Android apps.

## Goals

- Accounts (sign up / log in / log out), each user sees only their own data.
- Cosplays: character name, series/fandom, optional variant/version, cover ("profile") picture, notes, status, favourite flag, budget, user-triggered start and end dates, optional target/deadline date.
- **Items** per cosplay: the pieces the user acquires for the build. Each item is either **Buy** or **Make**, switchable at any time with a toggle. Items drive the cosplay's progress.
- **Tasks** per cosplay: reminders of things to do to actually wear/use the cosplay (maintenance, small finishing bits, "pack spirit gum"). A separate checklist; they do not drive progress.
- Budget: planned budget vs. spent, derived from items.
- Time tracking: log time on a cosplay (manual entry + a simple start/stop timer).
- Master list with status tabs (All, In progress, Planning, Completed, Archived, Favourites), search, sort and filters.
- Events (conventions, shoots, meetups) with dates and location; assign cosplays to events (many-to-many; cosplays remain in the master list). Event page shows assigned costumes and their progress plus a countdown.
- Dashboard: overview stats, upcoming events with countdowns, in-progress cosplays, recent activity, level/XP and badges.
- Link price fetcher: paste a product URL (Amazon, Etsy, AliExpress, Shopify stores, etc.), the app tries to fetch title, price, currency and image automatically; if it fails, the link is kept and the user types the price.
- Rewarding feel: confetti/sparkle animations on completing tasks and cosplays, XP + levels with playful titles, achievement badges.

## Non-goals (for now)

- Social features (public profiles, sharing a cosplay with others, comments, collaboration on one cosplay).
- Mobile apps (but nothing should block them — see Constraints).
- Deployment to Vercel (the app should be Vercel-ready, but we only test locally now).
- Pattern/reference image galleries beyond the single cover picture.
- Price tracking over time / price alerts.

## Anti-goals

- A drab, spreadsheet-like admin UI. It must feel playful and pleasant.
- Any user being able to read or change another user's data.
- Price fetching that blocks adding an item when it fails.

## Constraints

- Stack: Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Auth, Postgres, Storage) via `@supabase/ssr`. Deployable to Vercel unchanged.
- No Docker / Supabase CLI: database setup is delivered as numbered SQL migration files in `supabase/migrations/` that the user pastes into the Supabase SQL editor in order. They must be idempotent where practical.
- Security via Postgres Row Level Security on every table (`user_id = auth.uid()`), and Storage policies restricting each user to their own folder (`<user_id>/...`).
- Future mobile app (Expo/React Native) should be able to use the same Supabase tables directly; business rules that matter (progress, spent) should be computable from the data, not hidden in UI-only state. Price fetching lives in a Next.js route handler (`/api/price`) that a mobile app could also call.
- Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.

## Approaches considered

1. **Next.js + Supabase, Vercel-ready (chosen).** Supabase gives auth, DB, storage and RLS; Next.js hosts UI and the price-fetch server function. User already knows Supabase and Vercel; least custom backend code; mobile app can reuse Supabase directly.
2. React SPA + custom Node API + SQLite. Cleanest local-only story, but means writing auth, storage and permissions ourselves, and a migration to a hosted DB later.
3. Next.js with its own DB layer (Prisma + Postgres). Fine, but re-implements what Supabase already gives.

Testing setup chosen: a free Supabase cloud project created by the user; migrations pasted manually into the SQL editor.

## Data model (proposal)

- `profiles` — id (= auth user id), display_name, avatar_url, currency (default `USD`), created_at. Created automatically by trigger on sign-up.
- `cosplays` — id, user_id, character_name, series, variant, cover_image_path, notes, status (`planning` | `in_progress` | `completed` | `archived`), is_favourite, budget (numeric, nullable), started_at (date, nullable), finished_at (date, nullable), deadline (date, nullable), color (accent color for the card), created_at, updated_at.
- `tasks` — id, user_id, cosplay_id, title, is_done, done_at, due_date, position, created_at. (Reminder checklist.)
- `items` — id, user_id, cosplay_id, name, mode (`buy` | `make`), category (`clothing`, `armor`, `props`, `wig`, `makeup`, `accessories`, `shoes`, `materials`, `other`), url, store, image_url, price (numeric — purchase price for Buy, materials cost for Make), quantity, status (`todo` | `in_progress` | `done`), notes, position, done_at, created_at. Status labels depend on mode: Buy = Need to buy / Ordered / Got it!; Make = To make / Making / Made!. Switching mode keeps the status. "Spent" = sum of price × quantity for items `in_progress` or `done`. "Estimated total" = sum over all items.
- `time_logs` — id, user_id, cosplay_id, minutes, note, logged_on (date), created_at. Running timer state is kept in the browser (localStorage) and saved as a time_log when stopped.
- `events` — id, user_id, name, location, start_date, end_date, url, notes, created_at.
- `cosplay_events` — cosplay_id, event_id, user_id, planned_day (date, nullable). Primary key (cosplay_id, event_id).
- `user_stats` (view) — per-user counts used to compute XP, level and badges. Badge definitions live in code.

Derived values:
- Progress % = done tasks / total tasks (0 tasks → 0%; status `completed` → 100%).
- Time spent = sum of time_log minutes.
- Remaining budget = budget − spent.

## Status and dates behaviour

- New cosplays start as `planning`.
- "Start cosplay" button: sets `started_at` = today and status `in_progress`.
- "Mark complete" button: sets `finished_at` = today, status `completed`, big celebration.
- Archive / unarchive is a separate action; favourite is a toggle independent of status.
- The user can edit started_at / finished_at afterwards.

## Master list: sort and filter

Tabs: All, In progress, Planning, Completed, Archived (hidden from All), Favourites.
Sort: recently updated (default), progress, time spent, money spent, budget remaining, deadline, start date, name, created.
Filters: search text (character/series), series, assigned event, over budget only.
View toggle (remembered per user in localStorage):
- **Cards**: cover image, full name, series, progress ring, budget bar, time spent, deadline chip.
- **Bubbles**: compact grid of small circular cover pictures with a progress ring around each; hovering (or long-press/focus on touch) shows the cosplay name in a tooltip; clicking opens it.
Sorting and filtering apply to both views.

## Events

List of upcoming and past events with countdowns. Event detail: assigned cosplays with progress and readiness ("3 of 4 costumes ready"), add/remove cosplays. A cosplay's page shows its events.

## Gamification

- XP: item done +10 (Made items +15), task done +3, time logged +1 per 15 min, cosplay started +20, cosplay completed +100. XP is computed from the data (see Builder's calls).
- Levels with playful titles (e.g. Thread Apprentice → Glue Gun Gremlin → Foam Sorcerer → Wig Wizard → Legendary Crafter).
- Badges such as First Stitch (first Make item done), Finisher (first cosplay complete), Con Ready (all cosplays for an event complete before it starts), Bargain Hunter (10 items added with links), Marathon (10 hours logged on one cosplay).
- Confetti on task completion (small) and cosplay completion (big); progress rings animate.

## Price fetcher

`POST /api/price { url }` (authenticated). Server fetches the page with browser-like headers and a timeout, then tries in order: JSON-LD `Product`/`Offer` price, OpenGraph/product meta tags (`product:price:amount`, `og:price:amount`), `itemprop="price"`, Amazon-specific markup (`a-offscreen`, `corePrice`), Shopify `<product-url>.js` JSON. Returns `{ ok, title, price, currency, image, store }` or `{ ok: false, reason }`. Only http(s) URLs to public hosts (block localhost/private IPs). UI pre-fills the item form; the user can always edit or enter the price manually.

## Look and feel

Pastel, playful and bright: soft gradients, rounded "sticker" cards, sparkle accents, a rounded display font (e.g. Fredoka) with a readable body font (e.g. Nunito), friendly empty states and copy. Mobile-responsive from the start.

## Testing

- Automated (Vitest): pure logic — progress/budget/time calculations, sorting and filtering, XP/level/badge rules, price extraction from saved HTML samples.
- Manual: step-by-step instructions to create the Supabase project, run migrations, start the dev server and walk through the main flows.

## Left to the builder

Component structure, exact colours, icon set, animation library, form validation library, exact badge list and level thresholds, page routes.

## Builder's calls (made without the user)

- Default currency is a profile setting (initially USD), one currency per user. Item prices are always stored in the user's currency; no exchange-rate conversion. If the fetcher finds a different currency, the form shows the fetched amount and currency and asks the user to confirm or adjust the price before saving. (`items.currency` is dropped.)
- Accounts are email + password. For testing, the user turns off "Confirm email" in Supabase Auth settings (avoids the built-in mailer's rate limit). An `/auth/callback` route is still included so confirmation can be turned on later with custom SMTP.
- XP, levels and badges are **computed from the data**, not stored: a SQL view `user_stats` (per user: items done by mode, tasks done, minutes logged, cosplays started/completed, linked items, events "con ready") feeds pure TypeScript functions that compute XP, level and badges. `profiles.xp` and the `achievements` table are dropped. This keeps undo exact, prevents drift and tampering, and lets a mobile app reuse the same view. Badge "earned" moments (for celebration toasts) are detected client-side by comparing before/after.
- Progress counts only items (done = 1, anything else = 0); tasks are a reminder checklist and do not count.
- Price fetching is offered for both Buy and Make items (a Make item's link may be a pattern or material).
- Archived cosplays are hidden from the "All" tab.

