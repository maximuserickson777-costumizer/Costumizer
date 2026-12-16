# Cosplanner — Round 2 changes (design)

Date: 2026-12-16. Builds on `2026-12-16-cosplanner-design.md`.

## What the user asked for
1. The cosplay list is the front page; Dashboard is a tab in the top nav.
2. Creating a cosplay leaves out budget and deadline. Deadline is optional (set later). Budget is offered when the first item is added (also optional).
3. A quick first-run setup: currency and other preferences.
4. Cosplay groups: Ideas, In progress, Completed, Archived, Favourited — favourite shown as a little star.
5. Image upload crashed the site → fixed separately (dev-server worker crash on dynamic routes, commit a5a59c3). Cover limit becomes 10 MB.

## Decisions (builder's calls, stated to the user)
- **Front page:** signed-in visitors to `/` are redirected to `/cosplays`; logo, post-login, post-signup (after setup) all go to `/cosplays`. Nav order: Cosplays · Dashboard · Events · Settings (mobile tab bar same order). Logged-out `/` keeps the landing page.
- **Ideas:** DB status value stays `planning`; every user-facing label becomes "Idea 💡" (tab "Ideas"). No migration of values.
- **Favourite:** a small star toggle (☆ / ⭐) everywhere a heart was used; tab label "Favourites ⭐".
- **Create form:** fields = cover, character name (required), series, variant, accent colour, notes. Edit form keeps optional budget and deadline (and dates).
- **Budget prompt:** when an item is added to a cosplay whose budget is null and that item is its first item, show a friendly modal "Want to set a budget for {character}?" with an amount field, "Save budget" and "Not now". The stats row shows a "Set a budget" button whenever budget is null.
- **Quick setup (`/welcome`):** one friendly card: display name, currency (same list as Settings), default list view (Cards / Bubbles), celebrations on/off (confetti + sparkle animations). Saving sets `onboarded = true` and goes to `/cosplays`. New sign-ups land on `/welcome`; any signed-in user with `onboarded = false` visiting an app page is redirected there (if the profile can't be loaded, don't redirect). Settings exposes the same preferences.
- **Preferences in DB:** `profiles.onboarded boolean not null default false`, `profiles.default_view text not null default 'cards' check (default_view in ('cards','bubbles'))`, `profiles.celebrations boolean not null default true`. New migration `0004_preferences.sql` (re-runnable, `add column if not exists`).
- **List view:** localStorage choice still wins if present; otherwise the profile's `default_view`.
- **Celebrations off:** no confetti; XP/level/badge toasts still show.
- **10 MB covers:** client validation 10 MB; bucket `file_size_limit = 10485760` in `0002_storage.sql` (fresh installs) and updated in `0004_preferences.sql` (existing projects).

## Non-goals
Renaming the DB status value; per-cosplay currency; more preferences than listed.
