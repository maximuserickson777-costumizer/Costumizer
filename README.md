# 🧵✨ Cosplanner

A whimsical, multi-user planner for tracking cosplay builds. Start a cosplay, add a cover picture, list the **elements** you need to buy or make, tick off **tasks**, watch your budget and progress, log time, and assign costumes to upcoming **events**. Finishing things earns XP, levels, badges and confetti. 🎉

## What's inside

- **Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Vitest
- **Folder map**
  - `src/app` – pages and routes (`/`, `/login`, `/signup`, `/welcome` (first-run quick setup), `/dashboard`, `/cosplays`, `/cosplays/new`, `/cosplays/[id]`, `/events`, `/events/[id]`, `/settings`, `/api/price`, `/auth/callback`)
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
   4. `supabase/migrations/0004_preferences.sql` (**required for quick setup to save** — run it in the SQL editor; an existing account will see the quick setup once after you run it)
   5. `supabase/migrations/0005_steps_and_order.sql` (**required for element steps and category ordering**)
3. **Authentication → Sign In / Providers → Email** → turn **off** "Confirm email" (for testing, so sign-ups log in immediately).
4. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: add `http://localhost:3000/auth/callback`
5. Copy the **Project URL** (**Project Settings → Data API**, or the **Connect** button at the top of the dashboard) and the **publishable key** (**Project Settings → API Keys**).

> ⚠️ Never put the secret / `service_role` key in this app. Only the URL and publishable key are needed; row-level security protects each user's data.

## 2. Run it

> Pulled new changes? Run `npm install` again first (new @dnd-kit dependencies).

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
2. **Quick setup** – Right after sign-up you'll go through a quick setup step (currency and other preferences). **Cosplays** is the home page, with the **Dashboard** as a tab in the top navigation.
3. **Create a cosplay** – `/cosplays/new`: Character name, Series, Variant, accent colour and a cover image (up to **10 MB**). There is no budget or deadline on the create form; both are optional and editable later via **Edit**.
4. **Cards / Icons** – On `/cosplays`, toggle between Cards (full names + pictures, progress front and centre) and Icons (small circles; hover shows name, progress and days left).
5. **Chips, sort, filters** – Status chips (Ideas 💡, in progress, completed, archived, ⭐ favourites) are multi-select; click several at once. Sort chips are multi-select too: the badge shows the order, the arrow flips direction, **Reset** restores the default (Progress). Your choices are remembered.
6. **Elements** – Add elements. When you add the **first** element to a cosplay with no budget, a prompt offers to set one (optional; there's also a **Set a budget** button in the stats row). Flip the **Buy / Make** toggle back and forth (status is kept). Tick the round **checkmark** at the start of an element to mark it done (untick to undo) and watch the big progress bar in the header move; the status pill still cycles the in-between states (Ordered / Making). Completing things fires confetti. Drag the **⠿ handles** to reorder elements, move an element into another category, or reorder the category groups (keyboard: focus a handle, press Space, use the arrow keys, Space to drop) — reload to check the order stuck. Open **▾ Steps** under an element to add/check/delete the steps for making or buying it (the counter shows e.g. 2/5; steps don't change progress).
7. **Price from a link** – Paste a product link and fetch the price. Etsy/Shopify-style pages usually work. Amazon often blocks fetching, so type the price manually. If the page's currency differs from yours you'll see a mismatch message.
8. **Before you wear it** – Add maintenance/wear-day reminders (no due date) and tick them. They are a checklist only and **do not change progress**.
9. **Timer** – Start the timer, reload the page (it keeps running), stop it. Also add a manual time log and pick its **date** (defaults to today; future dates are refused).
10. **Dates** – Press **Start cosplay** and choose the start date (today or earlier), then **Mark complete** and choose the finish date (not before the start). The header shows the elapsed time ("Day N" / "Took N days") and, if a deadline is set, a countdown ("12 days left", "Due today!", "3 days overdue").
11. **Favourite / archive** – Favourites are a little star ☆/⭐. Toggle both and confirm the tabs update.
12. **Events** – `/events`: create an event, assign cosplays to it, check the readiness summary on the event page, and filter the cosplay list by event. Assigned cosplays stay in the master list.
13. **Dashboard** – `/dashboard`: level, XP, badges and recent activity should reflect what you did.
14. **Settings** – `/settings`: change your currency (budgets/prices should display accordingly), your default view (Cards/Icons — saving shows “Saved ✨” and takes you straight back to the home page) and the confetti toggle.

## Known limits

- Amazon (and some other shops) often block automated price fetching – enter the price by hand.
- Cover images are publicly viewable by anyone who has the exact URL.
- Email confirmation is off for testing; turn it on before sharing widely.
- No social features yet (sharing, following, etc.).
- Data lives in your Supabase cloud project, not on your machine.
