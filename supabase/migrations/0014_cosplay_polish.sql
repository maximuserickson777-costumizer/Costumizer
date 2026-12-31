-- Explicit wardrobe opt-in flag on items (checking an item done no longer auto-adds it to Wardrobe Stash,
-- and items can be removed from Wardrobe Stash while staying on their cosplay). Safe to re-run.

alter table public.items add column if not exists in_wardrobe boolean not null default false;
create index if not exists items_in_wardrobe_idx on public.items (user_id) where in_wardrobe = true;
