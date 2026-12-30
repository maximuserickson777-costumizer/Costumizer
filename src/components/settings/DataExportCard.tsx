'use client'

import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { exportAllUserData } from '@/lib/data/export'
import { todayLocal } from '@/lib/domain/progress'
import { createClient } from '@/lib/supabase/client'

export function DataExportCard() {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function downloadBackup() {
    setBusy(true)
    try {
      const payload = await exportAllUserData(sb)
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `costumizer-backup-${todayLocal()}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast({ title: 'Backup downloaded! Your data is always yours 📦', emoji: '✨' })
    } catch {
      toast({ title: "Couldn't export your data right now", emoji: '🙈' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="sticker !transform-none flex flex-col gap-3 p-5">
      <h2 className="font-display text-xl font-semibold">Own Your Data 📦</h2>
      <p className="text-sm text-ink/75">
        Download a complete JSON backup of all your cosplays, elements, steps, time logs, events, packing lists, and measurements anytime.
      </p>
      <div>
        <Button variant="secondary" disabled={busy} onClick={() => void downloadBackup()}>
          <Download size={16} aria-hidden /> {busy ? 'Preparing backup…' : 'Export all data (JSON)'}
        </Button>
      </div>
    </section>
  )
}
