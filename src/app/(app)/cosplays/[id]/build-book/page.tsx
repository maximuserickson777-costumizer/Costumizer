/* eslint-disable @next/next/no-img-element */
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CosplayCover } from '@/components/cosplay/CosplayCover'
import { PrintBuildBookButton } from '@/components/cosplay/PrintBuildBookButton'
import { getCosplay } from '@/lib/data/cosplays'
import { listSteps } from '@/lib/data/item-steps'
import { listItems } from '@/lib/data/items'
import { listCosplayPhotos, refPhotoUrl } from '@/lib/data/photos'
import { getProfile } from '@/lib/data/profile'
import { coverUrl } from '@/lib/data/storage'
import { listTimeLogs } from '@/lib/data/time-logs'
import { listWipPhotos } from '@/lib/data/wip-photos'
import {
  estimatedTotal, formatMinutes, formatMoney, itemCost, minutesSpent, progressPercent, shippingTotal, spent,
} from '@/lib/domain/progress'
import { ITEM_CATEGORIES, type CosplayPhoto, type ItemStep, type WipPhoto } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function BuildBookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const sb = await createClient()
  const cosplay = await getCosplay(sb, id)
  if (!cosplay) notFound()

  const [items, logs, profile, refPhotos, wipPhotos] = await Promise.all([
    listItems(sb, id),
    listTimeLogs(sb, id),
    getProfile(sb),
    listCosplayPhotos(sb, id).catch(() => [] as CosplayPhoto[]),
    listWipPhotos(sb, id).catch(() => [] as WipPhoto[]),
  ])
  const steps = await listSteps(sb, items.map((i) => i.id)).catch(() => [] as ItemStep[])
  const stepsByItem: Record<string, ItemStep[]> = {}
  for (const st of steps) (stepsByItem[st.item_id] ??= []).push(st)

  const currency = profile.currency || 'USD'
  const cover = coverUrl(sb, cosplay.cover_image_path)
  const pct = progressPercent(items, cosplay.status, stepsByItem)
  const totalSpent = spent(items)
  const est = estimatedTotal(items)
  const ship = shippingTotal(items)
  const mins = minutesSpent(logs)

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/cosplays/${cosplay.id}`} className="text-sm font-semibold underline">← Back to {cosplay.character_name}</Link>
        <PrintBuildBookButton />
      </div>

      <article className="sticker !transform-none flex flex-col gap-6 p-8">
        <header className="flex flex-col gap-5 border-b-2 border-ink/10 pb-6 sm:flex-row">
          <div className="h-44 w-44 shrink-0 overflow-hidden rounded-3xl border-2 border-ink/10">
            <CosplayCover url={cover} name={cosplay.character_name} frame={cosplay.cover_frame} />
          </div>
          <div className="flex flex-1 flex-col gap-2">
            <p className="text-xs font-bold uppercase tracking-widest text-ink/60">Craftsmanship Build Book · Costumizer</p>
            <h1 className="font-display text-4xl font-bold">{cosplay.character_name}</h1>
            <p className="text-lg text-ink/75">{[cosplay.series, cosplay.variant].filter(Boolean).join(' · ') || 'Original / Unlisted Series'}</p>
            {profile.display_name && <p className="text-sm font-semibold">Crafted by {profile.display_name}</p>}
            <dl className="mt-2 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-2xl bg-lilac/15 p-2.5">
                <dt className="text-ink/65">Progress</dt>
                <dd className="font-display text-lg font-bold">{pct}%</dd>
              </div>
              <div className="rounded-2xl bg-mint/25 p-2.5">
                <dt className="text-ink/65">Time Logged</dt>
                <dd className="font-display text-lg font-bold">{formatMinutes(mins)}</dd>
              </div>
              <div className="rounded-2xl bg-butter/35 p-2.5">
                <dt className="text-ink/65">Total Spent</dt>
                <dd className="font-display text-lg font-bold">{formatMoney(totalSpent, currency)}</dd>
              </div>
              <div className="rounded-2xl bg-sky/25 p-2.5">
                <dt className="text-ink/65">Elements</dt>
                <dd className="font-display text-lg font-bold">{items.length}</dd>
              </div>
            </dl>
            {(cosplay.started_at || cosplay.finished_at || est > 0 || ship > 0) && (
              <p className="text-xs text-ink/65">
                {cosplay.started_at && <>Started {cosplay.started_at} · </>}
                {cosplay.finished_at && <>Finished {cosplay.finished_at} · </>}
                {est > 0 && <>Estimated {formatMoney(est, currency)}</>}
                {ship > 0 && <> (incl. {formatMoney(ship, currency)} shipping)</>}
              </p>
            )}
          </div>
        </header>

        {cosplay.notes && (
          <section>
            <h2 className="font-display mb-2 text-xl font-semibold">Build Overview &amp; Notes</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/85">{cosplay.notes}</p>
          </section>
        )}

        <section>
          <h2 className="font-display mb-3 text-xl font-semibold">Materials, Components &amp; Steps</h2>
          {items.length === 0 ? (
            <p className="text-sm text-ink/60">No elements recorded.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {items.map((item) => {
                const itemSteps = stepsByItem[item.id] ?? []
                return (
                  <div key={item.id} className="rounded-2xl border border-ink/15 p-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-display text-base font-semibold">{item.name}</span>
                        <span className="ml-2 text-xs text-ink/65">
                          {ITEM_CATEGORIES.find((c) => c.value === item.category)?.label ?? item.category} · {item.mode === 'make' ? 'Made' : 'Bought'}
                          {item.reused_from_item_id ? ' · Reused from wardrobe' : ''}
                          {item.store ? ` · ${item.store}` : ''}
                        </span>
                      </div>
                      <span className="text-sm font-semibold">
                        {item.price != null ? formatMoney(itemCost(item), currency) : '—'}
                      </span>
                    </div>
                    {item.notes && <p className="mt-1 text-xs text-ink/75">{item.notes}</p>}
                    {itemSteps.length > 0 && (
                      <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs text-ink/80">
                        {itemSteps.map((st) => (
                          <li key={st.id}>{st.title} {st.is_done ? '✓' : ''}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {refPhotos.length > 0 && (
          <section>
            <h2 className="font-display mb-3 text-xl font-semibold">Character Reference Photos</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {refPhotos.map((p) => (
                <img key={p.id} src={refPhotoUrl(sb, p.storage_path)} alt="" className="aspect-square w-full rounded-2xl object-cover" />
              ))}
            </div>
          </section>
        )}

        {wipPhotos.length > 0 && (
          <section>
            <h2 className="font-display mb-3 text-xl font-semibold">Work-in-Progress Photo Log</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {[...wipPhotos].reverse().map((w) => (
                <figure key={w.id} className="overflow-hidden rounded-2xl border border-ink/15">
                  <img src={refPhotoUrl(sb, w.storage_path)} alt={w.caption ?? 'WIP'} className="aspect-[4/3] w-full object-cover" />
                  <figcaption className="p-3 text-xs">
                    <strong className="block">{w.taken_on}</strong>
                    {w.caption && <span className="text-ink/80">{w.caption}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  )
}
