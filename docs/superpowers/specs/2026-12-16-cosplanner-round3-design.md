# Cosplanner — Round 3 changes (design)

Date: 2026-12-16. Builds on the original and round-2 designs.

## User requests → decisions
1. **Bubbles → "Icons"** everywhere users see it (view toggle, settings/welcome preference label, README). Stored value stays `bubbles` (no migration).
2. **Settings save returns home fast:** after a successful save in Settings, navigate to `/cosplays` immediately (`router.push('/cosplays')`, no awaited `router.refresh()` before navigation) with a "Saved ✨" toast. /welcome keeps its existing behaviour (→ /cosplays).
3. **Progress is the main metric:** cards show a prominent progress bar (big %, full-width bar) as the headline; budget becomes a small secondary line ("$40 spent" / "$40 of $100") and is hidden entirely when budget is null and nothing is spent. Detail header leads with the progress bar; budget stats move to a compact secondary row.
4. **Multi-select chips on the cosplays list (persisted in localStorage):**
   - Status chips: 💡 Ideas, In progress, Completed, Archived, ⭐ Favourites. Status chips (Ideas/In progress/Completed/Archived) combine with OR; none selected = all non-archived. ⭐ Favourites is an AND filter on top. Each chip shows its count.
   - Sort chips: Progress, Deadline, Time spent, Money spent, Name, Started, Created, Recently updated. Toggle on/off; active chips are applied in click order (shown as small 1, 2, 3 badges); each active chip has its own direction arrow (default: name/deadline asc, others desc). **Default: [Progress desc].** If no chip is active, fall back to Progress desc.
   - **Deadline fallback:** when Deadline is active and no cosplay in the list has a deadline, Deadline is skipped (so Progress, or the next chip, decides).
   - Search, series, event, over-budget filters stay.
5. **Item checkmark:** each item row starts with a round checkbox. Checked → status `done` (+done_at); unchecked → status `todo` (clears done_at). The existing status pill (Need to buy/Ordered/Got it!, To make/Making/Made!) stays for the in-between state. Progress = done items / total items (unchanged formula).
6. **Reordering:** drag-and-drop (library: `@dnd-kit/core` + `@dnd-kit/sortable`, works with mouse, touch and keyboard) for items within a category, items across categories (dropping into another category changes the item's category), and the category groups themselves. Persist: `items.position` (+ `category`), and `cosplays.category_order text[]` (null → default category order; unknown/missing categories appended in default order).
7. **Item steps:** a "▾ Steps (2/5)" disclosure under each item reveals a checklist of steps (add, check, rename-by-delete, delete, drag optional — not required). New table `item_steps(id, user_id, item_id → items on delete cascade, title, is_done, position, created_at)` with RLS + parent-ownership check (item must belong to the user). Steps don't affect progress; they show a count. Done steps give no XP (keep XP rules unchanged).
8. **"Before you wear it":** remove the due-date input and due-date display from the UI (column stays).
9. **User-entered dates:**
   - "Start cosplay" opens a small modal with a date input (default today, not after today) → `started_at`.
   - Manual "Log time" gets a date input (default today) → `logged_on`. Timer stop still logs today.
   - "Mark complete" also asks for the finish date (default today, ≥ started_at) for consistency.
10. **Deadline countdown:** cards, icons tooltip and detail header show a day counter: "12 days left", "Due today!", "3 days overdue" (completed cosplays: no counter).
11. **Elapsed time:** for started cosplays show "Day N" (N = days since started_at, inclusive, local dates) — or for completed ones "Took N days" (started→finished). Shown on cards and in the detail header.

## Non-goals
Partial progress from steps; XP for steps; sorting by elapsed time; renaming the stored `bubbles` value.
