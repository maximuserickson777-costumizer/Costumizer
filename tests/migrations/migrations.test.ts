import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const migrations = ['0001_schema.sql', '0002_storage.sql', '0003_user_stats.sql', '0004_preferences.sql', '0005_steps_and_order.sql', '0006_photos_fixes_badges.sql', '0007_time_log_item.sql', '0008_image_framing.sql', '0009_list_view.sql', '0010_costumizer_pro.sql', '0011_worn_photos.sql', '0012_photoshoots.sql', '0013_photoshoot_status.sql', '0014_cosplay_polish.sql']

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

  it('adds preference columns with defaults and a view check', async () => {
    const r = await db.query(`select onboarded, default_view, celebrations from public.profiles where id = $1`, [uid(1)])
    expect(r.rows).toEqual([{ onboarded: false, default_view: 'cards', celebrations: true }])
    await expect(db.query(`update public.profiles set default_view = 'grid' where id = $1`, [uid(1)])).rejects.toThrow()
    await db.query(`update public.profiles set default_view = 'bubbles' where id = $1`, [uid(1)])
    await db.query(`update public.profiles set default_view = 'list' where id = $1`, [uid(1)])
  })

  it('adds category_order and item_steps', async () => {
    const c = await db.query(`select column_name from information_schema.columns where table_name = 'cosplays' and column_name = 'category_order'`)
    expect(c.rows).toHaveLength(1)
    const t = await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'item_steps'`)
    expect(t.rows.map((r) => r.column_name)).toEqual(
      expect.arrayContaining(['id', 'user_id', 'item_id', 'title', 'is_done', 'done_at', 'position']))
  })

  it('allows 10 MB cover and reference photo uploads', async () => {
    const r = await db.query(`select id, file_size_limit::int as n from storage.buckets where id in ('cosplay-covers', 'reference-photos') order by id`)
    expect(r.rows).toEqual([
      { id: 'cosplay-covers', n: 10485760 },
      { id: 'reference-photos', n: 10485760 },
    ])
  })

  it('creates cosplay_photos, item_photos, and cosplay_fixes tables', async () => {
    for (const table of ['cosplay_photos', 'item_photos', 'cosplay_fixes']) {
      const r = await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = $1`, [table])
      expect(r.rows.length, table).toBeGreaterThan(0)
    }
    const cf = await db.query(`select column_name from information_schema.columns where table_name = 'cosplays' and column_name = 'cover_frame'`)
    expect(cf.rows).toHaveLength(1)
    const pf = await db.query(`select column_name from information_schema.columns where table_name = 'cosplay_photos' and column_name = 'frame'`)
    expect(pf.rows).toHaveLength(1)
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
      steps_done: 0, reference_photos_count: 0, fixes_done: 0,
      total_cosplays: 2, favourite_cosplays: 0, events_planned: 1, distinct_categories_done: 1,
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

