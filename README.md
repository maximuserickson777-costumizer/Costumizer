# 🧵✨ Cosplanner

A whimsical, multi-user planner for tracking cosplay builds. Start a cosplay, add a cover picture, list the **items** you need to buy or make, tick off **tasks**, watch your budget and progress, log time, and assign costumes to upcoming **events**. Finishing things earns XP, levels, badges and confetti. 🎉

## What's inside

- **Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Vitest
- **Folder map**
  - `src/app` – pages and routes (`/`, `/login`, `/signup`, `/dashboard`, `/cosplays`, `/cosplays/new`, `/cosplays/[id]`, `/events`, `/events/[id]`, `/settings`, `/api/price`, `/auth/callback`)
  - `src/components` – UI (cosplay, events, fun/confetti, shared ui)
  - `src/lib/domain` – **pure logic** (progress, sort/filter, events readiness, XP/levels/badges). No framework or database code, so a future iOS/Android app can reuse it.
  - `src/lib/data` – Supabase queries/mutations
  - `src/lib/price` – link price fetcher (safe-URL checks, page fetch, price extraction)
  - `src/lib/supabase` – browser/server clients and auth route protection
  - `supabase/migrations` – SQL to paste into the Supabase SQL Editor

## Prerequisites

- Node 20+ (developed on Node 24) and npm
- A free [Supabase](https://supabase.com) project

## 1. Set up Supabase

1. Create (or open) your Supabase project.
2. **SQL Editor** → run these files, in order, by pasting their contents (each is safe to re-run):
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_storage.sql`
   3. `supabase/migrations/0003_user_stats.sql`
   4. `supabase/migrations/0004_preferences.sql` (**new — run this in the SQL editor** for the quick-setup preferences)
3. **Authentication → Sign In / Providers → Email** → turn **off** "Confirm email" (for testing, so sign-ups log in immediately).
4. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: add `http://localhost:3000/auth/callback`
5. Copy the **Project URL** (**Project Settings → Data API**, or the **Connect** button at the top of the dashboard) and the **publishable key** (**Project Settings → API Keys**).

> ⚠️ Never put the secret / `service_role` key in this app. Only the URL and publishable key are needed; row-level security protects each user's data.

## 2. Run it

```bash
npm install
cp .env.example .env.local     # on Windows PowerShell: copy .env.example .env.local
```

Edit `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxx
```

```bash
npm run dev      # http://localhost:3000
npm test         # unit tests
npm run lint
npm run build    # production build check
```

## 3. Manual test walkthrough

1. **Accounts & isolation** – Sign up at `/signup`. Open a second browser (or incognito) and sign up a second account. Data you create in one must never appear in the other.
1b. **Quick setup** – Right after sign-up you'll go through a quick setup step (currency and other preferences). **Cosplays** is the home page, with the **Dashboard** as a tab in the top navigation.
2. **Create a cosplay** – `/cosplays/new`: Character name, Series, Variant, accent colour and a cover image (up to **10 MB**). There is no budget or deadline on the create form; both are optional and editable later via **Edit**.
3. **Cards / Bubbles** – On `/cosplays`, toggle between Cards (full names + pictures) and Bubbles (small circles; hover shows the cosplay name).
4. **Tabs, sort, filters** – Try the status tabs (Ideas 💡, in progress, completed, archived, ⭐ favourites), sorting (progress, time spent, budget, …) and filters.
5. **Items** – Add items. When you add the **first** item to a cosplay with no budget, a prompt offers to set one (optional; there's also a **Set a budget** button in the stats row). Flip the **Buy / Make** toggle back and forth (status is kept). Cycle an item's status and watch progress update; completing things fires confetti.
6. **Price from a link** – Paste a product link and fetch the price. Etsy/Shopify-style pages usually work. Amazon often blocks fetching, so type the price manually. If the page's currency differs from yours you'll see a mismatch message.
7. **Tasks** – Add maintenance/wear-day tasks and tick them. They are a checklist only and **do not change progress**.
8. **Timer** – Start the timer, reload the page (it keeps running), stop it. Also add a manual time log.
9. **Dates** – Press **Start** and **Mark complete** to stamp the start/end dates.
10. **Favourite / archive** – Favourites are a little star ☆/⭐. Toggle both and confirm the tabs update.
11. **Events** – `/events`: create an event, assign cosplays to it, check the readiness summary on the event page, and filter the cosplay list by event. Assigned cosplays stay in the master list.
12. **Dashboard** – `/dashboard`: level, XP, badges and recent activity should reflect what you did.
13. **Settings** – `/settings`: change your currency and confirm budgets/prices display accordingly.

## Known limits

- Amazon (and some other shops) often block automated price fetching – enter the price by hand.
- Cover images are publicly viewable by anyone who has the exact URL.
- Email confirmation is off for testing; turn it on before sharing widely.
- No social features yet (sharing, following, etc.).
- Data lives in your Supabase cloud project, not on your machine.
