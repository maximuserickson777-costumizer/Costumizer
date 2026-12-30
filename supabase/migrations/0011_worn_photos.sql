-- After-con worn photos on event-cosplay assignments. Safe to re-run.

alter table public.cosplay_events add column if not exists worn_photo_path text;
alter table public.cosplay_events add column if not exists worn_photo_frame jsonb;
