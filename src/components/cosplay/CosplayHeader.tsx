'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useState, type DragEvent } from 'react'
import { Archive, ArchiveRestore, BookOpen, Crop, Link2, Pencil, Share2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ImageFrameModal } from '@/components/ui/ImageFrameModal'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { useToday } from '@/components/ui/useToday'
import { validateCoverFile } from '@/lib/data/cosplay-helpers'
import { crunchPace, deadlineLabel, effectiveDeadline, elapsedLabel, isDeadlineUrgent, validateFinishDate, validateStartDate } from '@/lib/domain/dates'
import {
  budgetRemaining, estimatedTotal, formatMinutes, formatMoney, minutesSpent, progressPercent, shippingTotal, spent, todayLocal,
} from '@/lib/domain/progress'
import type { Cosplay, EventDeadlineLink, ImageFrame, Item, ItemStep, TimeLog } from '@/lib/domain/types'
import { CosplayCover } from './CosplayCover'
import { CosplayForm } from './CosplayForm'
import { STATUS_LABELS } from './CosplayCard'

export type CosplayHeaderProps = {
  cosplay: Cosplay
  coverUrl: string | null
  items: Pick<Item, 'id' | 'mode' | 'price' | 'estimated_price' | 'shipping_cost' | 'quantity' | 'status'>[]
  stepsByItem: Record<string, ItemStep[]>
  logs: Pick<TimeLog, 'minutes'>[]
  eventDeadlines?: EventDeadlineLink[]
  currency: string
  busy: boolean
  /** Called with the chosen start date (YYYY-MM-DD). */
  onStart: (date: string) => Promise<void> | void
  /** Called with the chosen finish date (YYYY-MM-DD). */
  onComplete: (date: string) => Promise<void> | void
  onReopen: () => void
  onToggleFavourite: () => void
  onSetBudget: () => void
  onToggleArchive: () => void
  onToggleShare: () => Promise<void> | void
  onSaved: (c: Cosplay) => void
  onDelete: () => Promise<void> | void
  onCoverFile: (file: File, frame: ImageFrame) => Promise<void> | void
  onCoverFrame: (frame: ImageFrame) => Promise<void> | void
}

const STATUS_STYLES = { planning: 'bg-butter/60', in_progress: 'bg-sky/60', completed: 'bg-mint/70' } as const

