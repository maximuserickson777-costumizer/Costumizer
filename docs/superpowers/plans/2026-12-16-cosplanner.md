# Cosplanner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A whimsical multi-user cosplay planner (cosplays, buy/make items, reminder tasks, budget, time, events, dashboard, gamification, link price fetcher) running locally against a Supabase cloud project.

**Architecture:** Next.js App Router app. Supabase provides auth, Postgres (with RLS) and Storage; pages talk to Supabase directly through `@supabase/ssr` clients via a thin data layer (`src/lib/data`). All business rules (progress, spent, sorting, XP/levels/badges, price extraction) are pure TypeScript in `src/lib/domain` and `src/lib/price`, unit-tested with Vitest, so a future mobile app can reuse them. The only custom server endpoint is `POST /api/price`.

**Tech Stack:** Next.js (latest via create-next-app, TypeScript, App Router, `src/` dir), Tailwind CSS (version create-next-app installs), `@supabase/supabase-js`, `@supabase/ssr`, `cheerio`, `canvas-confetti`, `lucide-react`, Vitest, `@electric-sql/pglite` (dev only, migration tests).

**Spec:** `docs/superpowers/specs/2026-12-16-cosplanner-design.md`

## Global Constraints

- Windows dev machine, Node 24, npm. No Docker / Supabase CLI. Migrations are plain SQL files in `supabase/migrations/`, pasted into the Supabase SQL editor in numeric order; write them to be re-runnable (`create table if not exists`, `create or replace`, `drop policy if exists` before `create policy`).
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` (gitignored); commit `.env.example`.
- Every table has RLS enabled with policies restricting all operations to `user_id = auth.uid()` (`profiles`: `id = auth.uid()`).
- Item modes `buy` | `make`; item status `todo` | `in_progress` | `done`; labels — Buy: "Need to buy" / "Ordered" / "Got it!"; Make: "To make" / "Making" / "Made!". Switching mode keeps status.
- Progress % = done items / total items, rounded; 0 items → 0; cosplay status `completed` → 100. Tasks never affect progress.
- Spent = Σ price × quantity over items with status `in_progress` or `done` (null price → 0, null quantity → 1).
- Cosplay status `planning` | `in_progress` | `completed`, plus independent `is_archived` and `is_favourite` booleans. (Deviation from spec's `archived` status value: a boolean keeps the prior status when unarchiving.) Archived cosplays appear only in the Archived tab.
- XP: buy item done +10, make item done +15, task done +3, +1 per full 15 logged minutes, cosplay started +20, cosplay completed +100. XP/levels/badges are computed from `user_stats`, never stored.
- One currency per user (`profiles.currency`, default `USD`); no conversion.
- Dates the user "stamps" (start, finish) use the **local** calendar date, not UTC.
- Look: pastel gradients, rounded "sticker" cards, Fredoka (headings) + Nunito (body) via `next/font/google`, sparkle accents, friendly copy, responsive down to 375px wide.

## Review Focus

1. **Missing numbers** — items with null price or quantity, cosplays with null budget: totals must never show `NaN`; budget-remaining is `null` (shown as "No budget set"), not negative infinity. Tests in Task 3.
2. **Empty cosplays** — zero items → 0% progress, no divide-by-zero; completed → 100% even with undone items. Tests in Task 3.
3. **Nulls in sorting** — sorting by deadline/budget remaining/start date with cosplays lacking those values puts them last in both directions. Tests in Task 4.
4. **Price fetcher abuse** — URLs pointing at localhost, private IPs, link-local, `file:`/`ftp:` schemes, or redirects to those must be rejected before any request. Tests in Task 6.
5. **Bot-block / junk pages** — Amazon captcha pages, pages with no price, malformed JSON-LD must return `{ ok: false }` quickly and never throw; the item form stays usable for manual entry. Tests in Task 6.

---

## File Structure

```
supabase/migrations/0001_schema.sql        tables, RLS, profile trigger, updated_at trigger
supabase/migrations/0002_storage.sql       cosplay-covers bucket + policies
supabase/migrations/0003_user_stats.sql    user_stats view
tests/migrations/stubs.sql                 fake auth/storage schemas for PGlite
tests/migrations/migrations.test.ts
src/lib/domain/types.ts                    row + summary types
src/lib/domain/progress.ts                 progress/money/time/date helpers
src/lib/domain/sort-filter.ts
src/lib/domain/gamification.ts
src/lib/price/extract.ts                   HTML → price (pure)
src/lib/price/safe-url.ts                  URL/IP validation (pure)
src/lib/price/fetch-page.ts                guarded fetch (DNS check, redirects, timeout, size cap)
src/app/api/price/route.ts
src/lib/supabase/{client,server,proxy}.ts
src/proxy.ts (or src/middleware.ts on Next < 16)
src/lib/data/{cosplays,items,tasks,time-logs,events,profile,stats,storage}.ts
src/app/(auth)/login/page.tsx, signup/page.tsx, auth/callback/route.ts
src/app/(app)/layout.tsx                   app shell + nav
src/app/(app)/dashboard/page.tsx
src/app/(app)/cosplays/page.tsx, new/page.tsx, [id]/page.tsx
src/app/(app)/events/page.tsx, [id]/page.tsx
src/app/(app)/settings/page.tsx
src/components/ui/*                        Button, Card, Input, Modal, Toast, Tooltip, ProgressRing, BudgetBar
src/components/cosplay/*                   CosplayCard, CosplayBubble, CosplayGrid, ListControls, CosplayForm, CoverUpload, ItemList, ItemRow, ModeToggle, AddItemForm, TaskChecklist, TimeTracker, CosplayHeader, EventChips
src/components/events/*                    EventCard, EventForm, AssignCosplays
src/components/fun/*                       celebrate.ts (confetti), LevelBadge, BadgeShelf, CelebrationProvider
tests/fixtures/price/*.html
```

---

### Task 1: Scaffold, theme and test runner

**Files:**
- Create: project via `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm` (run in repo root; keep existing `docs/`), `vitest.config.ts`, `.env.example`, `src/lib/domain/sanity.test.ts`
- Modify: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `package.json`, `.gitignore`

**Interfaces:**
- Produces: `npm test` (vitest run), `npm run dev`, `npm run build`; Tailwind theme tokens `--color-candy` (pink #ff8fc7), `--color-lilac` (#b8a4ff), `--color-mint` (#8fe3c8), `--color-sky` (#8fd3ff), `--color-butter` (#ffe08f), `--color-ink` (#3b2f5c); CSS classes `.sticker` (rounded-3xl card, white bg, 2px ink/10 border, soft drop shadow, slight hover tilt) and `.font-display` (Fredoka).

- [ ] **Step 1:** Run create-next-app with the flags above. If it refuses because the folder isn't empty, scaffold into a temp subfolder and move the files up.
- [ ] **Step 2:** Install: `npm i @supabase/supabase-js @supabase/ssr cheerio canvas-confetti lucide-react` and `npm i -D vitest @types/canvas-confetti @electric-sql/pglite`. Add scripts `"test": "vitest run"`, `"test:watch": "vitest"`. `vitest.config.ts`: node environment, `@` alias to `src`.
- [ ] **Step 3:** Write `src/lib/domain/sanity.test.ts` with `expect(1 + 1).toBe(2)`; run `npm test` → 1 passing.
- [ ] **Step 4:** Theme: fonts via `next/font/google` (Fredoka, Nunito), tokens and `.sticker` in `globals.css`, page background a soft pastel gradient with a faint sparkle pattern. `src/app/page.tsx` becomes a cute landing page ("Cosplanner — plan it, build it, wear it ✨") with Log in / Sign up buttons.
- [ ] **Step 5:** `.env.example` with the two vars; ensure `.env*.local` is gitignored.
- [ ] **Step 6:** Run `npm run build` → succeeds. Commit `chore: scaffold Next.js app with theme and vitest`.

### Task 2: Database migrations

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `0002_storage.sql`, `0003_user_stats.sql`, `tests/migrations/stubs.sql`, `tests/migrations/migrations.test.ts`

**Interfaces:**
- Produces tables (all with `id uuid primary key default gen_random_uuid()` unless noted, `user_id uuid not null references auth.users on delete cascade`, `created_at timestamptz default now()`):
  - `profiles(id uuid pk references auth.users on delete cascade, display_name text, avatar_url text, currency text not null default 'USD', created_at)`; trigger `on_auth_user_created` → `handle_new_user()` (security definer) inserts profile with `display_name` from `raw_user_meta_data->>'display_name'`.
  - `cosplays(character_name text not null, series text, variant text, cover_image_path text, notes text, status text not null default 'planning' check in ('planning','in_progress','completed'), is_favourite bool not null default false, is_archived bool not null default false, budget numeric(10,2), started_at date, finished_at date, deadline date, color text, updated_at timestamptz default now())` + `updated_at` trigger.
  - `items(cosplay_id uuid not null references cosplays on delete cascade, name text not null, mode text not null default 'buy' check in ('buy','make'), category text not null default 'other' check in ('clothing','armor','props','wig','makeup','accessories','shoes','materials','other'), url text, store text, image_url text, price numeric(10,2), quantity int not null default 1 check (quantity > 0), status text not null default 'todo' check in ('todo','in_progress','done'), notes text, position int not null default 0, done_at timestamptz)`.
  - `tasks(cosplay_id … cascade, title text not null, is_done bool not null default false, done_at timestamptz, due_date date, position int not null default 0)`.
  - `time_logs(cosplay_id … cascade, minutes int not null check (minutes > 0), note text, logged_on date not null default current_date)`.
  - `events(name text not null, location text, start_date date not null, end_date date, url text, notes text)`.
  - `cosplay_events(cosplay_id … cascade, event_id uuid references events on delete cascade, user_id, planned_day date, primary key (cosplay_id, event_id))`.
  - Indexes on every `cosplay_id`, `event_id`, `user_id`.
  - Storage bucket `cosplay-covers` (public read); insert/update/delete allowed only when `(storage.foldername(name))[1] = auth.uid()::text`.
  - View `user_stats` with `security_invoker = true`, one row per profile: `user_id, buy_items_done int, make_items_done int, tasks_done int, minutes_logged int, max_minutes_one_cosplay int, cosplays_started int (started_at not null), cosplays_completed int (status='completed'), linked_items int (url not null), con_ready_events int` — events with ≥1 assigned cosplay where every assigned cosplay has `finished_at <= events.start_date`. All counts `coalesce(…, 0)`.

- [ ] **Step 1: Write the failing test** `tests/migrations/migrations.test.ts`: create a PGlite instance, run `stubs.sql` (creates schemas `auth`, `storage`; `auth.users(id uuid pk, raw_user_meta_data jsonb)`; `auth.uid()` returning `current_setting('test.uid', true)::uuid`; `storage.buckets(id text pk, name text, public bool)`; `storage.objects(bucket_id text, name text)`; `storage.foldername(text) returns text[]` splitting on `/`; roles `authenticated`, `anon` if missing), then each migration in order — twice (re-runnable). Tests:
  - `it('creates a profile when a user signs up')` — insert into `auth.users` with `{"display_name":"Rin"}` → `profiles` row with `display_name='Rin'`, `currency='USD'`.
  - `it('computes user_stats')` — seed one user: 2 cosplays (one completed with `finished_at='2027-01-01'`, started), items: buy done, make done, make todo with url; 1 done task; time logs 30 + 20 minutes on one cosplay; event starting `2027-02-01` linked to the completed cosplay. Expect `buy_items_done=1, make_items_done=1, tasks_done=1, minutes_logged=50, max_minutes_one_cosplay=50, cosplays_started=1, cosplays_completed=1, linked_items=1, con_ready_events=1`.
  - `it('returns zeros for a user with no data')`.
  - `it('cascades deletes')` — deleting a cosplay removes its items, tasks, time_logs and cosplay_events rows.
- [ ] **Step 2:** `npm test -- migrations` → FAIL (files missing).
- [ ] **Step 3:** Write the three migrations to the spec above. RLS: `alter table … enable row level security`; one `for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())` policy per table. Grant select on `user_stats` to `authenticated`. Keep Supabase-only statements (`insert into storage.buckets`, storage policies, `grant`) valid against the stubs.
- [ ] **Step 4:** `npm test -- migrations` → PASS.
- [ ] **Step 5:** Commit `feat: add database migrations with RLS and user_stats view`.

### Task 3: Domain types and progress/money/time helpers

**Files:**
- Create: `src/lib/domain/types.ts`, `src/lib/domain/progress.ts`, `src/lib/domain/progress.test.ts`

**Interfaces:**
- Produces (`types.ts`): `CosplayStatus`, `ItemMode`, `ItemStatus`, `ItemCategory`, `Cosplay`, `Item`, `Task`, `TimeLog`, `ConEvent`, `CosplayEventLink`, `Profile`, `UserStats` — fields exactly match Task 2 columns (dates as `string` `YYYY-MM-DD`, numerics as `number | null`). `CosplaySummary = Cosplay & { items: Pick<Item,'price'|'quantity'|'status'>[]; time_logs: Pick<TimeLog,'minutes'>[]; event_ids: string[] }`. `ITEM_STATUS_LABELS: Record<ItemMode, Record<ItemStatus,string>>`. `ITEM_CATEGORIES: { value: ItemCategory; label: string; emoji: string }[]`.
- Produces (`progress.ts`): `itemCost(i): number`, `spent(items): number`, `estimatedTotal(items): number`, `progressPercent(items, status: CosplayStatus): number`, `budgetRemaining(budget: number|null, spent: number): number|null`, `minutesSpent(logs): number`, `formatMinutes(m: number): string` ("0m", "45m", "2h", "2h 15m"), `todayLocal(now?: Date): string`, `daysUntil(date: string, now?: Date): number` (calendar days, local), `formatMoney(amount: number, currency: string): string` (Intl), `nextItemStatus(s: ItemStatus): ItemStatus` (todo→in_progress→done→todo).

- [ ] **Step 1: Write failing tests:**
```ts
expect(itemCost({ price: null, quantity: 2, status: 'done' })).toBe(0)
expect(itemCost({ price: 4.5, quantity: null as any, status: 'done' })).toBe(4.5)
const items = [{price:10,quantity:2,status:'done'},{price:5,quantity:1,status:'in_progress'},{price:100,quantity:1,status:'todo'},{price:null,quantity:1,status:'done'}]
expect(spent(items)).toBe(25); expect(estimatedTotal(items)).toBe(125)
expect(progressPercent(items, 'in_progress')).toBe(50)
expect(progressPercent([], 'planning')).toBe(0)
expect(progressPercent([{price:1,quantity:1,status:'todo'}], 'completed')).toBe(100)
expect(progressPercent([d, t, t], 'in_progress')).toBe(33)
expect(budgetRemaining(null, 25)).toBeNull(); expect(budgetRemaining(20, 25)).toBe(-5)
expect(formatMinutes(0)).toBe('0m'); expect(formatMinutes(135)).toBe('2h 15m'); expect(formatMinutes(120)).toBe('2h')
expect(todayLocal(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31')
expect(daysUntil('2027-01-02', new Date(2026, 11, 31, 23, 0))).toBe(2)
expect(daysUntil('2026-12-30', new Date(2026, 11, 31, 9))).toBe(-1)
expect(nextItemStatus('done')).toBe('todo')
```
- [ ] **Step 2:** `npm test -- progress` → FAIL.
- [ ] **Step 3:** Implement. Round money sums to cents (`Math.round(x*100)/100`).
- [ ] **Step 4:** `npm test -- progress` → PASS. Delete `sanity.test.ts`.
- [ ] **Step 5:** Commit `feat: add domain types and progress helpers`.

### Task 4: Sorting and filtering

**Files:**
- Create: `src/lib/domain/sort-filter.ts`, `src/lib/domain/sort-filter.test.ts`

**Interfaces:**
- Consumes: `CosplaySummary`, `progressPercent`, `spent`, `budgetRemaining`, `minutesSpent`.
- Produces: `type Tab = 'all'|'in_progress'|'planning'|'completed'|'archived'|'favourites'`; `type SortKey = 'updated'|'progress'|'time'|'spent'|'remaining'|'deadline'|'started'|'name'|'created'`; `type SortDir = 'asc'|'desc'`; `interface ListFilters { tab: Tab; search: string; series: string|null; eventId: string|null; overBudgetOnly: boolean }`; `DEFAULT_FILTERS: ListFilters`; `SORT_OPTIONS: { key: SortKey; label: string }[]`; `defaultDirection(key): SortDir` (name, deadline → asc; others desc); `filterCosplays(list, f): CosplaySummary[]`; `sortCosplays(list, key, dir): CosplaySummary[]` (returns new array; nulls last in both directions; ties broken by name asc); `tabCounts(list): Record<Tab, number>`; `seriesOptions(list): string[]` (unique, sorted, case-insensitive).

- [ ] **Step 1: Write failing tests** with fixtures A (planning, fav, deadline 2027-03-01, budget 100, spent 120), B (in_progress, no deadline, no budget), C (completed), D (in_progress, archived, fav):
  - `filterCosplays(all, {...DEFAULT_FILTERS, tab:'all'})` → A,B,C (no D); `'archived'` → D; `'favourites'` → A only; `'in_progress'` → B.
  - search `"rin"` matches character_name or series case-insensitively.
  - `eventId` keeps only cosplays whose `event_ids` include it; `overBudgetOnly` → A only.
  - `sortCosplays([A,B,C], 'deadline', 'asc')` and `'desc'` both end with B (null last).
  - `sortCosplays(..., 'remaining', 'asc')` → nulls (no budget) last.
  - `sortCosplays(..., 'name', 'asc')` is case-insensitive.
  - `tabCounts` → `{ all:3, in_progress:1, planning:1, completed:1, archived:1, favourites:1 }`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: add cosplay sorting and filtering`.

### Task 5: Gamification

**Files:**
- Create: `src/lib/domain/gamification.ts`, `src/lib/domain/gamification.test.ts`

**Interfaces:**
- Consumes: `UserStats`.
- Produces: `computeXp(s): number`; `LEVELS: { min: number; title: string; emoji: string }[]` = 0 Thread Apprentice 🧵, 100 Glue Gun Gremlin 🔥, 300 Foam Sorcerer 🪄, 700 Wig Wizard 💇, 1500 Armor Artisan 🛡️, 3000 Legendary Crafter 👑; `interface LevelInfo { level: number /*1-based*/; title: string; emoji: string; xp: number; currentMin: number; nextMin: number|null; fraction: number /*0..1, 1 at max*/ }`; `levelFor(xp): LevelInfo`; `interface BadgeDef { code: string; name: string; description: string; emoji: string; earned: (s: UserStats) => boolean }`; `BADGES`: first_stitch (make_items_done ≥ 1), first_haul (buy_items_done ≥ 1), finisher (cosplays_completed ≥ 1), triple_threat (cosplays_completed ≥ 3), con_ready (con_ready_events ≥ 1), bargain_hunter (linked_items ≥ 10), marathon (max_minutes_one_cosplay ≥ 600), checklist_champ (tasks_done ≥ 25); `earnedBadges(s): BadgeDef[]`; `newlyEarned(before, after): { badges: BadgeDef[]; levelUp: LevelInfo | null }`; `EMPTY_STATS: UserStats`.

- [ ] **Step 1: Write failing tests:**
  - `computeXp({...EMPTY_STATS, buy_items_done:2, make_items_done:1, tasks_done:3, minutes_logged:44, cosplays_started:1, cosplays_completed:1})` → `20+15+9+2+20+100 = 166`.
  - `levelFor(0)` → level 1 Thread Apprentice, fraction 0; `levelFor(166)` → level 2, fraction `(166-100)/200`; `levelFor(5000)` → level 6, nextMin null, fraction 1.
  - `earnedBadges` for a stats row with make_items_done 1 and linked_items 10 → codes `['first_stitch','bargain_hunter']`.
  - `newlyEarned(EMPTY_STATS, {...EMPTY_STATS, cosplays_completed:1, cosplays_started:1})` → badges `['finisher']`, levelUp level 2 (120 XP).
  - `newlyEarned(x, x)` → no badges, levelUp null; and going down never reports a level-up.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: add XP, levels and badges`.

