'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { celebrate } from '@/components/fun/celebrate'
import { useCelebrate } from '@/components/fun/CelebrationProvider'
import { updateCosplay } from '@/lib/data/cosplays'
import {
  completePatch, insertLog, itemXp, nextPosition, reopenPatch, startPatch, TASK_XP,
} from '@/lib/data/detail-helpers'
import { assignCosplay, unassignCosplay } from '@/lib/data/events'
import { isMissingSchemaError } from '@/lib/data/errors'
import { createStep, deleteStep, updateStep } from '@/lib/data/item-steps'
import { createItem, deleteItem, listItems, reorderItems, updateItem, type ItemPatch } from '@/lib/data/items'
import { coverUrl, uploadCover } from '@/lib/data/storage'
import { createTask, deleteTask, updateTask } from '@/lib/data/tasks'
import { createTimeLog, deleteTimeLog } from '@/lib/data/time-logs'
import { deleteCosplay } from '@/lib/data/cosplays'
import type { OrderUpdate } from '@/lib/domain/item-order'
import type { ConEvent, Cosplay, Item, ItemCategory, ItemStep, Task, TimeLog } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'
import { shouldPromptBudget } from '@/lib/domain/budget'
import { AddItemForm, type ItemFormValues } from './AddItemForm'
import { BudgetPrompt } from './BudgetPrompt'
import { CosplayHeader } from './CosplayHeader'
import { EventChips } from './EventChips'
import { ItemList } from './ItemList'
import { TaskChecklist } from './TaskChecklist'
import { TimeTracker } from './TimeTracker'

export type CosplayDetailProps = {
  initialCosplay: Cosplay
  initialItems: Item[]
  initialSteps: ItemStep[]
  initialTasks: Task[]
  initialLogs: TimeLog[]
  events: ConEvent[]
  assignedEventIds: string[]
  currency: string
  initialCoverUrl: string | null
}

const MIGRATION_HINT = 'Run migration 0005 in the Supabase SQL editor to enable steps and category order'

