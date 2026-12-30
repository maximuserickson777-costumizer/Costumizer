-- Reference photos (cosplay + item), post-completion fixes/upgrades, and expanded badge stats. Safe to re-run.

-- 1. Storage bucket for reference photos (10 MB limit, owner-scoped folder writes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reference-photos', 'reference-photos', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "reference photos owner select" on storage.objects;
create policy "reference photos owner select" on storage.objects for select to authenticated
  using (bucket_id = 'reference-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "reference photos owner insert" on storage.objects;
create policy "reference photos owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'reference-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "reference photos owner update" on storage.objects;
create policy "reference photos owner update" on storage.objects for update to authenticated
  using (bucket_id = 'reference-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'reference-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "reference photos owner delete" on storage.objects;
create policy "reference photos owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'reference-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Cosplay reference photos (up to 8 per cosplay enforced in app)
create table if not exists public.cosplay_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid not null references public.cosplays on delete cascade,
  storage_path text not null,
  position int not null default 0,
  created_at timestamptz default now()
);

create index if not exists cosplay_photos_user_id_idx on public.cosplay_photos (user_id);
create index if not exists cosplay_photos_cosplay_id_idx on public.cosplay_photos (cosplay_id);

alter table public.cosplay_photos enable row level security;

drop policy if exists "own cosplay_photos" on public.cosplay_photos;
create policy "own cosplay_photos" on public.cosplay_photos for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
  );

grant select, insert, update, delete on public.cosplay_photos to authenticated;

-- 3. Item reference photos (up to 8 per item enforced in app)
create table if not exists public.item_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  item_id uuid not null references public.items on delete cascade,
  storage_path text not null,
  position int not null default 0,
  created_at timestamptz default now()
);

create index if not exists item_photos_user_id_idx on public.item_photos (user_id);
create index if not exists item_photos_item_id_idx on public.item_photos (item_id);

alter table public.item_photos enable row level security;

drop policy if exists "own item_photos" on public.item_photos;
create policy "own item_photos" on public.item_photos for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = auth.uid())
  );

grant select, insert, update, delete on public.item_photos to authenticated;

-- 4. Post-completion fixes & upgrades
create table if not exists public.cosplay_fixes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid not null references public.cosplays on delete cascade,
  kind text not null check (kind in ('new_item', 'fix', 'upgrade')),
  item_id uuid references public.items on delete set null,
  title text not null,
  notes text,
  is_done boolean not null default false,
  done_at timestamptz,
  position int not null default 0,
  created_at timestamptz default now()
);

create index if not exists cosplay_fixes_user_id_idx on public.cosplay_fixes (user_id);
create index if not exists cosplay_fixes_cosplay_id_idx on public.cosplay_fixes (cosplay_id);
create index if not exists cosplay_fixes_item_id_idx on public.cosplay_fixes (item_id);

alter table public.cosplay_fixes enable row level security;

drop policy if exists "own cosplay_fixes" on public.cosplay_fixes;
create policy "own cosplay_fixes" on public.cosplay_fixes for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
    and (item_id is null or exists (select 1 from public.items i where i.id = item_id and i.cosplay_id = cosplay_id and i.user_id = auth.uid()))
  );

grant select, insert, update, delete on public.cosplay_fixes to authenticated;

-- 5. Expanded user_stats view (keeps original column order, appends new badge counters)
drop view if exists public.user_stats;
create or replace view public.user_stats with (security_invoker = true) as
select
  p.id as user_id,
  coalesce((select count(*) from public.items i where i.user_id = p.id and i.mode = 'buy' and i.status = 'done'), 0)::int as buy_items_done,
  coalesce((select count(*) from public.items i where i.user_id = p.id and i.mode = 'make' and i.status = 'done'), 0)::int as make_items_done,
  coalesce((select count(*) from public.tasks t where t.user_id = p.id and t.is_done), 0)::int as tasks_done,
  coalesce((select sum(l.minutes) from public.time_logs l where l.user_id = p.id), 0)::int as minutes_logged,
  coalesce((select max(s.total) from (
    select sum(l.minutes) as total from public.time_logs l where l.user_id = p.id group by l.cosplay_id
  ) s), 0)::int as max_minutes_one_cosplay,
  coalesce((select count(*) from public.cosplays c where c.user_id = p.id and c.started_at is not null), 0)::int as cosplays_started,
  coalesce((select count(*) from public.cosplays c where c.user_id = p.id and c.status = 'completed'), 0)::int as cosplays_completed,
  coalesce((select count(*) from public.items i where i.user_id = p.id and i.url is not null), 0)::int as linked_items,
  coalesce((
    select count(*) from public.events e
    where e.user_id = p.id
      and exists (select 1 from public.cosplay_events ce where ce.event_id = e.id)
      and not exists (
        select 1 from public.cosplay_events ce
        join public.cosplays c on c.id = ce.cosplay_id
        where ce.event_id = e.id
          and (c.finished_at is null or c.finished_at > e.start_date)
      )
  ), 0)::int as con_ready_events,
  coalesce((select count(*) from public.item_steps st where st.user_id = p.id and st.is_done), 0)::int as steps_done,
  (
    coalesce((select count(*) from public.cosplay_photos cp where cp.user_id = p.id), 0) +
    coalesce((select count(*) from public.item_photos ip where ip.user_id = p.id), 0)
  )::int as reference_photos_count,
  coalesce((select count(*) from public.cosplay_fixes cf where cf.user_id = p.id and cf.is_done), 0)::int as fixes_done,
  coalesce((select count(*) from public.cosplays c where c.user_id = p.id), 0)::int as total_cosplays,
  coalesce((select count(*) from public.cosplays c where c.user_id = p.id and c.is_favourite), 0)::int as favourite_cosplays,
  coalesce((select count(*) from public.events e where e.user_id = p.id), 0)::int as events_planned,
  coalesce((select count(distinct i.category) from public.items i where i.user_id = p.id and i.status = 'done'), 0)::int as distinct_categories_done
from public.profiles p;

grant select on public.user_stats to authenticated;