### Task 6: Price fetcher

**Files:**
- Create: `src/lib/price/safe-url.ts`, `src/lib/price/extract.ts`, `src/lib/price/fetch-page.ts`, `src/app/api/price/route.ts`, `src/lib/price/*.test.ts`, `tests/fixtures/price/{jsonld-product.html, jsonld-graph.html, jsonld-aggregate.html, meta-tags.html, itemprop.html, amazon.html, amazon-captcha.html, no-price.html, broken-jsonld.html}`

**Interfaces:**
- Produces:
  - `safe-url.ts`: `validateFetchUrl(raw: string): URL | null` (http/https only, no credentials, hostname not `localhost`/`*.localhost`/`*.local`/`*.internal`, literal IPs must pass `isPrivateAddress`), `isPrivateAddress(ip: string): boolean` (IPv4 0/8, 10/8, 127/8, 169.254/16, 172.16/12, 192.168/16, 100.64/10, 224/4+; IPv6 ::, ::1, fc00::/7, fe80::/10, IPv4-mapped privates).
  - `extract.ts`: `type PriceResult = { ok: true; price: number; currency: string|null; title: string|null; image: string|null; store: string } | { ok: false; reason: 'invalid_url'|'blocked'|'fetch_failed'|'timeout'|'no_price'; title?: string|null; image?: string|null; store?: string }`; `parsePriceString(s: string): number|null`; `extractPrice(html: string, pageUrl: string): PriceResult` (order: JSON-LD Product/Offer/AggregateOffer incl. `@graph` and arrays → `product:price:amount`/`og:price:amount` meta + `…:currency` → `itemprop="price"` (content attr or text) → Amazon `#corePrice_feature_div .a-offscreen`, `.a-price .a-offscreen`, `#priceblock_ourprice`; title from JSON-LD name → `og:title` → `<title>`; image from JSON-LD → `og:image`; captcha/robot-check markers (`/errors/validateCaptcha`, "Enter the characters you see below", "Robot Check") → `{ok:false, reason:'blocked'}`); `parseShopifyProductJson(json: unknown): number|null` (`price` in cents → dollars); `storeFromUrl(url: string): string` (hostname without `www.`; known names: amazon.* → "Amazon", etsy.com → "Etsy", aliexpress.* → "AliExpress", ebay.* → "eBay", temu.com → "Temu").
  - `fetch-page.ts`: `fetchPage(url: URL): Promise<{ ok: true; html: string; finalUrl: URL } | { ok: false; reason: 'invalid_url'|'fetch_failed'|'timeout' }>` — resolve DNS (`dns.promises.lookup(host, {all:true})`) and reject if any address is private; `redirect: 'manual'`, follow ≤ 3 redirects re-validating each; 8s total timeout (AbortController); browser-like `User-Agent` and `Accept-Language: en-US`; stop reading after 3 MB.
  - Route `POST /api/price` body `{ url: string }` → JSON `PriceResult`; 401 `{ ok:false, reason:'unauthorized' }` without a Supabase user; if extraction gives `no_price` and the HTML contains `Shopify`, try `fetchPage(new URL(finalUrl.origin + finalUrl.pathname + '.js'))` → `parseShopifyProductJson`. Never throws: any exception → `{ ok:false, reason:'fetch_failed' }`.

