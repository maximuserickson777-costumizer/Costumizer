# Cosplanner Round 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cosplay list as home, first-run setup with preferences, Ideas/star wording, slimmer create form with a budget prompt on first item, 10 MB covers.

**Architecture:** Same stack. One new re-runnable migration adds preference columns to `profiles`; pure helpers stay in `src/lib/domain`; UI changes in existing components.

**Tech Stack:** Next.js 16.5, Tailwind 4, Supabase, Vitest, PGlite migration tests.

**Spec:** `docs/superpowers/specs/2026-12-16-cosplanner-round2-design.md` (and the original `2026-12-16-cosplanner-design.md`)

## Global Constraints
- DB status value `planning` is unchanged; user-facing label is "Idea 💡", tab "Ideas".
- Favourite UI is a star: ☆ off / ⭐ on, accessible label "Favourite"/"Unfavourite".
- Preferences: `onboarded` (bool, default false), `default_view` ('cards'|'bubbles', default 'cards'), `celebrations` (bool, default true), plus existing `display_name`, `currency`.
- Cover limit 10 MB = 10485760 bytes; allowed types jpeg/png/webp/gif.
- Migrations re-runnable and valid in the Supabase SQL editor; PGlite tests stay green.
- Commits end with a blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Existing users (onboarded=false after migration) get the setup once, then never again; a failed profile load never traps users in a redirect loop.
2. `/welcome` itself, `/login`, `/signup`, `/auth/callback`, `/api/*` never redirect to `/welcome`.
3. Budget prompt shows only for the first item of a cosplay with null budget, and "Not now" never re-prompts on the same page session.
4. Uploading an 8 MB image passes client validation; 11 MB is rejected with a friendly message.

---

### Task 1: Preferences migration, types, profile data, 10 MB
**Files:** Create `supabase/migrations/0004_preferences.sql`; modify `0002_storage.sql` (10485760), `tests/migrations/migrations.test.ts`, `src/lib/domain/types.ts` (Profile gains `onboarded: boolean; default_view: 'cards'|'bubbles'; celebrations: boolean`), `src/lib/data/profile.ts` (fallback profile includes defaults with `onboarded: true` so a DB failure never forces setup; `updateProfile` accepts the new fields), `src/lib/data/cosplay-helpers.ts` (`validateCoverFile` 10 MB, message "That image is over 10 MB — try a smaller one 📸") + its test.
- [ ] Failing tests: migration test asserts new columns + defaults exist after running 0001–0004 twice, check constraint rejects `default_view='grid'`, bucket `file_size_limit = 10485760`; `validateCoverFile({type:'image/png', size: 8*1024*1024})` → null, `size: 11*1024*1024` → message.
- [ ] Implement; `npm test`, `npx tsc --noEmit` green; commit `feat: add preference columns and 10 MB covers`.

### Task 2: Quick setup, home page, nav, preferences wiring
**Files:** Create `src/app/(app)/welcome/page.tsx` (or outside the shell layout if cleaner), `src/components/settings/PreferencesForm.tsx` (shared by welcome + settings); modify `src/app/page.tsx` (signed-in → `/cosplays`), `src/app/(auth)/actions.ts` (signup success → `/welcome`, login → `safeNext(next, '/cosplays')`), `src/lib/supabase/routes.ts` default next `/cosplays`, proxy logged-in redirect target `/cosplays`, `src/app/(app)/layout.tsx` (nav order Cosplays · Dashboard · Events · Settings; logo → `/cosplays`; redirect to `/welcome` when profile loaded and `onboarded === false`, except on `/welcome`), settings page uses PreferencesForm, cosplay list initial view = localStorage ?? profile.default_view, `CelebrationProvider` + `celebrate()` skip confetti when `celebrations === false`.
- Pure helper `needsOnboarding(profile: Profile | null, pathname: string): boolean` in `src/lib/domain/onboarding.ts` with tests (null profile → false; onboarded → false; not onboarded on `/welcome` → false; not onboarded on `/cosplays` → true).
- [ ] Tests for helper + existing route tests updated for `/cosplays` default; implement; `npm test`, tsc, lint, build; commit `feat: quick setup, cosplays as home, preferences`.

### Task 3: Ideas + star, slimmer create form, budget prompt
**Files:** modify status label sources (types/domain label map + every UI place showing "Planning"), `src/lib/domain/sort-filter.ts` tab labels if present, CosplayCard/CosplayBubble/CosplayHeader/EventDetail favourite → star, `CosplayForm.tsx` (create mode hides budget + deadline; edit mode keeps them), `CosplayDetail.tsx` + new `src/components/cosplay/BudgetPrompt.tsx` (modal after first item added when budget null; "Set a budget" button in stats row), README (Ideas, star, setup step, 10 MB, budget prompt, nav).
- Pure helper `shouldPromptBudget(budget: number|null, itemCountBefore: number, dismissed: boolean): boolean` with tests.
- [ ] Tests; implement; `npm test`, tsc, lint, build; commit `feat: ideas and stars, budget prompt on first item`.
