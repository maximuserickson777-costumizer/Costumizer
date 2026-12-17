-- Item steps + per-cosplay category order. Safe to re-run.

alter table public.cosplays add column if not exists category_order text[];

create table if not exists public.item_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  item_id uuid not null references public.items on delete cascade,
  title text not null,
  is_done boolean not null default false,
  done_at timestamptz,
  position int not null default 0,
  created_at timestamptz default now()
);

create index if not exists item_steps_user_id_idx on public.item_steps (user_id);
create index if not exists item_steps_item_id_idx on public.item_steps (item_id);

alter table public.item_steps enable row level security;

drop policy if exists "own item_steps" on public.item_steps;
create policy "own item_steps" on public.item_steps for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = auth.uid())
  );

grant select, insert, update, delete on public.item_steps to authenticated;