- [ ] **Step 1: Write failing tests** (`safe-url.test.ts`, `extract.test.ts`):
  - `validateFetchUrl` returns null for `http://localhost:3000`, `http://127.0.0.1`, `http://192.168.1.5/x`, `http://10.0.0.1`, `http://169.254.169.254/latest`, `http://[::1]/`, `file:///C:/x`, `ftp://a.com`, `not a url`, `http://user:pw@example.com`; returns URL for `https://www.amazon.com/dp/B000`.
  - `isPrivateAddress('172.20.1.1')` true, `('172.32.0.1')` false, `('::ffff:127.0.0.1')` true, `('8.8.8.8')` false.
  - `parsePriceString('$1,299.99')` → 1299.99; `'€12,50'` → 12.5; `'1.299,00 €'` → 1299; `'CA$ 45'` → 45; `'free'` → null.
  - `extractPrice` on each fixture: jsonld-product → `{ ok:true, price:24.99, currency:'USD', title:'Foam Sword', image:'https://…' }`; jsonld-graph and jsonld-aggregate (lowPrice 9.5) → correct price; meta-tags → 12 'GBP'; itemprop → 7.25; amazon → 19.99 with store "Amazon"; amazon-captcha → `{ ok:false, reason:'blocked' }`; no-price → `{ ok:false, reason:'no_price', title:<page title> }`; broken-jsonld (invalid JSON in script, price in meta) → meta price, no throw.
  - `parseShopifyProductJson({ price: 4599 })` → 45.99; `({})` → null.
  - `storeFromUrl('https://www.etsy.com/listing/1')` → 'Etsy'; `('https://shop.example.co/p')` → 'shop.example.co'.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `safe-url.ts`, `extract.ts` (cheerio), `fetch-page.ts`, route. **Step 4:** Run → PASS; `npm run build` passes.
