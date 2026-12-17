# Cosplanner Round 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Multi-select status/sort chips (default Progress), progress-first cards, item checkmarks + drag reordering + item steps, user-entered dates, deadline countdown and elapsed time, Icons rename, fast Settings save.

**Spec:** `docs/superpowers/specs/2026-12-16-cosplanner-round3-design.md`

## Global Constraints
- Migrations re-runnable, valid in Supabase SQL editor, PGlite tests green; new tables have RLS with parent-ownership checks.
- Pure logic in `src/lib/domain` with vitest tests; data functions take `sb` first.
- Commits end with blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never stage `.superpowers/`.
- Dates are local calendar dates (`todayLocal`).

## Review Focus
1. Sort with several active chips is stable and deterministic; nulls last per key; Deadline skipped when no cosplay has a deadline.
2. Persisted chip state from older versions / garbage in localStorage never crashes the list (validate, fall back to defaults).
3. Dragging an item into another category saves both category and positions; a failed save rolls back the UI.
4. Unchecking a done item clears done_at and lowers progress; XP afterChange still runs.
5. Start/complete date inputs reject future start dates and finish < start.

---

### Task 1: Data + domain foundations
**Files:** Create `supabase/migrations/0005_steps_and_order.sql` (add `cosplays.category_order text[]`; `item_steps` table + indexes + RLS `for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()))` + grants); update `tests/migrations/*` (columns exist, re-runnable, cross-user step insert rejected); `src/lib/domain/types.ts` (`ItemStep`, `Cosplay.category_order: string[] | null`); `src/lib/data/item-steps.ts` (`listSteps(sb, itemIds: string[])`, `createStep(sb, {item_id, title, position})`, `updateStep`, `deleteStep`); `src/lib/data/items.ts` (`reorderItems(sb, updates: {id, category, position}[])`); `src/lib/data/cosplays.ts` (`category_order` in patch type).
Domain (`src/lib/domain/`, all tested):
- `sort-filter.ts`: `StatusChip = 'ideas'|'in_progress'|'completed'|'archived'`; `ListFilters` gains `statuses: StatusChip[]`, `favouritesOnly: boolean` (replace `tab`; keep search/series/eventId/overBudgetOnly); `SortSpec = { key: SortKey; dir: SortDir }`; `DEFAULT_SORTS: SortSpec[] = [{key:'progress',dir:'desc'}]`; `sortCosplaysMulti(list, sorts: SortSpec[]): CosplaySummary[]` (empty → DEFAULT_SORTS; skip `deadline` when no item in list has a deadline; nulls last per key; final tiebreak name asc); `chipCounts(list)` → counts per StatusChip + favourites; `parseListState(raw: unknown): { filters: ListFilters; sorts: SortSpec[] }` (validates, falls back to defaults). Remove the old single-key `sortCosplays`/`Tab` API only if nothing else uses it after Tasks 2–3 (Task 1 may keep both; Task 2 migrates callers).
- `dates.ts`: `deadlineLabel(deadline: string|null, status, now?)` → `null | "12 days left" | "1 day left" | "Due today!" | "3 days overdue"` (null when no deadline or completed); `elapsedLabel(started_at, finished_at, status, now?)` → `null | "Day 23" | "Took 41 days"` (inclusive day count, local dates); `validateStartDate(date, now?)` (no future); `validateFinishDate(finish, start)`.
- `item-order.ts`: `orderCategories(category_order: string[]|null, present: ItemCategory[]): ItemCategory[]`; `moveItem(items, itemId, toCategory, toIndex)` → `{ items, updates: {id, category, position}[] }` (positions renumbered 0..n within affected categories).
- [ ] TDD each; `npm test`, tsc, lint green; commit `feat: steps table, category order and multi-sort domain`.

### Task 2: Cosplays list + settings
**Files:** `src/components/cosplay/ListControls.tsx` (status chips multi-select with counts; sort chips with click-order badges and per-chip direction arrow; "Reset" link), cosplays list page/client (use `sortCosplaysMulti`, `filterCosplays` with new filters, persist `{filters, sorts}` in localStorage `cosplanner.list` via `parseListState`), `CosplayCard.tsx` (progress bar headline; budget secondary/hidden; deadline counter chip via `deadlineLabel`; elapsed via `elapsedLabel`), `CosplayBubble.tsx` + view toggle + PreferencesForm label → "Icons" (value stays `bubbles`), tooltip includes deadline label; `PreferencesForm.tsx` Settings save → toast + `router.push('/cosplays')` without awaiting refresh; README (Icons, chips, default Progress).
- [ ] Update existing tests for renamed API; `npm test`, tsc, lint, build; commit `feat: multi-select chips, progress-first cards, icons view`.

### Task 3: Cosplay detail
**Files:** `ItemList.tsx`/`ItemRow.tsx` (checkbox first column; dnd-kit sortable items within/among categories and sortable category groups with drag handles + keyboard support; optimistic with rollback; persist via `reorderItems` + `updateCosplay({category_order})`), new `ItemSteps.tsx` (disclosure "▾ Steps (x/y)", add/check/delete), `TaskChecklist.tsx` (remove due-date input/display), `CosplayHeader.tsx` (progress bar headline; budget compact secondary; deadline counter; elapsed label; Start → date modal; Mark complete → date modal), `TimeTracker.tsx` (manual log date input default today), `CosplayDetail.tsx` wiring (load steps for items; afterChange on check/uncheck), README walkthrough updates. Install `@dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities`.
- [ ] Tests for any new pure helpers; `npm test`, tsc, lint, build; commit `feat: item checkmarks, drag reorder, item steps, user-entered dates`.
