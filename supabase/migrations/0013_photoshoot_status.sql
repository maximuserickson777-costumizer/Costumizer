-- Planned vs completed photoshoot status. Safe to re-run.

alter table public.photoshoots add column if not exists status text not null default 'completed';
alter table public.photoshoots drop constraint if exists photoshoots_status_check;
alter table public.photoshoots add constraint photoshoots_status_check check (status in ('planned', 'completed'));