describe('row level security', () => {
  const A = uid(5), B = uid(6)
  const cA = '10000000-0000-0000-0000-0000000000a1'
  const eA = '20000000-0000-0000-0000-0000000000a1'
  const eB = '20000000-0000-0000-0000-0000000000b1'
  const cB = '10000000-0000-0000-0000-0000000000b1'

  const as = async (u: string) => {
    await db.exec('reset role')
    await db.query(`select set_config('test.uid', $1, false)`, [u])
    await db.exec('set role authenticated')
  }

  beforeAll(async () => {
    await db.exec('reset role')
    await db.query(`insert into auth.users (id) values ($1), ($2)`, [A, B])
    await db.query(`insert into cosplays (id, user_id, character_name, status, started_at, finished_at) values ($1, $2, 'A', 'completed', '2026-12-01', '2027-01-01'), ($3, $4, 'B', 'planning', null, null)`, [cA, A, cB, B])
    await db.query(`insert into items (cosplay_id, user_id, name, status, mode) values ($1, $2, 'ai', 'done', 'buy')`, [cA, A])
    await db.query(`insert into events (id, user_id, name, start_date) values ($1, $2, 'EA', '2027-02-01'), ($3, $4, 'EB', '2027-02-01')`, [eA, A, eB, B])
  })

  it('hides and protects other users rows', async () => {
    await as(B)
    expect((await db.query(`select * from cosplays where id = $1`, [cA])).rows).toHaveLength(0)
    expect((await db.query(`select * from items where cosplay_id = $1`, [cA])).rows).toHaveLength(0)
    expect((await db.query(`select * from user_stats where user_id = $1`, [A])).rows).toHaveLength(0)
    expect((await db.query(`select * from user_stats`)).rows).toHaveLength(1)
    await db.query(`update cosplays set character_name = 'hacked' where id = $1`, [cA])
    await db.query(`delete from cosplays where id = $1`, [cA])
    await db.exec('reset role')
    const r = await db.query<{ character_name: string }>(`select character_name from cosplays where id = $1`, [cA])
    expect(r.rows).toEqual([{ character_name: 'A' }])
  })

  it('lets a user insert into their own cosplay', async () => {
    await as(B)
    await db.query(`insert into items (cosplay_id, user_id, name) values ($1, $2, 'ok')`, [cB, B])
    await db.query(`insert into cosplay_events (cosplay_id, event_id, user_id) values ($1, $2, $3)`, [cB, eB, B])
  })

  it('rejects attaching rows to another users cosplay or event', async () => {
    await as(B)
    await expect(db.query(`insert into items (cosplay_id, user_id, name) values ($1, $2, 'x')`, [cA, B])).rejects.toThrow()
    await expect(db.query(`insert into tasks (cosplay_id, user_id, title) values ($1, $2, 'x')`, [cA, B])).rejects.toThrow()
    await expect(db.query(`insert into time_logs (cosplay_id, user_id, minutes) values ($1, $2, 5)`, [cA, B])).rejects.toThrow()
    await expect(db.query(`insert into cosplay_events (cosplay_id, event_id, user_id) values ($1, $2, $3)`, [cB, eA, B])).rejects.toThrow()
    await expect(db.query(`insert into cosplay_events (cosplay_id, event_id, user_id) values ($1, $2, $3)`, [cA, eB, B])).rejects.toThrow()
  })

  it('scopes item_steps to the owner and rejects cross-user inserts', async () => {
    await db.exec('reset role')
    const iA = '30000000-0000-0000-0000-0000000000a1'
    const iB = '30000000-0000-0000-0000-0000000000b1'
    await db.query(`insert into items (id, cosplay_id, user_id, name) values ($1, $2, $3, 'ia'), ($4, $5, $6, 'ib')`, [iA, cA, A, iB, cB, B])
    await as(B)
    await db.query(`insert into item_steps (item_id, user_id, title) values ($1, $2, 'mine')`, [iB, B])
    await expect(db.query(`insert into item_steps (item_id, user_id, title) values ($1, $2, 'x')`, [iA, B])).rejects.toThrow()
    await expect(db.query(`insert into item_steps (item_id, user_id, title) values ($1, $2, 'x')`, [iB, A])).rejects.toThrow()
    await db.exec('reset role')
    await db.query(`insert into item_steps (item_id, user_id, title) values ($1, $2, 'a-step')`, [iA, A])
    await as(B)
    const r = await db.query<{ title: string }>(`select title from item_steps`)
    expect(r.rows).toEqual([{ title: 'mine' }])
    await db.exec('reset role')
  })

  it('scopes cosplay_photos, item_photos, and cosplay_fixes with RLS', async () => {
    await db.exec('reset role')
    const iA = '30000000-0000-0000-0000-0000000000a2'
    const iB = '30000000-0000-0000-0000-0000000000b2'
    await db.query(`insert into items (id, cosplay_id, user_id, name) values ($1, $2, $3, 'ia2'), ($4, $5, $6, 'ib2')`, [iA, cA, A, iB, cB, B])
    await as(B)
    await db.query(`insert into cosplay_photos (cosplay_id, user_id, storage_path) values ($1, $2, 'b/c.png')`, [cB, B])
    await db.query(`insert into item_photos (item_id, user_id, storage_path) values ($1, $2, 'b/i.png')`, [iB, B])
    await db.query(`insert into cosplay_fixes (cosplay_id, user_id, kind, item_id, title) values ($1, $2, 'fix', $3, 'glue gem')`, [cB, B, iB])
    await db.query(`insert into cosplay_fixes (cosplay_id, user_id, kind, item_id, title) values ($1, $2, 'new_item', null, 'spare pins')`, [cB, B])
    await db.query(`insert into time_logs (cosplay_id, user_id, item_id, minutes) values ($1, $2, $3, 15)`, [cB, B, iB])
    await db.query(`insert into time_logs (cosplay_id, user_id, item_id, minutes) values ($1, $2, null, 20)`, [cB, B])
    await expect(db.query(`insert into time_logs (cosplay_id, user_id, item_id, minutes) values ($1, $2, $3, 10)`, [cB, B, iA])).rejects.toThrow()
    await expect(db.query(`insert into cosplay_photos (cosplay_id, user_id, storage_path) values ($1, $2, 'x.png')`, [cA, B])).rejects.toThrow()
    await expect(db.query(`insert into item_photos (item_id, user_id, storage_path) values ($1, $2, 'x.png')`, [iA, B])).rejects.toThrow()
    await expect(db.query(`insert into cosplay_fixes (cosplay_id, user_id, kind, item_id, title) values ($1, $2, 'fix', $3, 'bad')`, [cB, B, iA])).rejects.toThrow()
    await expect(db.query(`insert into cosplay_fixes (cosplay_id, user_id, kind, title) values ($1, $2, 'invalid', 'bad')`, [cB, B])).rejects.toThrow()
    await db.query(`insert into storage.objects (bucket_id, name) values ('reference-photos', $1)`, [`${B}/ref.png`])
    await expect(db.query(`insert into storage.objects (bucket_id, name) values ('reference-photos', $1)`, [`${A}/evil.png`])).rejects.toThrow()
    await db.exec('reset role')
  })

  it('restricts storage writes to the own folder', async () => {
    await as(B)
    await db.query(`insert into storage.objects (bucket_id, name) values ('cosplay-covers', $1)`, [`${B}/me.png`])
    await expect(db.query(`insert into storage.objects (bucket_id, name) values ('cosplay-covers', $1)`, [`${A}/evil.png`])).rejects.toThrow()
  })

  it('lets a user list only their own folder in storage', async () => {
    await db.exec('reset role')
    await db.query(`insert into storage.objects (bucket_id, name) values ('cosplay-covers', $1)`, [`${A}/a.png`])
    await as(B)
    const r = await db.query<{ name: string }>(`select name from storage.objects`)
    expect(r.rows.length).toBeGreaterThan(0)
    expect(r.rows.every((o) => o.name.startsWith(`${B}/`))).toBe(true)
    await db.exec('reset role')
  })

  it('enforces RLS on wip_photos, event_packing_items, reused items, and public share RPCs (0010)', async () => {
    await db.exec('reset role')
    const iA = '30000000-0000-0000-0000-0000000000c1'
    const iB = '30000000-0000-0000-0000-0000000000c2'
    await db.query(`insert into items (id, cosplay_id, user_id, name, status) values ($1, $2, $3, 'bootsA', 'done'), ($4, $5, $6, 'bootsB', 'done')`, [iA, cA, A, iB, cB, B])
    await db.query(`update cosplays set share_token = 'tok_cosplay_12345' where id = $1`, [cA])
    await db.query(`update events set share_token = 'tok_event_12345' where id = $1`, [eA])
    await db.query(`insert into cosplay_events (cosplay_id, event_id, user_id) values ($1, $2, $3) on conflict do nothing`, [cA, eA, A])

    await as(B)
    // Own reused item succeeds; reusing A's item fails
    await db.query(`insert into items (cosplay_id, user_id, name, reused_from_item_id, estimated_price, shipping_cost, expires_on) values ($1, $2, 'reused boots', $3, 50, 5, '2028-01-01')`, [cB, B, iB])
    await expect(db.query(`insert into items (cosplay_id, user_id, name, reused_from_item_id) values ($1, $2, 'stolen', $3)`, [cB, B, iA])).rejects.toThrow()

    // WIP photos RLS
    await db.query(`insert into wip_photos (cosplay_id, user_id, item_id, storage_path, caption) values ($1, $2, $3, 'b/wip.png', 'primed')`, [cB, B, iB])
    await expect(db.query(`insert into wip_photos (cosplay_id, user_id, storage_path) values ($1, $2, 'x.png')`, [cA, B])).rejects.toThrow()
    await expect(db.query(`insert into wip_photos (cosplay_id, user_id, item_id, storage_path) values ($1, $2, $3, 'x.png')`, [cB, B, iA])).rejects.toThrow()

    // Event packing items RLS
    await db.query(`insert into event_packing_items (event_id, user_id, cosplay_id, category, title) values ($1, $2, $3, 'emergency', 'Safety pins')`, [eB, B, cB])
    await expect(db.query(`insert into event_packing_items (event_id, user_id, title) values ($1, $2, 'evil')`, [eA, B])).rejects.toThrow()
    await expect(db.query(`insert into event_packing_items (event_id, user_id, cosplay_id, title) values ($1, $2, $3, 'evil')`, [eB, B, cA])).rejects.toThrow()

    // Anon share RPCs
    await db.exec('reset role')
    await db.exec('set role anon')
    const sc = await db.query<{ data: { character_name: string } | null }>(`select public.get_shared_cosplay('tok_cosplay_12345') as data`)
    expect(sc.rows[0].data?.character_name).toBe('A')
    const se = await db.query<{ data: { name: string; cosplays: unknown[] } | null }>(`select public.get_shared_event('tok_event_12345') as data`)
    expect(se.rows[0].data?.name).toBe('EA')
    expect(se.rows[0].data?.cosplays).toHaveLength(1)
    const missing = await db.query<{ data: unknown }>(`select public.get_shared_cosplay('invalid_token_999') as data`)
    expect(missing.rows[0].data).toBeNull()
    await db.exec('reset role')
  })

  it('enforces RLS on photoshoots and photoshoot_photos (0012)', async () => {
    await db.exec('reset role')
    const sA = '40000000-0000-0000-0000-0000000000a1'
    const sB = '40000000-0000-0000-0000-0000000000b1'
    await db.query(`insert into photoshoots (id, user_id, cosplay_id, title, location, shoot_date, photographer) values ($1, $2, $3, 'Forest Shoot', 'Park', '2027-05-01', 'Alex')`, [sA, A, cA])

    await as(B)
    expect((await db.query(`select * from photoshoots where id = $1`, [sA])).rows).toHaveLength(0)
    await db.query(`insert into photoshoots (id, user_id, cosplay_id, title) values ($1, $2, $3, 'Studio Shoot')`, [sB, B, cB])
    await expect(db.query(`insert into photoshoots (user_id, cosplay_id, title) values ($1, $2, 'Evil')`, [B, cA])).rejects.toThrow()

    await db.query(`insert into photoshoot_photos (photoshoot_id, user_id, storage_path, position) values ($1, $2, 'b/s1.png', 0)`, [sB, B])
    await expect(db.query(`insert into photoshoot_photos (photoshoot_id, user_id, storage_path, position) values ($1, $2, 'b/evil.png', 0)`, [sA, B])).rejects.toThrow()
    await db.exec('reset role')
  })
})