- [ ] **Step 5:** Commit `feat: add link price fetcher`.

### Task 7: Supabase clients, auth and app shell

**Files:**
- Create: `src/lib/supabase/client.ts`, `server.ts`, `proxy.ts`, `src/proxy.ts` (use `src/middleware.ts` + `middleware` export name if the installed Next.js is < 16), `src/app/(auth)/login/page.tsx`, `src/app/(auth)/signup/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/(auth)/actions.ts`, `src/app/(app)/layout.tsx`, `src/components/ui/{Button,Card,Input,Modal,Toast,Tooltip,ProgressRing,BudgetBar}.tsx`, `src/lib/data/profile.ts`, `src/lib/data/stats.ts`

**Interfaces:**
- Produces: `createClient()` (browser) from `client.ts`; `async createClient()` (server, cookies) from `server.ts`; `updateSession(request)` from `proxy.ts` — refreshes session, redirects unauthenticated requests for `/dashboard`, `/cosplays`, `/events`, `/settings` to `/login?next=…`, and logged-in users on `/login`/`/signup` to `/dashboard`. Server actions `signUp(formData)` (email, password ≥ 8, display_name → `options.data.display_name`), `signIn(formData)`, `signOut()`. `getProfile(sb): Promise<Profile>`, `updateProfile(sb, patch: Partial<Pick<Profile,'display_name'|'currency'>>)`, `getUserStats(sb): Promise<UserStats>` (EMPTY_STATS fallback). UI primitives: `<ProgressRing value={0-100} size={number} stroke={number} color?>{children}</ProgressRing>`, `<BudgetBar spent budget currency />` (turns candy-red over budget), `<Tooltip label>` (shows on hover **and** focus), `useToast()` → `toast({ title, emoji? })`.
- App shell: top bar with logo "Cosplanner ✨", nav (Dashboard, Cosplays, Events, Settings), level chip (`levelFor(computeXp(stats))`), sign-out; bottom tab bar on mobile.

