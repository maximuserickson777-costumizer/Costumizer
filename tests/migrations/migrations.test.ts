import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const migrations = ['0001_schema.sql', '0002_storage.sql', '0003_user_stats.sql']

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(read('tests/migrations/stubs.sql'))
  // run twice to prove re-runnability
  for (let i = 0; i < 2; i++) {
    for (const m of migrations) await db.exec(read(`supabase/migrations/${m}`))
  }
})

const uid = (n: number) => `00000000-0000-0000-0000-00000000000${n}`

describe('migrations', () => {
  it('creates a profile when a user signs up', async () => {
    await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"display_name":"Rin"}')`, [uid(1)])
    const r = await db.query<{ display_name: string; currency: string }>(
      `select display_name, currency from public.profiles where id = $1`, [uid(1)])
    expect(r.rows).toEqual([{ display_name: 'Rin', currency: 'USD' }])
  })

  it('computes user_stats', async () => {
    const u = uid(2)
    await db.query(`insert into auth.users (id) values ($1)`, [u])
    const c1 = '10000000-0000-0000-0000-000000000001'
    const c2 = '10000000-0000-0000-0000-000000000002'
    await db.query(
      `insert into cosplays (id, user_id, character_name, status, started_at, finished_at) values
       ($2, $1, 'A', 'completed', '2026-12-01', '2027-01-01'),
       ($3, $1, 'B', 'planning', null, null)`, [u, c1, c2])
    await db.query(
      `insert into items (cosplay_id, user_id, name, mode, status, url) values
       ($2, $1, 'buy done', 'buy', 'done', null),
       ($2, $1, 'make done', 'make', 'done', null),
       ($2, $1, 'make todo', 'make', 'todo', 'https://example.com/x')`, [u, c1])
    await db.query(
      `insert into tasks (cosplay_id, user_id, title, is_done) values ($2, $1, 't', true), ($2, $1, 'u', false)`, [u, c1])
    await db.query(
      `insert into time_logs (cosplay_id, user_id, minutes) values ($2, $1, 30), ($2, $1, 20)`, [u, c1])
    const e = '20000000-0000-0000-0000-000000000001'
    await db.query(`insert into events (id, user_id, name, start_date) values ($2, $1, 'Con', '2027-02-01')`, [u, e])
    await db.query(`insert into cosplay_events (cosplay_id, event_id, user_id) values ($2, $3, $1)`, [u, c1, e])
    const r = await db.query(`select * from public.user_stats where user_id = $1`, [u])
    expect(r.rows[0]).toMatchObject({
      buy_items_done: 1, make_items_done: 1, tasks_done: 1, minutes_logged: 50,
      max_minutes_one_cosplay: 50, cosplays_started: 1, cosplays_completed: 1,
      linked_items: 1, con_ready_events: 1,
    })
  })

  it('returns zeros for a user with no data', async () => {
    const u = uid(3)
    await db.query(`insert into auth.users (id) values ($1)`, [u])
    const r = await db.query(`select * from public.user_stats where user_id = $1`, [u])
    expect(r.rows[0]).toMatchObject({
      buy_items_done: 0, make_items_done: 0, tasks_done: 0, minutes_logged: 0,
      max_minutes_one_cosplay: 0, cosplays_started: 0, cosplays_completed: 0,
      linked_items: 0, con_ready_events: 0,
    })
  })

  it('cascades deletes', async () => {
    const u = uid(4)
    await db.query(`insert into auth.users (id) values ($1)`, [u])
    const c = '10000000-0000-0000-0000-000000000009'
    const e = '20000000-0000-0000-0000-000000000009'
    await db.query(`insert into cosplays (id, user_id, character_name) values ($2, $1, 'X')`, [u, c])
    await db.query(`insert into items (cosplay_id, user_id, name) values ($2, $1, 'i')`, [u, c])
    await db.query(`insert into tasks (cosplay_id, user_id, title) values ($2, $1, 't')`, [u, c])
    await db.query(`insert into time_logs (cosplay_id, user_id, minutes) values ($2, $1, 5)`, [u, c])
    await db.query(`insert into events (id, user_id, name, start_date) values ($2, $1, 'E', '2027-03-01')`, [u, e])
    await db.query(`insert into cosplay_events (cosplay_id, event_id, user_id) values ($2, $3, $1)`, [u, c, e])
    await db.query(`delete from cosplays where id = $1`, [c])
    for (const t of ['items', 'tasks', 'time_logs', 'cosplay_events']) {
      const r = await db.query<{ n: number }>(`select count(*)::int as n from public.${t} where cosplay_id = $1`, [c])
      expect(r.rows[0].n, t).toBe(0)
    }
  })
})
