-- Optional item attribution on crafting time logs. Safe to re-run.

alter table public.time_logs
  add column if not exists item_id uuid references public.items on delete set null;

create index if not exists time_logs_item_id_idx on public.time_logs (item_id);

drop policy if exists "own time_logs" on public.time_logs;
create policy "own time_logs" on public.time_logs for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.cosplays c where c.id = cosplay_id and c.user_id = auth.uid())
    and (item_id is null or exists (select 1 from public.items i where i.id = item_id and i.cosplay_id = cosplay_id and i.user_id = auth.uid()))
  );
