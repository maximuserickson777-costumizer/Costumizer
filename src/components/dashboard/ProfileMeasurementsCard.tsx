'use client'

import Link from 'next/link'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { Copy, Pencil, Ruler, Sparkles } from 'lucide-react'
import { MeasurementsCard } from '@/components/settings/MeasurementsCard'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { BADGES, earnedBadges } from '@/lib/domain/gamification'
import type { Measurements, Profile, UserStats } from '@/lib/domain/types'

const LOCAL_KEY = 'costumizer.measurements'
const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb)
  return () => window.removeEventListener('storage', cb)
}
const getSnapshot = () => { try { return localStorage.getItem(LOCAL_KEY) } catch { return null } }
const getServerSnapshot = () => null

const SUMMARY_FIELDS: [keyof Measurements, string][] = [
  ['height', 'Height'],
  ['chest', 'Chest'],
  ['waist', 'Waist'],
  ['hips', 'Hips'],
  ['shoulders', 'Shoulders'],
  ['inseam', 'Inseam'],
  ['shoe_size', 'Shoe'],
  ['head', 'Head'],
  ['wig_cap', 'Wig cap'],
  ['contacts_bc', 'BC'],
  ['contacts_dia', 'DIA'],
  ['contacts_power', 'Rx'],
]

export function ProfileMeasurementsCard({
  profile,
  stats,
  cosplayCount,
  eventCount,
}: {
  profile: Profile
  stats: UserStats
  cosplayCount: number
  eventCount: number
}) {
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const localRaw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const measurements = useMemo<Measurements | null>(() => {
    if (profile.measurements) return profile.measurements
    if (localRaw) {
      try { return JSON.parse(localRaw) as Measurements } catch { /* ignore */ }
    }
    return null
  }, [profile.measurements, localRaw])

  const filled = useMemo(
    () => (measurements ? SUMMARY_FIELDS.filter(([k]) => Boolean(measurements[k])) : []),
    [measurements],
  )

  const earned = useMemo(() => earnedBadges(stats), [stats])
  const badgePct = BADGES.length > 0 ? Math.round((earned.length / BADGES.length) * 100) : 0
  const name = profile.display_name?.trim() || 'Cosplayer'
  const initial = name.slice(0, 1).toUpperCase()

  function copyMeasurements() {
    if (!measurements || filled.length === 0) return
    const lines = [
      `${name} — Sizing Card (${measurements.unit})`,
      ...filled.map(([k, label]) => `${label}: ${measurements[k]}`),
      ...(measurements.notes ? [`Notes: ${measurements.notes}`] : []),
    ]
    void navigator.clipboard?.writeText(lines.join('\n'))
    toast({ title: 'Measurements copied to clipboard!', emoji: '📋' })
  }

  return (
    <section aria-label="Cosplayer profile and measurements" className="sticker !transform-none overflow-hidden p-5">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* User Profile Spotlight */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5 lg:border-r lg:border-ink/10 lg:pr-5">
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-white font-display text-2xl font-bold text-ink shadow-md"
              style={{ background: 'linear-gradient(135deg, var(--color-candy), var(--color-lilac), var(--color-sky))' }}
              aria-hidden="true"
            >
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display truncate text-2xl font-bold">{name}</h2>
                <span className="rounded-full bg-butter/70 px-2.5 py-0.5 text-xs font-bold">
                  🏅 {earned.length}/{BADGES.length} badges
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ink/70">
                {cosplayCount} cosplay{cosplayCount === 1 ? '' : 's'} · {eventCount} event{eventCount === 1 ? '' : 's'} · {profile.currency || 'USD'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-ink/75">
              <span className="inline-flex items-center gap-1"><Sparkles size={13} aria-hidden /> Badge collection</span>
              <span>{badgePct}% unlocked</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${badgePct}%`, background: 'linear-gradient(90deg, var(--color-lilac), var(--color-candy))' }}
              />
            </div>
            {earned.length > 0 && (
              <div className="mt-0.5 flex flex-wrap gap-1">
                {earned.slice(0, 4).map((b) => (
                  <span key={b.code} className="rounded-full bg-lilac/20 px-2 py-0.5 text-[11px] font-semibold">
                    {b.emoji} {b.name}
                  </span>
                ))}
                {earned.length > 4 && (
                  <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[11px] font-semibold">
                    +{earned.length - 4} more
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/cosplays/new" className="rounded-full bg-candy px-3.5 py-1.5 font-display text-xs font-semibold text-ink shadow-sm hover:opacity-90">
              ＋ New cosplay
            </Link>
            <Link href="/settings" className="rounded-full bg-lilac/25 px-3.5 py-1.5 text-xs font-semibold hover:bg-lilac/40">
              Edit profile ⚙️
            </Link>
          </div>
        </div>

        {/* Measurements Quick-Access */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="font-display flex items-center gap-1.5 text-lg font-semibold">
                <Ruler size={18} aria-hidden /> My Measurements
              </h3>
              {measurements && (
                <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-[11px] font-bold uppercase">
                  {measurements.unit}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {filled.length > 0 && (
                <Button size="sm" variant="ghost" onClick={copyMeasurements}>
                  <Copy size={14} aria-hidden /> Copy
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <Pencil size={14} aria-hidden /> {filled.length > 0 ? 'Edit' : 'Add sizes'}
              </Button>
            </div>
          </div>

          {filled.length > 0 ? (
            <>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {filled.map(([key, label]) => (
                  <div key={key} className="rounded-2xl border border-ink/10 bg-white/75 px-3 py-2">
                    <dt className="text-[11px] font-semibold text-ink/60">{label}</dt>
                    <dd className="truncate font-display text-sm font-bold">{measurements?.[key]}</dd>
                  </div>
                ))}
              </dl>
              {measurements?.notes && (
                <p className="rounded-2xl bg-butter/30 px-3 py-2 text-xs text-ink/85">{measurements.notes}</p>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 bg-white/50 p-5 text-center">
              <p className="text-sm font-semibold">No measurements saved yet 📏</p>
              <p className="max-w-sm text-xs text-ink/70">
                Save your chest, waist, hips, shoe size, wig cap, and contact lens specs once — keep them 1 tap away on your dashboard and shopping list!
              </p>
              <Button size="sm" onClick={() => setEditing(true)}>Set up sizing card</Button>
            </div>
          )}
        </div>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="My Measurements 📏" size="lg">
        <MeasurementsCard initial={measurements} />
      </Modal>
    </section>
  )
}