export function CosplayHeader(p: CosplayHeaderProps) {
  const { cosplay: c } = p
  const coverInput = useId()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [dateModal, setDateModal] = useState<{ kind: 'start' | 'complete'; value: string; error: string | null } | null>(null)
  const [coverDragOver, setCoverDragOver] = useState(false)
  const [pendingCover, setPendingCover] = useState<File | null>(null)
  const [coverError, setCoverError] = useState<string | null>(null)
  const [framingExisting, setFramingExisting] = useState(false)
  const [savingCover, setSavingCover] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const pendingCoverUrl = useMemo(() => (pendingCover ? URL.createObjectURL(pendingCover) : null), [pendingCover])
  useEffect(() => {
    return () => { if (pendingCoverUrl) URL.revokeObjectURL(pendingCoverUrl) }
  }, [pendingCoverUrl])

  const pct = progressPercent(p.items, c.status, p.stepsByItem)
  const total = spent(p.items)
  const est = estimatedTotal(p.items)
  const ship = shippingTotal(p.items)
  const left = budgetRemaining(c.budget, total)
  const totalMins = minutesSpent(p.logs)
  // Day/hour counters depend on the viewer's local clock, so render after hydration only.
  const today = useToday()
  const resolvedDeadline = today ? effectiveDeadline(c.deadline, p.eventDeadlines) : null
  const urgent = today ? isDeadlineUrgent(resolvedDeadline, c.status) : false
  const countdown = today ? deadlineLabel(resolvedDeadline, c.status) : null
  const elapsed = today ? elapsedLabel(c.started_at, c.finished_at, c.status) : null
  const doneCount = p.items.filter((i) => i.status === 'done').length
  const pace = today ? crunchPace(p.items.length - doneCount, resolvedDeadline, c.status) : null
  const buyItems = p.items.filter((i) => i.mode === 'buy')
  const makeItems = p.items.filter((i) => i.mode === 'make')
  const buyDone = buyItems.filter((i) => i.status === 'done').length
  const makeDone = makeItems.filter((i) => i.status === 'done').length
  const allSteps = Object.values(p.stepsByItem).flat()
  const stepsDone = allSteps.filter((s) => s.is_done).length
  const buyShare = p.items.length > 0 ? Math.round((buyItems.length / p.items.length) * 100) : 50
  const accent = c.color ?? undefined
  const showMoney = c.budget !== null || total > 0 || est > 0

  function stageCoverFile(file: File | null) {
    if (!file) return
    const problem = validateCoverFile(file)
    if (problem) { setCoverError(problem); return }
    setCoverError(null)
    setPendingCover(file)
  }

  function handleCoverDragOver(e: DragEvent<HTMLDivElement>) {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    setCoverDragOver(true)
  }

  function handleCoverDrop(e: DragEvent<HTMLDivElement>) {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    setCoverDragOver(false)
    const dropped = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/')) ?? e.dataTransfer.files[0] ?? null
    stageCoverFile(dropped)
  }

  async function saveNewCover(frame: ImageFrame) {
    if (!pendingCover) return
    setSavingCover(true)
    try {
      await p.onCoverFile(pendingCover, frame)
      setPendingCover(null)
    } finally {
      setSavingCover(false)
    }
  }

  async function saveExistingFrame(frame: ImageFrame) {
    setSavingCover(true)
    try {
      await p.onCoverFrame(frame)
      setFramingExisting(false)
    } finally {
      setSavingCover(false)
    }
  }

  const openDate = (kind: 'start' | 'complete') => setDateModal({ kind, value: todayLocal(), error: null })
  async function confirmDate() {
    if (!dateModal) return
    const error = dateModal.kind === 'start'
      ? validateStartDate(dateModal.value)
      : validateFinishDate(dateModal.value)
    if (error) { setDateModal({ ...dateModal, error }); return }
    const { kind, value } = dateModal
    setDateModal(null)
    await (kind === 'start' ? p.onStart(value) : p.onComplete(value))
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Link href="/cosplays" className="text-sm font-semibold underline">← All cosplays</Link>
      </div>
      <header className="sticker !transform-none overflow-hidden" style={accent ? { borderColor: accent } : undefined}>
      <div className="flex flex-col gap-5 p-5 sm:flex-row">
        <div className="mx-auto flex shrink-0 flex-col items-center gap-1 sm:mx-0">
          <div
            onDragOver={handleCoverDragOver}
            onDragEnter={handleCoverDragOver}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setCoverDragOver(false) }}
            onDrop={handleCoverDrop}
            className={`relative h-40 w-40 overflow-hidden rounded-3xl border-2 transition ${
              coverDragOver ? 'border-candy ring-4 ring-candy/30' : 'border-ink/10'
            }`}
          >
            {p.coverUrl ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={`View ${c.character_name} cover photo`}
                className="block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
              >
                <CosplayCover url={p.coverUrl} name={c.character_name} frame={c.cover_frame} />
              </button>
            ) : (
              <CosplayCover url={null} name={c.character_name} />
            )}
            {p.coverUrl && (
              <button
                type="button"
                onClick={() => setFramingExisting(true)}
                aria-label="Frame cover photo"
                className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink shadow hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink"
              >
                <Crop size={14} aria-hidden />
              </button>
            )}
            <label
              htmlFor={coverInput}
              className="absolute inset-x-0 bottom-0 cursor-pointer bg-ink/60 py-1 text-center text-xs font-semibold text-white focus-within:bg-ink/80 hover:bg-ink/75"
            >
              {coverDragOver ? 'Drop cover ✨' : '📸 Change cover'}
            </label>
            <input
              id={coverInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only"
              onChange={(e) => { stageCoverFile(e.target.files?.[0] ?? null); e.target.value = '' }}
            />
          </div>
          {coverError && <p role="alert" className="max-w-40 text-center text-xs text-red-600">{coverError}</p>}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display break-words text-3xl font-bold">
                {[c.character_name, c.variant].filter(Boolean).join(' · ')}
              </h1>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLES[c.status]}`}>{STATUS_LABELS[c.status]}</span>
              {c.is_archived && <span className="rounded-full bg-ink/10 px-3 py-1 text-xs font-bold">📦 Archived</span>}
            </div>
            <p className="text-ink/70">{c.series || 'No series yet'}</p>
            {(c.started_at || c.finished_at || elapsed) && (
              <p className="text-xs text-ink/65">
                {c.started_at && <>Started {c.started_at}</>}
                {c.started_at && c.finished_at && ' · '}
                {c.finished_at && <>Finished {c.finished_at}</>}
                {(c.started_at || c.finished_at) && elapsed && ' · '}
                {elapsed && <span className="font-semibold text-ink/80">🗓️ {elapsed}</span>}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {c.status === 'planning' && <Button onClick={() => openDate('start')} disabled={p.busy}>Start cosplay ✂️</Button>}
            {(c.status === 'planning' || c.status === 'in_progress') && (
              <Button variant={c.status === 'planning' ? 'secondary' : 'primary'} onClick={() => openDate('complete')} disabled={p.busy}>Mark complete 🎉</Button>
            )}
            {c.status === 'completed' && <Button variant="secondary" onClick={p.onReopen} disabled={p.busy}>Reopen</Button>}
            <Button variant="ghost" size="sm" onClick={p.onToggleFavourite} aria-pressed={c.is_favourite}>
              <span aria-hidden="true">{c.is_favourite ? '⭐' : '☆'}</span> {c.is_favourite ? 'Unfavourite' : 'Favourite'}
            </Button>
            <Button variant="ghost" size="sm" onClick={p.onToggleArchive}>
              {c.is_archived ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />} {c.is_archived ? 'Unarchive' : 'Archive'}
            </Button>
            <Button variant="ghost" size="sm" onClick={p.onToggleShare}>
              {c.share_token ? <Link2 size={16} aria-hidden /> : <Share2 size={16} aria-hidden />} {c.share_token ? 'Shared link' : 'Share'}
            </Button>
            <Link
              href={`/cosplays/${c.id}/build-book`}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink"
            >
              <BookOpen size={16} aria-hidden /> Build Book
            </Link>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden /> Edit</Button>
            <Button variant="danger" size="sm" onClick={() => setConfirming(true)}><Trash2 size={16} aria-hidden /> Delete</Button>
          </div>
        </div>

        <aside
          aria-label="Cosplay summary"
          className="flex shrink-0 items-center gap-3.5 rounded-3xl border-2 border-ink/10 bg-gradient-to-br from-lilac/15 via-white to-candy/15 px-4 py-3 sm:self-center"
        >
          <ProgressRing value={pct} size={80} stroke={8} color={accent ?? 'var(--color-candy)'} decorative>
            <span className="font-display text-lg font-bold tabular-nums">{pct}%</span>
          </ProgressRing>
          <div className="flex min-w-[138px] flex-col gap-1.5 text-xs">
            <div className="flex items-center justify-between gap-3 font-semibold">
              <span className="text-ink/70">Elements</span>
              <span className="tabular-nums">{doneCount}/{p.items.length}</span>
            </div>
            {p.items.length > 0 && (
              <div className="flex flex-col gap-1">
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-ink/10"
                  role="img"
                  aria-label={`Buy elements: ${buyItems.length} (${buyShare}%), Make elements: ${makeItems.length} (${100 - buyShare}%)`}
                >
                  <div
                    className="h-full bg-butter transition-all"
                    style={{ width: `${buyShare}%` }}
                    title={`Buy: ${buyDone}/${buyItems.length} done (${buyShare}% of elements)`}
                  />
                  <div
                    className="h-full bg-lilac transition-all"
                    style={{ width: `${100 - buyShare}%` }}
                    title={`Make: ${makeDone}/${makeItems.length} done (${100 - buyShare}% of elements)`}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-ink/75 tabular-nums">
                  <span className="inline-flex items-center gap-1" title="Bought elements (done / total)">
                    <span className="inline-block h-2 w-2 rounded-full bg-butter ring-1 ring-ink/20" aria-hidden="true" />
                    Buy {buyDone}/{buyItems.length}
                  </span>
                  <span className="inline-flex items-center gap-1" title="Made elements (done / total)">
                    <span className="inline-block h-2 w-2 rounded-full bg-lilac ring-1 ring-ink/20" aria-hidden="true" />
                    Make {makeDone}/{makeItems.length}
                  </span>
                </div>
              </div>
            )}
            {allSteps.length > 0 && (
              <div className="flex items-center justify-between gap-3 font-semibold text-ink/75">
                <span>Steps</span>
                <span className="tabular-nums">{stepsDone}/{allSteps.length}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-ink/10 pt-1 font-semibold text-ink/80">
              <span>⏱️ {formatMinutes(totalMins)}</span>
              {showMoney && <span>{formatMoney(total, p.currency)}</span>}
            </div>
          </div>
        </aside>
      </div>

      <div className="flex flex-col gap-3 border-t-2 border-ink/10 bg-white/60 p-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <p className="font-display flex items-baseline gap-3">
            <span className="text-5xl font-bold leading-none tabular-nums">{pct}%</span>
            <span className="text-lg font-semibold">done</span>
          </p>
          <p className="text-sm font-semibold text-ink/70">
            {c.status === 'completed'
              ? 'All finished! 🎉'
              : `${doneCount} of ${p.items.length} element${p.items.length === 1 ? '' : 's'} checked off${allSteps.length > 0 ? ` · ${stepsDone}/${allSteps.length} steps` : ''}`}
          </p>
        </div>
        <div
          className="h-5 overflow-hidden rounded-full bg-ink/10" role="progressbar"
          aria-label="Cosplay progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${pct}%`, background: accent ?? 'linear-gradient(90deg, var(--color-lilac), var(--color-candy))' }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {countdown && (
            <span className={`rounded-full px-3 py-1 ${urgent ? 'bg-red-100 text-red-700' : 'bg-sky/30'}`}>📅 {countdown}</span>
          )}
          {pace && (
            <span className={`rounded-full px-3 py-1 ${pace.level === 'crunch' ? 'bg-red-100 text-red-700' : pace.level === 'busy' ? 'bg-butter/70' : 'bg-mint/45'}`}>
              {pace.label}
            </span>
          )}
          <span className="rounded-full bg-lilac/25 px-3 py-1">⏱️ {formatMinutes(totalMins)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/70">
          {showMoney && (
            <span>
              💸 {formatMoney(total, p.currency)} spent
              {c.budget !== null && <> of {formatMoney(c.budget, p.currency)}</>}
              {left !== null && <> · <span className={left < 0 ? 'font-semibold text-red-600' : ''}>{left >= 0 ? `${formatMoney(left, p.currency)} left` : `${formatMoney(-left, p.currency)} over`}</span></>}
              {est > 0 && Math.abs(est - total) >= 0.01 && <> · est. {formatMoney(est, p.currency)}</>}
              {ship > 0 && <> (incl. {formatMoney(ship, p.currency)} ship)</>}
            </span>
          )}
          {c.budget === null && (
            <Button variant="ghost" size="sm" onClick={p.onSetBudget}>Set a budget 💰</Button>
          )}
        </div>
      </div>

      <ImageLightbox
        open={lightboxOpen && !!p.coverUrl}
        images={p.coverUrl ? [{ url: p.coverUrl, alt: `${c.character_name} cover photo` }] : []}
        index={0}
        onIndexChange={() => {}}
        onClose={() => setLightboxOpen(false)}
        onFrameCurrent={() => { setLightboxOpen(false); setFramingExisting(true) }}
      />

      <ImageFrameModal
        open={!!pendingCover}
        src={pendingCoverUrl}
        title="Frame new cover photo"
        confirmLabel="Upload cover 📸"
        saving={savingCover}
        onSave={saveNewCover}
        onClose={() => setPendingCover(null)}
      />

      <ImageFrameModal
        open={framingExisting && !!p.coverUrl}
        src={p.coverUrl}
        title="Frame cover photo"
        initialFrame={c.cover_frame}
        saving={savingCover}
        onSave={saveExistingFrame}
        onClose={() => setFramingExisting(false)}
      />

      <Modal
        open={!!dateModal} onClose={() => setDateModal(null)}
        title={dateModal?.kind === 'complete' ? 'When did you finish?' : 'When did you start?'}
      >
        {dateModal && (
          <form onSubmit={(e) => { e.preventDefault(); void confirmDate() }} className="flex flex-col gap-4">
            <Input
              label={dateModal.kind === 'complete' ? 'Finish date' : 'Start date'} type="date" required
              value={dateModal.value} max={todayLocal()}
              error={dateModal.error ?? undefined}
              onChange={(e) => setDateModal({ ...dateModal, value: e.target.value, error: null })}
            />
            <div className="flex gap-3">
              <Button type="submit" disabled={p.busy}>{dateModal.kind === 'complete' ? 'Mark complete 🎉' : 'Start cosplay ✂️'}</Button>
              <Button variant="ghost" onClick={() => setDateModal(null)}>Cancel</Button>
            </div>
          </form>
        )}
      </Modal>
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit cosplay">
        <CosplayForm
          currency={p.currency} cosplay={c}
          onSaved={(saved) => { p.onSaved(saved); setEditing(false) }}
          onCancel={() => setEditing(false)}
        />
      </Modal>
      <Modal open={confirming} onClose={() => !deleting && setConfirming(false)} title="Delete this cosplay?">
        <p className="mb-4">
          <strong>{c.character_name}</strong> and all its elements, reminders and time logs will be gone for good. Archive it instead if you just want it out of the way.
        </p>
        <div className="flex gap-3">
          <Button
            variant="danger" disabled={deleting}
            onClick={async () => { setDeleting(true); try { await p.onDelete() } finally { setDeleting(false); setConfirming(false) } }}
          >
            {deleting ? 'Deleting…' : 'Yes, delete it'}
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>Keep it</Button>
        </div>
      </Modal>
    </header>
    </div>
  )
}
