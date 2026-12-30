-- Costumizer schema + RLS. Safe to re-run.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  avatar_url text,
  currency text not null default 'USD',
  created_at timestamptz default now()
);

create table if not exists public.cosplays (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  character_name text not null,
  series text,
  variant text,
  cover_image_path text,
  notes text,
  status text not null default 'planning' check (status in ('planning','in_progress','completed')),
  is_favourite boolean not null default false,
  is_archived boolean not null default false,
  budget numeric(10,2),
  started_at date,
  finished_at date,
  deadline date,
  color text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid not null references public.cosplays on delete cascade,
  name text not null,
  mode text not null default 'buy' check (mode in ('buy','make')),
  category text not null default 'other' check (category in ('clothing','armor','props','wig','makeup','accessories','shoes','materials','other')),
  url text,
  store text,
  image_url text,
  price numeric(10,2),
  quantity int not null default 1 check (quantity > 0),
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  notes text,
  position int not null default 0,
  done_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid not null references public.cosplays on delete cascade,
  title text not null,
  is_done boolean not null default false,
  done_at timestamptz,
  due_date date,
  position int not null default 0,
  created_at timestamptz default now()
);

create table if not exists public.time_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cosplay_id uuid not null references public.cosplays on delete cascade,
  minutes int not null check (minutes > 0),
  note text,
  logged_on date not null default current_date,
  created_at timestamptz default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  location text,
  start_date date not null,
  end_date date,
  url text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.cosplay_events (
  cosplay_id uuid not null references public.cosplays on delete cascade,
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  planned_day date,
  created_at timestamptz default now(),
  primary key (cosplay_id, event_id)
);

-- Indexes
create index if not exists cosplays_user_id_idx on public.cosplays (user_id);
create index if not exists items_user_id_idx on public.items (user_id);
create index if not exists items_cosplay_id_idx on public.items (cosplay_id);
create index if not exists tasks_user_id_idx on public.tasks (user_id);
create index if not exists tasks_cosplay_id_idx on public.tasks (cosplay_id);
create index if not exists time_logs_user_id_idx on public.time_logs (user_id);
create index if not exists time_logs_cosplay_id_idx on public.time_logs (cosplay_id);
create index if not exists events_user_id_idx on public.events (user_id);
create index if not exists cosplay_events_user_id_idx on public.cosplay_events (user_id);
create index if not exists cosplay_events_cosplay_id_idx on public.cosplay_events (cosplay_id);
create index if not exists cosplay_events_event_id_idx on public.cosplay_events (event_id);

-- updated_at trigger
create or replace function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cosplays_set_updated_at on public.cosplays;
create trigger cosplays_set_updated_at
  before update on public.cosplays
  for each row execute function public.set_updated_at();

-- Profile on signup
create or replace function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row level security
alter table public.profiles enable row level security;
alter table public.cosplays enable row level security;
alter table public.items enable row level security;
alter table public.tasks enable row level security;
alter table public.time_logs enable row level security;
alter table public.events enable row level security;
alter table public.cosplay_events enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "own cosplays" on public.cosplays;
create policy "own cosplays" on public.cosplays for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own items" on public.items;
create policy "own items" on public.items for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
  );

drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
  );

drop policy if exists "own time_logs" on public.time_logs;
create policy "own time_logs" on public.time_logs for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
  );

drop policy if exists "own events" on public.events;
create policy "own events" on public.events for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own cosplay_events" on public.cosplay_events;
create policy "own cosplay_events" on public.cosplay_events for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
    and exists (select 1 from public.events e where e.id = event_id and e.user_id = auth.uid())
  );

grant select, insert, update, delete on
  public.profiles, public.cosplays, public.items, public.tasks,
  public.time_logs, public.events, public.cosplay_events
  to authenticated;
