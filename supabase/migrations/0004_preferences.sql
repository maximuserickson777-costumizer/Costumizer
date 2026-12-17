-- User preferences + raise cover image limit to 10 MB. Safe to re-run.

alter table public.profiles add column if not exists onboarded boolean not null default false;
alter table public.profiles add column if not exists default_view text not null default 'cards';
alter table public.profiles add column if not exists celebrations boolean not null default true;

alter table public.profiles drop constraint if exists profiles_default_view_check;
alter table public.profiles add constraint profiles_default_view_check check (default_view in ('cards', 'bubbles'));

update storage.buckets set file_size_limit = 10485760 where id = 'cosplay-covers';
