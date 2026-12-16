'use client'

import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { daysUntil } from '@/lib/domain/progress'
import type { Task } from '@/lib/domain/types'

export type TaskChecklistProps = {
  tasks: Task[]
  onAdd: (title: string, dueDate: string | null) => Promise<void> | void
  onToggle: (task: Task) => void
  onDelete: (task: Task) => void
}

function dueLabel(due: string, done: boolean) {
  const d = daysUntil(due)
  if (done) return { text: due, cls: 'bg-ink/10' }
  if (d < 0) return { text: `${-d}d overdue`, cls: 'bg-red-100 text-red-700' }
  if (d === 0) return { text: 'Due today', cls: 'bg-butter/70' }
  return { text: `Due in ${d}d`, cls: 'bg-sky/30' }
}

export function TaskChecklist({ tasks, onAdd, onToggle, onDelete }: TaskChecklistProps) {
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)
  const done = tasks.filter((t) => t.is_done).length

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      await onAdd(title.trim(), due || null)
      setTitle(''); setDue('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="tasks-heading" className="sticker !transform-none p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 id="tasks-heading" className="font-display text-2xl">Before you wear it 📝</h2>
        <span className="rounded-full bg-mint/60 px-3 py-1 text-sm font-bold">{done} of {tasks.length} done</span>
      </div>
      <p className="mb-3 text-sm text-ink/70">Little reminders — fixes, packing, safety pins. These don’t count toward progress.</p>
      <ul className="mb-4 flex flex-col gap-1.5">
        {tasks.length === 0 && <li className="rounded-2xl bg-lilac/15 p-3 text-center text-sm text-ink/70">Nothing to remember yet 🌸</li>}
        {tasks.map((t) => {
          const due = t.due_date ? dueLabel(t.due_date, t.is_done) : null
          return (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-lilac/10">
              <input
                id={`task-${t.id}`} type="checkbox" checked={t.is_done} onChange={() => onToggle(t)}
                className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-candy)]"
              />
              <label htmlFor={`task-${t.id}`} className={`min-w-0 flex-1 cursor-pointer break-words ${t.is_done ? 'text-ink/50 line-through' : ''}`}>{t.title}</label>
              {due && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${due.cls}`}>{due.text}</span>}
              <button type="button" onClick={() => onDelete(t)} aria-label={`Delete reminder: ${t.title}`} className="rounded-full p-1.5 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink">
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <input
          aria-label="New reminder" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sew the loose button…"
          className="min-w-0 flex-1 basis-48 rounded-2xl border-2 border-ink/15 bg-white px-4 py-2 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
        />
        <input
          aria-label="Due date (optional)" type="date" value={due} onChange={(e) => setDue(e.target.value)}
          className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
        />
        <Button type="submit" disabled={busy || !title.trim()}>Add ➕</Button>
      </form>
    </section>
  )
}
