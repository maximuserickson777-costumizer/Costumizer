-- Allow 'list' in profiles.default_view. Safe to re-run.

alter table public.profiles drop constraint if exists profiles_default_view_check;
alter table public.profiles add constraint profiles_default_view_check check (default_view in ('cards', 'bubbles', 'list'));
