-- Per-user aggregate stats (drives achievements). security_invoker so RLS applies. Safe to re-run.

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
  ), 0)::int as con_ready_events
from public.profiles p;

grant select on public.user_stats to authenticated;
