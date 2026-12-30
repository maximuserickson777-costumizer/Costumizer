'use client'

import { useMemo, useState } from 'react'
import { CosplayCover } from '@/components/cosplay/CosplayCover'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { coverUrl } from '@/lib/data/storage'
import type { CosplaySummary } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

export function AssignCosplays({
  open, onClose, cosplays, assignedIds, onAssign, onUnassign,
}: {
  open: boolean
  onClose: () => void
  cosplays: CosplaySummary[]
  assignedIds: string[]
  onAssign: (cosplayId: string) => Promise<void>
  onUnassign: (cosplayId: string) => Promise<void>
}) {
  const sb = useMemo(() => createClient(), [])
  const [busy, setBusy] = useState<string | null>(null)
  const choices = cosplays.filter((c) => !c.is_archived || assignedIds.includes(c.id))

  async function toggle(id: string, on: boolean) {
    setBusy(id)
    try { await (on ? onAssign(id) : onUnassign(id)) } finally { setBusy(null) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Assign cosplays 👗">
      {choices.length === 0 ? (
        <p className="text-sm">You don’t have any cosplays to assign yet — create one first ✨</p>
      ) : (
        <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {choices.map((c) => {
            const checked = assignedIds.includes(c.id)
            return (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 has-[:checked]:border-lilac has-[:checked]:bg-lilac/10">
                  <input
                    type="checkbox" className="h-5 w-5 accent-[var(--color-lilac,#b9a4ff)]" checked={checked} disabled={busy === c.id}
                    onChange={(e) => toggle(c.id, e.target.checked)}
                  />
                  <span className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-ink/15">
                    <CosplayCover url={coverUrl(sb, c.cover_image_path)} name={c.character_name} frame={c.cover_frame} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.character_name}</span>
                    {c.series && <span className="block truncate text-xs text-ink/60">{c.series}</span>}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-ink/60">Unchecking only removes it from this event — the cosplay stays in your list.</p>
      <div className="mt-3 flex justify-end">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  )
}