- [ ] **Step 1:** Implement clients and proxy per current `@supabase/ssr` docs (getAll/setAll cookies, `supabase.auth.getUser()` in proxy).
- [ ] **Step 2:** Auth pages: playful cards, inline error messages from Supabase (e.g. "Invalid login credentials"), signup redirects to `/dashboard` when a session is returned, otherwise shows "Check your email ✉️". Callback route exchanges `code` for a session and redirects to `next` or `/dashboard`.
- [ ] **Step 3:** App shell layout + UI primitives.
- [ ] **Step 4:** Verify: `npm run build` passes; `npm test` still passes. With `.env.local` present (if the user has provided it), `npm run dev` → sign up, land on `/dashboard` placeholder, sign out, `/dashboard` redirects to `/login`.
- [ ] **Step 5:** Commit `feat: add auth, supabase clients and app shell`.

### Task 8: Cosplay list, creation and views

**Files:**
- Create: `src/lib/data/cosplays.ts`, `src/lib/data/storage.ts`, `src/app/(app)/cosplays/page.tsx`, `src/app/(app)/cosplays/new/page.tsx`, `src/components/cosplay/{CosplayForm,CoverUpload,CosplayCard,CosplayBubble,CosplayGrid,ListControls}.tsx`

**Interfaces:**
- Consumes: Tasks 3–5, 7.
- Produces: `listCosplaySummaries(sb): Promise<CosplaySummary[]>` (select `*, items(price,quantity,status), time_logs(minutes), cosplay_events(event_id)` mapped to `event_ids`); `getCosplay(sb, id)`; `createCosplay(sb, input: CosplayInput): Promise<Cosplay>`; `updateCosplay(sb, id, patch: Partial<CosplayInput & Pick<Cosplay,'status'|'is_favourite'|'is_archived'|'started_at'|'finished_at'|'cover_image_path'>>)`; `deleteCosplay(sb, id)`; `CosplayInput = { character_name; series; variant; notes; budget; deadline; color }`. `uploadCover(sb, userId, cosplayId, file: File): Promise<string>` (path `<userId>/<cosplayId>-<timestamp>.<ext>`, ≤ 5 MB, images only, removes the previous file), `coverUrl(sb, path: string|null): string|null` (public URL; null → component shows a pastel gradient with the character's initial).
- List page (client component holding state): `ListControls` = tab pills with counts, search box, sort dropdown + direction toggle, series and event dropdowns, "Over budget" toggle, **view toggle Cards / Bubbles** (persisted in `localStorage['cosplanner.view']`). Filters + sort applied in both views.
  - `CosplayCard`: cover image, character name, series/variant, status pill, favourite heart (toggles inline), `ProgressRing`, `BudgetBar`, time spent, deadline chip (`daysUntil`; red when < 14 days).
  - `CosplayBubble`: 72px circular cover inside a `ProgressRing`, `Tooltip` with "Character (Series) · 45%", link to detail, focusable; small heart dot if favourite.
- Empty state: friendly illustration-style emoji block "No cosplays yet — who are you becoming next? ✨" + New cosplay button.
- New page: `CosplayForm` (character name required, series, variant, budget, deadline, accent color swatches, notes, cover upload with preview) → create, upload cover, redirect to detail.

- [ ] **Step 1:** Implement data functions and components.
- [ ] **Step 2:** Verify: `npm run build`, `npm test` pass. Manual (if env present): create 3 cosplays with covers; switch tabs/sort/view; hover a bubble shows name; tab-focus a bubble shows tooltip.
- [ ] **Step 3:** Commit `feat: add cosplay list with cards and bubbles views`.

### Task 9: Cosplay detail — items, tasks, time, lifecycle

**Files:**
- Create: `src/lib/data/{items,tasks,time-logs}.ts`, `src/app/(app)/cosplays/[id]/page.tsx`, `src/components/cosplay/{CosplayHeader,ItemList,ItemRow,ModeToggle,AddItemForm,TaskChecklist,TimeTracker,EventChips}.tsx`, `src/components/fun/{celebrate.ts,CelebrationProvider.tsx}`

**Interfaces:**
- Produces: `listItems(sb, cosplayId)`, `createItem(sb, input: ItemInput)`, `updateItem(sb, id, patch)`, `deleteItem(sb, id)` where `ItemInput = { cosplay_id; name; mode; category; url; store; image_url; price; quantity; notes }` (setting `status='done'` also sets `done_at=now()`, other statuses clear it); `listTasks/createTask/updateTask/deleteTask` (same done_at rule); `listTimeLogs/createTimeLog(sb, { cosplay_id, minutes, note, logged_on })/deleteTimeLog`. `celebrate(kind: 'small'|'big')` (canvas-confetti; big = multi-burst pastel). `CelebrationProvider` exposes `useCelebrate()` → `afterChange()` which re-fetches `getUserStats`, runs `newlyEarned(before, after)`, and toasts "Level up! Foam Sorcerer 🪄" / "Badge unlocked: Finisher 🏁".
- `CosplayHeader`: big cover (click to change), name, series, status pill, buttons by state — planning: "Start cosplay ✂️" (sets `started_at=todayLocal()`, status in_progress, small celebration); in_progress: "Mark complete 🎉" (`finished_at=todayLocal()`, status completed, big celebration); completed: "Reopen"; always: favourite, archive/unarchive, edit (CosplayForm in Modal, also allows editing started_at/finished_at), delete (confirm). Stats row: progress ring, spent vs budget, estimated total, time spent, deadline countdown.
- `ItemList`: grouped by category, each `ItemRow` shows thumbnail/emoji, name, `ModeToggle` (pill switch "🛒 Buy | 🪡 Make", toggling updates `mode` immediately), status button cycling `nextItemStatus` with mode-specific label, price × qty, link icon, edit/delete. Marking done → small celebration + XP toast.
- `AddItemForm`: mode toggle, name, category, quantity, price, URL field with "Fetch price ✨" button → `POST /api/price`; on ok pre-fills name (if empty), price, store, image; if returned currency ≠ profile currency show "This shop listed GBP 12.00 — enter the price in USD" and leave price editable; on failure show friendly reason ("Amazon didn't let us peek 🙈 — type the price in") and keep the form usable.
- `TaskChecklist`: titled "Before you wear it" — add/check/delete reminders, optional due date, "x of y done" counter.
- `TimeTracker`: start/stop timer persisted in `localStorage['cosplanner.timer']` as `{ cosplayId, startedAt }` (survives reload; one timer at a time, warn if another cosplay's timer is running); stop → createTimeLog with rounded-up minutes (min 1); manual "Log time" (hours + minutes + note); list of recent logs with delete.
- `EventChips`: events this cosplay is assigned to, with add/remove (uses Task 10 data functions; build `src/lib/data/events.ts` here if Task 10 hasn't).

- [ ] **Step 1:** Implement data functions; **Step 2:** components and page.
- [ ] **Step 3:** Verify: build + tests pass. Manual: add buy item via link fetch (try an Etsy or Shopify link and an Amazon link), toggle an item Buy↔Make and confirm status label changes but status stays, cycle to done → confetti and progress updates; add/check tasks and confirm progress unchanged; timer start/reload/stop logs time; Start and Mark complete stamp today's date.
- [ ] **Step 4:** Commit `feat: add cosplay detail with items, tasks and time tracking`.

### Task 10: Events

**Files:**
- Create: `src/lib/data/events.ts`, `src/app/(app)/events/page.tsx`, `src/app/(app)/events/[id]/page.tsx`, `src/components/events/{EventCard,EventForm,AssignCosplays}.tsx`

**Interfaces:**
- Produces: `listEvents(sb)` (with `cosplay_events(cosplay_id)`), `getEvent(sb, id)`, `createEvent(sb, input: EventInput)`, `updateEvent`, `deleteEvent`, `assignCosplay(sb, eventId, cosplayId, plannedDay?: string|null)`, `unassignCosplay(sb, eventId, cosplayId)`; `EventInput = { name; location; start_date; end_date; url; notes }`.
- Events page: "Upcoming" (start_date ≥ today, soonest first) and "Past" sections; `EventCard` shows name, dates, location, countdown ("in 12 days" / "today! 🎉" / "3 days ago"), row of assigned cosplay bubbles, readiness "2 of 3 ready" (ready = status completed).
- Event detail: header with countdown, edit/delete; assigned cosplays as `CosplayCard`s with optional planned day; `AssignCosplays` modal listing non-archived cosplays with checkboxes. Removing from an event never deletes the cosplay.

- [ ] **Step 1:** Implement. **Step 2:** Verify build + tests; manual: create event, assign 2 cosplays, confirm both still on Cosplays list, filter cosplays list by that event, unassign.
- [ ] **Step 3:** Commit `feat: add events with cosplay assignment`.

### Task 11: Dashboard and settings

**Files:**
- Create: `src/app/(app)/dashboard/page.tsx`, `src/app/(app)/settings/page.tsx`, `src/components/fun/{LevelBadge,BadgeShelf}.tsx`, `src/lib/data/activity.ts`

**Interfaces:**
- Produces: `getRecentActivity(sb, limit = 8): Promise<ActivityEntry[]>` where `ActivityEntry = { kind: 'item_done'|'task_done'|'time_logged'|'cosplay_started'|'cosplay_completed'; label: string; cosplayId: string; at: string }` (merged from items/tasks `done_at`, time_logs `created_at`, cosplays started_at/finished_at, newest first).
- Dashboard: greeting "Hey {display_name}! ✨" with a rotating encouraging line; `LevelBadge` (emoji, title, XP bar to next level); stat tiles (in progress, completed, total spent, hours logged); "Next up" upcoming events (max 3) with countdown and readiness; "On the workbench" in-progress cosplays as bubbles sorted by deadline; recent activity feed; `BadgeShelf` (earned in color, locked greyed with description).
- Settings: display name, currency (USD, CAD, EUR, GBP, AUD, JPY, NZD, MXN), sign out.

- [ ] **Step 1:** Implement. **Step 2:** Verify build + tests; manual: dashboard reflects work done in Task 9 walkthrough; change currency → amounts reformat everywhere.
- [ ] **Step 3:** Commit `feat: add dashboard, badges and settings`.

### Task 12: README, setup guide and final check

**Files:**
- Create: `README.md`

- [ ] **Step 1:** README: what Cosplanner is; prerequisites; Supabase setup (create project, Auth → Providers → Email → turn off "Confirm email", Auth → URL configuration Site URL `http://localhost:3000`, run `0001`→`0003` in SQL editor, copy Project URL + anon key into `.env.local`); `npm install`, `npm run dev`, `npm test`; a manual test walkthrough; known limits (Amazon often blocks price fetching; covers bucket is public-read).
- [ ] **Step 2:** Run `npm test`, `npm run lint`, `npm run build` → all pass. Fix anything failing.
- [ ] **Step 3:** Commit `docs: add README with setup and testing guide`.
