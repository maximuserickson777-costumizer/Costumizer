-- Non-destructive framing (focal point + zoom) for cosplay covers and reference photos. Safe to re-run.

alter table public.cosplays add column if not exists cover_frame jsonb;
alter table public.cosplay_photos add column if not exists frame jsonb;
alter table public.item_photos add column if not exists frame jsonb;
