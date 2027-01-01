/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CosplayCover } from '@/components/cosplay/CosplayCover'
import { getSharedCosplay } from '@/lib/data/sharing'
import { refPhotoUrl } from '@/lib/data/photos'
import { coverUrl } from '@/lib/data/storage'
import { formatMinutes, progressPercent } from '@/lib/domain/progress'
import { ITEM_CATEGORIES } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function SharedCosplayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const sb = await createClient()
  const data = await getSharedCosplay(sb, token)
  if (!data) notFound()

  const pct = progressPercent(
    data.items.map((i) => ({ status: i.status, item_steps: i.steps })),
    data.status,
  )
  const cover = coverUrl(sb, data.cover_image_path)
  const doneCount = data.items.filter((i) => i.status === 'done').length

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="font-display text-xl font-bold">Costumizer ✨</Link>
        <Link href="/signup" className="rounded-full bg-candy px-4 py-1.5 font-display text-sm font-semibold text-ink shadow-sm hover:opacity-90">
          Plan your own cosplay →
        </Link>
      </div>

      <header className="sticker !transform-none overflow-hidden p-6" style={data.color ? { borderColor: data.color } : undefined}>
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="mx-auto h-40 w-40 shrink-0 overflow-hidden rounded-3xl border-2 border-ink/10 sm:mx-0">
            <CosplayCover url={cover} name={data.character_name} frame={data.cover_frame} />
          </div>
          <div className="flex flex-1 flex-col gap-2">
            {data.owner_name && <p className="text-xs font-bold uppercase tracking-wide text-ink/60">Build by {data.owner_name}</p>}
            <h1 className="font-display text-3xl font-bold">{[data.character_name, data.variant].filter(Boolean).join(' · ')}</h1>
            <p className="text-ink/70">{data.series || ''}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-mint/60 px-3 py-1">{pct}% done ({doneCount}/{data.items.length})</span>
              {data.minutes_logged > 0 && <span className="rounded-full bg-lilac/30 px-3 py-1">⏱️ {formatMinutes(data.minutes_logged)}</span>}
              {data.started_at && <span className="rounded-full bg-butter/50 px-3 py-1">Started {data.started_at}</span>}
              {data.finished_at && <span className="rounded-full bg-sky/40 px-3 py-1">Finished {data.finished_at}</span>}
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: data.color ?? 'var(--color-candy)' }} />
            </div>
          </div>
        </div>
      </header>

      <section className="sticker !transform-none p-5">
        <h2 className="font-display mb-3 text-2xl font-semibold">Build Checklist 🧵</h2>
        {data.items.length === 0 ? (
          <p className="text-sm text-ink/60">No elements listed yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.items.map((item) => (
              <li key={item.id} className="rounded-2xl border border-ink/10 bg-white/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`font-display font-semibold ${item.status === 'done' ? 'line-through opacity-75' : ''}`}>
                    {item.status === 'done' ? '✅' : item.status === 'in_progress' ? '✂️' : '⬜'} {item.name}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {item.reused_from_item_id && <span className="rounded-full bg-mint/45 px-2 py-0.5">♻️ Wardrobe</span>}
                    <span className="rounded-full bg-lilac/25 px-2 py-0.5">
                      {ITEM_CATEGORIES.find((c) => c.value === item.category)?.label ?? item.category}
                    </span>
                    <span className="rounded-full bg-butter/50 px-2 py-0.5">{item.mode === 'buy' ? '🛒 Buy' : '🪡 Make'}</span>
                  </div>
                </div>
                {item.steps.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 pl-6 text-xs text-ink/75">
                    {item.steps.map((st, idx) => (
                      <li key={idx} className={st.is_done ? 'line-through opacity-70' : ''}>
                        {st.is_done ? '☑' : '☐'} {st.title}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.wip_photos.length > 0 && (
        <section className="sticker !transform-none p-5">
          <h2 className="font-display mb-3 text-2xl font-semibold">WIP Progress Journal 📷</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.wip_photos.map((w, idx) => (
              <figure key={idx} className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
                <img src={refPhotoUrl(sb, w.storage_path)} alt={w.caption ?? 'WIP photo'} className="aspect-[4/3] w-full object-cover" />
                <figcaption className="p-3 text-xs">
                  <span className="font-bold">{w.taken_on}</span>
                  {w.caption && <p className="mt-1 text-ink/80">{w.caption}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {data.ref_photos.length > 0 && (
        <section className="sticker !transform-none p-5">
          <h2 className="font-display mb-3 text-2xl font-semibold">Reference Gallery 🖼️</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.ref_photos.map((p, idx) => (
              <img key={idx} src={refPhotoUrl(sb, p.storage_path)} alt="" className="aspect-square w-full rounded-2xl object-cover" />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
