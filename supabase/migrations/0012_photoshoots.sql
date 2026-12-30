-- Photoshoots & photoshoot gallery (max 5 photos enforced in app; position 0 = reference photo). Safe to re-run.

create table if not exists public.photoshoots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid references public.cosplays on delete set null,
  title text not null,
  location text,
  shoot_date date,
  photographer text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists photoshoots_user_id_idx on public.photoshoots (user_id);
create index if not exists photoshoots_cosplay_id_idx on public.photoshoots (cosplay_id);

drop trigger if exists photoshoots_set_updated_at on public.photoshoots;
create trigger photoshoots_set_updated_at
  before update on public.photoshoots
  for each row execute function public.set_updated_at();

alter table public.photoshoots enable row level security;

drop policy if exists "own photoshoots" on public.photoshoots;
create policy "own photoshoots" on public.photoshoots for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (cosplay_id is null or exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid()))
  );

grant select, insert, update, delete on public.photoshoots to authenticated;

create table if not exists public.photoshoot_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  photoshoot_id uuid not null references public.photoshoots on delete cascade,
  storage_path text not null,
  position int not null default 0,
  frame jsonb,
  created_at timestamptz default now()
);

create index if not exists photoshoot_photos_user_id_idx on public.photoshoot_photos (user_id);
create index if not exists photoshoot_photos_shoot_id_idx on public.photoshoot_photos (photoshoot_id);

alter table public.photoshoot_photos enable row level security;

drop policy if exists "own photoshoot_photos" on public.photoshoot_photos;
create policy "own photoshoot_photos" on public.photoshoot_photos for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.photoshoots s where s.id = photoshoot_id and s.user_id = auth.uid())
  );

grant select, insert, update, delete on public.photoshoot_photos to authenticated;