export function CosplayDetail(props: CosplayDetailProps) {
  const router = useRouter()
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const { afterChange } = useCelebrate()
  const [cosplay, setCosplay] = useState(props.initialCosplay)
  const [cover, setCover] = useState(props.initialCoverUrl)
  const [items, setItems] = useState(props.initialItems)
  const [steps, setSteps] = useState(props.initialSteps)
  const [tasks, setTasks] = useState(props.initialTasks)
  const [logs, setLogs] = useState(props.initialLogs)
  const [assigned, setAssigned] = useState(props.assignedEventIds)
  const [busy, setBusy] = useState(false)
  const [editingItem, setEditingItem] = useState<Item | null>(null)
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [budgetDismissed, setBudgetDismissed] = useState(false)
  const { currency } = props
  const stepsByItem = useMemo(() => {
    const map: Record<string, ItemStep[]> = {}
    for (const st of [...steps].sort((a, b) => a.position - b.position)) (map[st.item_id] ??= []).push(st)
    return map
  }, [steps])
  const fail = (what: string, err?: unknown) => toast(isMissingSchemaError(err)
    ? { title: MIGRATION_HINT, emoji: '🛠️' }
    : { title: `Couldn't ${what} — try again`, emoji: '😿' })

  // ----- lifecycle -----
  async function lifecycle(patch: Partial<Cosplay>, kind: 'small' | 'big' | null, message: string) {
    setBusy(true)
    try {
      setCosplay(await updateCosplay(sb, cosplay.id, patch))
      if (kind) void celebrate(kind)
      toast({ title: message, emoji: kind === 'big' ? '🎉' : '✂️' })
      void afterChange()
    } catch { fail('update that') } finally { setBusy(false) }
  }

  async function togglePatch(patch: Partial<Cosplay>, what: string) {
    const before = cosplay
    setCosplay({ ...cosplay, ...patch })
    try { setCosplay(await updateCosplay(sb, cosplay.id, patch)) } catch { setCosplay(before); fail(what) }
  }

  async function changeCover(file: File) {
    try {
      const path = await uploadCover(sb, cosplay.user_id, cosplay.id, file)
      const saved = await updateCosplay(sb, cosplay.id, { cover_image_path: path })
      setCosplay(saved)
      setCover(coverUrl(sb, saved.cover_image_path))
      toast({ title: 'New cover looks great!', emoji: '📸' })
    } catch (e) {
      toast({ title: e instanceof Error && e.message.length < 80 ? e.message : "Couldn't upload that picture", emoji: '🙈' })
    }
  }

  async function removeCosplay() {
    try {
      await deleteCosplay(sb, cosplay.id)
      router.push('/cosplays')
    } catch { fail('delete that') }
  }

  // ----- items -----
  async function addItem(values: ItemFormValues) {
    const countBefore = items.length
    const position = nextPosition(items.filter((i) => i.category === values.category))
    const created = await createItem(sb, { ...values, cosplay_id: cosplay.id, position })
    setItems((prev) => [...prev, created])
    if (shouldPromptBudget(cosplay.budget, countBefore, budgetDismissed)) setBudgetOpen(true)
    toast({ title: `${created.name} added`, emoji: '🧵' })
    void afterChange()
  }

  async function saveItemEdit(values: ItemFormValues) {
    if (!editingItem) return
    // Changing category in the edit form drops the item at the end of its new group.
    const moved = values.category !== editingItem.category
    const patch = moved ? { ...values, position: nextPosition(items.filter((i) => i.category === values.category)) } : values
    const saved = await updateItem(sb, editingItem.id, patch)
    setItems((prev) => prev.map((i) => (i.id === saved.id ? saved : i)))
    setEditingItem(null)
    void afterChange()
  }

  async function patchItem(item: Item, patch: ItemPatch) {
    const optimistic: Item = { ...item, ...patch, done_at: patch.status ? (patch.status === 'done' ? new Date().toISOString() : null) : item.done_at }
    setItems((prev) => prev.map((i) => (i.id === item.id ? optimistic : i)))
    try {
      const saved = await updateItem(sb, item.id, patch)
      setItems((prev) => prev.map((i) => (i.id === saved.id ? saved : i)))
      if (patch.status === 'done' && item.status !== 'done') {
        void celebrate('small')
        toast({ title: `${item.name} done! +${itemXp(item.mode)} XP`, emoji: '⭐' })
        void afterChange()
      } else if (patch.status !== undefined || patch.mode !== undefined) {
        // leaving "done", or switching mode on a done item, changes XP
        if (item.status === 'done') void afterChange()
      }
    } catch {
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)))
      fail('update that item')
    }
  }

  async function removeItem(item: Item) {
    const before = items
    setItems((prev) => prev.filter((i) => i.id !== item.id))
    try {
      await deleteItem(sb, item.id)
      setSteps((prev) => prev.filter((st) => st.item_id !== item.id)) // steps cascade in the DB
      void afterChange()
    } catch { setItems(before); fail('delete that item') }
  }

  async function reorder(next: Item[], updates: OrderUpdate[]) {
    const before = items
    setItems(next)
    try { await reorderItems(sb, updates) } catch {
      // Some rows may have saved: show what the server actually has, falling back to the old order.
      try { setItems(await listItems(sb, cosplay.id)) } catch { setItems(before) }
      toast({ title: "Couldn't save the new order — put it back for you", emoji: '🧶' })
    }
  }

  async function reorderCategories(order: ItemCategory[]) {
    const before = cosplay
    setCosplay({ ...cosplay, category_order: order })
    try { setCosplay(await updateCosplay(sb, cosplay.id, { category_order: order })) } catch (err) {
      setCosplay(before)
      toast(isMissingSchemaError(err)
        ? { title: MIGRATION_HINT, emoji: '🛠️' }
        : { title: "Couldn't save the category order — put it back for you", emoji: '🧶' })
    }
  }

  // ----- item steps -----
  async function addStep(item: Item, title: string) {
    try {
      const created = await createStep(sb, { item_id: item.id, title, position: nextPosition(stepsByItem[item.id] ?? []) })
      setSteps((prev) => [...prev, created])
    } catch (err) { fail('add that step', err); throw new Error('step') }
  }

  async function toggleStep(step: ItemStep) {
    const next = !step.is_done
    setSteps((prev) => prev.map((st) => (st.id === step.id ? { ...st, is_done: next } : st)))
    try {
      const saved = await updateStep(sb, step.id, { is_done: next })
      setSteps((prev) => prev.map((st) => (st.id === saved.id ? saved : st)))
    } catch (err) {
      setSteps((prev) => prev.map((st) => (st.id === step.id ? step : st)))
      fail('update that step', err)
    }
  }

  async function removeStep(step: ItemStep) {
    setSteps((prev) => prev.filter((st) => st.id !== step.id))
    try { await deleteStep(sb, step.id) } catch (err) {
      setSteps((prev) => [...prev, step])
      fail('delete that step', err)
    }
  }

  function dismissBudget() { setBudgetOpen(false); setBudgetDismissed(true) }

  async function saveBudget(amount: number) {
    setCosplay(await updateCosplay(sb, cosplay.id, { budget: amount }))
    setBudgetOpen(false)
    toast({ title: 'Budget set!', emoji: '💰' })
  }

  // ----- tasks -----
  async function addTask(title: string) {
    try {
      const created = await createTask(sb, { cosplay_id: cosplay.id, title, due_date: null })
      setTasks((prev) => [...prev, created])
    } catch { fail('add that reminder'); throw new Error('task') }
  }

  async function toggleTask(task: Task) {
    const next = !task.is_done
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, is_done: next } : t)))
    try {
      const saved = await updateTask(sb, task.id, { is_done: next })
      setTasks((prev) => prev.map((t) => (t.id === saved.id ? saved : t)))
      if (next) void celebrate('small')
      if (next) toast({ title: `Reminder checked off! +${TASK_XP} XP`, emoji: '✅' })
      void afterChange()
    } catch {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)))
      fail('update that reminder')
    }
  }

  async function removeTask(task: Task) {
    const before = tasks
    setTasks((prev) => prev.filter((t) => t.id !== task.id))
    try { await deleteTask(sb, task.id); if (task.is_done) void afterChange() } catch { setTasks(before); fail('delete that reminder') }
  }

  // ----- time -----
  async function addLog(input: { minutes: number; note: string | null; logged_on: string }) {
    const created = await createTimeLog(sb, { cosplay_id: cosplay.id, ...input })
    setLogs((prev) => insertLog(prev, created))
    toast({ title: `Logged ${input.minutes} min — nice work!`, emoji: '⏱️' })
    void afterChange()
  }

  async function removeLog(log: TimeLog) {
    const before = logs
    setLogs((prev) => prev.filter((l) => l.id !== log.id))
    try { await deleteTimeLog(sb, log.id); void afterChange() } catch { setLogs(before); fail('delete that log') }
  }

  // ----- events -----
  async function assign(eventId: string) {
    try {
      await assignCosplay(sb, eventId, cosplay.id)
      setAssigned((prev) => (prev.includes(eventId) ? prev : [...prev, eventId]))
    } catch { fail('add that event') }
  }

  async function unassign(eventId: string) {
    try {
      await unassignCosplay(sb, eventId, cosplay.id)
      setAssigned((prev) => prev.filter((id) => id !== eventId))
    } catch { fail('remove that event') }
  }

  return (
    <div className="flex flex-col gap-6">
      <CosplayHeader
        cosplay={cosplay} coverUrl={cover} items={items} logs={logs} currency={currency} busy={busy}
        onStart={(date) => lifecycle(startPatch(date), 'small', 'Let the crafting begin!')}
        onComplete={(date) => lifecycle(completePatch(cosplay, date), 'big', `${cosplay.character_name} is complete!`)}
        onReopen={() => lifecycle(reopenPatch(), null, 'Back to work!')}
        onToggleFavourite={() => togglePatch({ is_favourite: !cosplay.is_favourite }, 'update favourite')}
        onSetBudget={() => setBudgetOpen(true)}
        onToggleArchive={() => togglePatch({ is_archived: !cosplay.is_archived }, 'update archive')}
        onSaved={setCosplay}
        onDelete={removeCosplay}
        onCoverFile={changeCover}
      />

      <section aria-labelledby="items-heading" className="sticker !transform-none p-5">
        <h2 id="items-heading" className="font-display mb-1 text-2xl">Items 🧵</h2>
        <p className="mb-4 text-sm text-ink/70">Everything you need to get or make. Tick an item off to fill up your progress bar — drag the ⠿ handles to reorder.</p>
        <ItemList
          items={items} categoryOrder={cosplay.category_order} currency={currency}
          onPatch={patchItem} onEdit={setEditingItem} onDelete={removeItem}
          stepsByItem={stepsByItem} onAddStep={addStep} onToggleStep={toggleStep} onDeleteStep={removeStep}
          onReorderItems={reorder} onReorderCategories={reorderCategories}
        />
        <details className="mt-5 rounded-2xl bg-lilac/15 p-4" open={items.length === 0}>
          <summary className="font-display cursor-pointer text-lg font-semibold">Add an item ➕</summary>
          <div className="mt-3"><AddItemForm currency={currency} onSubmit={addItem} /></div>
        </details>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <TaskChecklist tasks={tasks} onAdd={addTask} onToggle={toggleTask} onDelete={removeTask} />
        <div className="flex flex-col gap-6">
          <TimeTracker cosplayId={cosplay.id} logs={logs} onAdd={addLog} onDelete={removeLog} />
          <EventChips allEvents={props.events} assignedIds={assigned} onAssign={assign} onUnassign={unassign} />
        </div>
      </div>

      <BudgetPrompt open={budgetOpen} character={cosplay.character_name} currency={currency} onSave={saveBudget} onDismiss={dismissBudget} />

      <Modal open={!!editingItem} onClose={() => setEditingItem(null)} title="Edit item">
        {editingItem && <AddItemForm key={editingItem.id} currency={currency} initial={editingItem} onSubmit={saveItemEdit} onCancel={() => setEditingItem(null)} />}
      </Modal>
    </div>
  )
}
