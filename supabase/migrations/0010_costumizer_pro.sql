-- Costumizer Pro upgrade: measurements, dark theme, estimated/shipping costs,
-- reusable wardrobe links & expiry, WIP photo timeline, event packing lists,
-- and secure read-only sharing RPCs. Safe to re-run.

-- 1. Profile measurements & theme preference
alter table public.profiles add column if not exists measurements jsonb;
alter table public.profiles add column if not exists theme text not null default 'light';
alter table public.profiles drop constraint if exists profiles_theme_check;
alter table public.profiles add constraint profiles_theme_check check (theme in ('light', 'dark', 'system'));

-- 2. Item cost breakdown, reusable wardrobe link, and expiration date (e.g. contacts)
alter table public.items add column if not exists estimated_price numeric(10,2);
alter table public.items add column if not exists shipping_cost numeric(10,2);
alter table public.items add column if not exists reused_from_item_id uuid references public.items on delete set null;
alter table public.items add column if not exists expires_on date;

create index if not exists items_reused_from_idx on public.items (reused_from_item_id);

create or replace function public.owns_item(p_item_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.items where id = p_item_id and user_id = auth.uid()
  );
$$;

grant execute on function public.owns_item(uuid) to authenticated;

drop policy if exists "own items" on public.items;
create policy "own items" on public.items for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
    and (reused_from_item_id is null or public.owns_item(reused_from_item_id))
  );

-- 3. Public share tokens on cosplays and events
alter table public.cosplays add column if not exists share_token text;
create unique index if not exists cosplays_share_token_idx on public.cosplays (share_token) where share_token is not null;

alter table public.events add column if not exists share_token text;
create unique index if not exists events_share_token_idx on public.events (share_token) where share_token is not null;

-- 4. WIP / Progress photo timeline (separate from reference photos; uses reference-photos bucket)
create table if not exists public.wip_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid not null references public.cosplays on delete cascade,
  item_id uuid references public.items on delete set null,
  storage_path text not null,
  caption text,
  taken_on date not null default current_date,
  frame jsonb,
  position int not null default 0,
  created_at timestamptz default now()
);

create index if not exists wip_photos_user_id_idx on public.wip_photos (user_id);
create index if not exists wip_photos_cosplay_id_idx on public.wip_photos (cosplay_id);
create index if not exists wip_photos_item_id_idx on public.wip_photos (item_id);

alter table public.wip_photos enable row level security;

drop policy if exists "own wip_photos" on public.wip_photos;
create policy "own wip_photos" on public.wip_photos for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
    and (item_id is null or exists (select 1 from public.items i where i.id = item_id and i.cosplay_id = cosplay_id and i.user_id = auth.uid()))
  );

grant select, insert, update, delete on public.wip_photos to authenticated;

-- 5. Event packing lists & emergency kits
create table if not exists public.event_packing_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  event_id uuid not null references public.events on delete cascade,
  cosplay_id uuid references public.cosplays on delete set null,
  category text not null default 'cosplay' check (category in ('cosplay', 'emergency', 'personal', 'other')),
  title text not null,
  is_packed boolean not null default false,
  position int not null default 0,
  created_at timestamptz default now()
);

create index if not exists event_packing_items_user_id_idx on public.event_packing_items (user_id);
create index if not exists event_packing_items_event_id_idx on public.event_packing_items (event_id);

alter table public.event_packing_items enable row level security;

drop policy if exists "own event_packing_items" on public.event_packing_items;
create policy "own event_packing_items" on public.event_packing_items for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.events e where e.id = event_id and e.user_id = auth.uid())
    and (cosplay_id is null or exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid()))
  );

grant select, insert, update, delete on public.event_packing_items to authenticated;

-- 6. Safe read-only public share RPCs (no private user_id/email exposed)
create or replace function public.get_shared_cosplay(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cosplay record;
  v_owner record;
  v_items jsonb;
  v_ref_photos jsonb;
  v_wip_photos jsonb;
  v_minutes int;
begin
  if p_token is null or length(trim(p_token)) < 8 then
    return null;
  end if;

  select * into v_cosplay
  from public.cosplays
  where share_token = p_token
  limit 1;

  if not found then
    return null;
  end if;

  select display_name, currency into v_owner
  from public.profiles
  where id = v_cosplay.user_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', i.id,
      'name', i.name,
      'mode', i.mode,
      'category', i.category,
      'status', i.status,
      'store', i.store,
      'url', i.url,
      'quantity', i.quantity,
      'reused_from_item_id', i.reused_from_item_id,
      'steps', coalesce((
        select jsonb_agg(jsonb_build_object('title', st.title, 'is_done', st.is_done) order by st.position, st.created_at)
        from public.item_steps st where st.item_id = i.id
      ), '[]'::jsonb)
    ) order by i.category, i.position, i.created_at
  ), '[]'::jsonb) into v_items
  from public.items i
  where i.cosplay_id = v_cosplay.id;

  select coalesce(jsonb_agg(
    jsonb_build_object('storage_path', p.storage_path, 'frame', p.frame)
    order by p.position, p.created_at
  ), '[]'::jsonb) into v_ref_photos
  from public.cosplay_photos p
  where p.cosplay_id = v_cosplay.id;

  select coalesce(jsonb_agg(
    jsonb_build_object('storage_path', w.storage_path, 'caption', w.caption, 'taken_on', w.taken_on, 'frame', w.frame)
    order by w.taken_on desc, w.created_at desc
  ), '[]'::jsonb) into v_wip_photos
  from public.wip_photos w
  where w.cosplay_id = v_cosplay.id;

  select coalesce(sum(l.minutes), 0)::int into v_minutes
  from public.time_logs l
  where l.cosplay_id = v_cosplay.id;

  return jsonb_build_object(
    'character_name', v_cosplay.character_name,
    'series', v_cosplay.series,
    'variant', v_cosplay.variant,
    'cover_image_path', v_cosplay.cover_image_path,
    'cover_frame', v_cosplay.cover_frame,
    'notes', v_cosplay.notes,
    'status', v_cosplay.status,
    'started_at', v_cosplay.started_at,
    'finished_at', v_cosplay.finished_at,
    'deadline', v_cosplay.deadline,
    'color', v_cosplay.color,
    'owner_name', v_owner.display_name,
    'currency', coalesce(v_owner.currency, 'USD'),
    'minutes_logged', v_minutes,
    'items', v_items,
    'ref_photos', v_ref_photos,
    'wip_photos', v_wip_photos
  );
end;
$$;

create or replace function public.get_shared_event(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event record;
  v_owner record;
  v_cosplays jsonb;
begin
  if p_token is null or length(trim(p_token)) < 8 then
    return null;
  end if;

  select * into v_event
  from public.events
  where share_token = p_token
  limit 1;

  if not found then
    return null;
  end if;

  select display_name into v_owner
  from public.profiles
  where id = v_event.user_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'character_name', c.character_name,
      'series', c.series,
      'variant', c.variant,
      'cover_image_path', c.cover_image_path,
      'cover_frame', c.cover_frame,
      'status', c.status,
      'color', c.color,
      'planned_day', ce.planned_day,
      'share_token', c.share_token,
      'items_total', (select count(*)::int from public.items i where i.cosplay_id = c.id),
      'items_done', (select count(*)::int from public.items i where i.cosplay_id = c.id and i.status = 'done')
    ) order by ce.planned_day nulls last, c.character_name
  ), '[]'::jsonb) into v_cosplays
  from public.cosplay_events ce
  join public.cosplays c on c.id = ce.cosplay_id
  where ce.event_id = v_event.id;

  return jsonb_build_object(
    'name', v_event.name,
    'location', v_event.location,
    'start_date', v_event.start_date,
    'end_date', v_event.end_date,
    'url', v_event.url,
    'notes', v_event.notes,
    'owner_name', v_owner.display_name,
    'cosplays', v_cosplays
  );
end;
$$;

grant execute on function public.get_shared_cosplay(text) to anon, authenticated;
grant execute on function public.get_shared_event(text) to anon, authenticated;
