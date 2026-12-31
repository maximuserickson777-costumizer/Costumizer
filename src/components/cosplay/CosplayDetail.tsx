'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useMemo, useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { celebrate } from '@/components/fun/celebrate'
import { useCelebrate } from '@/components/fun/CelebrationProvider'
import { deleteCosplay, updateCosplay } from '@/lib/data/cosplays'
import {
  completePatch, insertLog, nextPosition, reopenPatch, startPatch,
} from '@/lib/data/detail-helpers'
import { assignCosplay, unassignCosplay } from '@/lib/data/events'
import { isMissingSchemaError } from '@/lib/data/errors'
import { createCosplayFix, deleteCosplayFix, updateCosplayFix } from '@/lib/data/fixes'
import { createStep, deleteStep, updateStep } from '@/lib/data/item-steps'
import { createItem, deleteItem, listItems, reorderItems, updateItem, type ItemPatch } from '@/lib/data/items'
import {
  addCosplayPhoto, addItemPhoto, deleteCosplayPhoto, deleteItemPhoto, MAX_REF_PHOTOS,
  refPhotoUrl, reorderCosplayPhotos, reorderItemPhotos, updateCosplayPhotoFrame, updateItemPhotoFrame,
} from '@/lib/data/photos'
import { generateShareToken } from '@/lib/data/sharing'
import { coverUrl, uploadCover } from '@/lib/data/storage'
import { createTask, deleteTask, updateTask } from '@/lib/data/tasks'
import { createTimeLog, deleteTimeLog } from '@/lib/data/time-logs'
import { addWipPhoto, deleteWipPhoto } from '@/lib/data/wip-photos'
import type { OrderUpdate } from '@/lib/domain/item-order'
import type {
  ConEvent, Cosplay, CosplayFix, CosplayPhoto, EventDeadlineLink, FixKind, ImageFrame, Item, ItemCategory, ItemPhoto, ItemStep, PhotoshootWithPhotos, Task, TimeLog, WardrobeItem, WipPhoto,
} from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'
import { shouldPromptBudget } from '@/lib/domain/budget'
import { Button } from '@/components/ui/Button'
import { AddItemForm, type ItemFormValues } from './AddItemForm'
import { BudgetPrompt } from './BudgetPrompt'
import { CosplayHeader } from './CosplayHeader'
import { CosplayPhotoshoots } from './CosplayPhotoshoots'
import { EventChips, type AssignedEventLink } from './EventChips'
import { FixesUpgrades } from './FixesUpgrades'
import { ItemList, type ItemGroupBy } from './ItemList'
import { ReferencePhotos } from './ReferencePhotos'
import { TaskChecklist } from './TaskChecklist'
import { TimeTracker } from './TimeTracker'
import { WipTimeline } from './WipTimeline'

export type CosplayDetailProps = {
  initialCosplay: Cosplay
  initialItems: Item[]
  initialSteps: ItemStep[]
  initialCosplayPhotos: CosplayPhoto[]
  initialItemPhotos: ItemPhoto[]
  initialWipPhotos: WipPhoto[]
  initialWardrobeItems: WardrobeItem[]
  initialFixes: CosplayFix[]
  initialPhotoshoots: PhotoshootWithPhotos[]
  initialTasks: Task[]
  initialLogs: TimeLog[]
  events: ConEvent[]
  assignedEventLinks: AssignedEventLink[]
  currency: string
  initialCoverUrl: string | null
}

const MIGRATION_HINT = 'Run the latest migration (0010_costumizer_pro.sql) in the Supabase SQL editor to enable this feature'

export function CosplayDetail(props: CosplayDetailProps) {
  const router = useRouter()
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const { afterChange } = useCelebrate()
  const [cosplay, setCosplay] = useState(props.initialCosplay)
  const [cover, setCover] = useState(props.initialCoverUrl)
  const [items, setItems] = useState(props.initialItems)
  const [steps, setSteps] = useState(props.initialSteps)
  const [cosplayPhotos, setCosplayPhotos] = useState(props.initialCosplayPhotos)
  const [itemPhotos, setItemPhotos] = useState(props.initialItemPhotos)
  const [wipPhotos, setWipPhotos] = useState(props.initialWipPhotos)
  const [wardrobeItems, setWardrobeItems] = useState(props.initialWardrobeItems)
  const [fixes, setFixes] = useState(props.initialFixes)
  const [tasks, setTasks] = useState(props.initialTasks)
  const [logs, setLogs] = useState(props.initialLogs)
  const [allEvents, setAllEvents] = useState<ConEvent[]>(props.events)
  const [assigned, setAssigned] = useState<AssignedEventLink[]>(props.assignedEventLinks)
  const [busy, setBusy] = useState(false)
  const [editingItem, setEditingItem] = useState<Item | null>(null)
  const [itemGroupBy, setItemGroupBy] = useState<ItemGroupBy>('category')
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [budgetDismissed, setBudgetDismissed] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [sharingBusy, setSharingBusy] = useState(false)
  const { currency } = props

  const getPhotoUrl = useCallback((photo: { storage_path: string }) => refPhotoUrl(sb, photo.storage_path), [sb])

  const stepsByItem = useMemo(() => {
    const map: Record<string, ItemStep[]> = {}
    for (const st of [...steps].sort((a, b) => a.position - b.position)) (map[st.item_id] ??= []).push(st)
    return map
  }, [steps])

  const photosByItem = useMemo(() => {
    const map: Record<string, ItemPhoto[]> = {}
    for (const ph of [...itemPhotos].sort((a, b) => a.position - b.position)) (map[ph.item_id] ??= []).push(ph)
    return map
  }, [itemPhotos])

  const sortedCosplayPhotos = useMemo(
    () => [...cosplayPhotos].sort((a, b) => a.position - b.position),
    [cosplayPhotos],
  )

  const minutesByItem = useMemo(() => {
    const map: Record<string, number> = {}
    for (const l of logs) {
      if (l.item_id) map[l.item_id] = (map[l.item_id] ?? 0) + l.minutes
    }
    return map
  }, [logs])

  const eventDeadlines = useMemo<EventDeadlineLink[]>(() => {
    const evById = new Map(allEvents.map((e) => [e.id, e]))
    const out: EventDeadlineLink[] = []
    for (const l of assigned) {
      const ev = evById.get(l.event_id)
      if (ev) out.push({ event_id: l.event_id, start_date: ev.start_date, planned_day: l.planned_day })
    }
    return out
  }, [assigned, allEvents])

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

  async function changeCover(file: File, frame: ImageFrame) {
    try {
      const path = await uploadCover(sb, cosplay.user_id, cosplay.id, file)
      let saved: Cosplay
      try {
        saved = await updateCosplay(sb, cosplay.id, { cover_image_path: path, cover_frame: frame })
      } catch (err) {
        if (!isMissingSchemaError(err)) throw err
        saved = await updateCosplay(sb, cosplay.id, { cover_image_path: path })
      }
      setCosplay(saved)
      setCover(coverUrl(sb, saved.cover_image_path))
      toast({ title: 'New cover looks great!', emoji: '📸' })
    } catch (e) {
      toast({ title: e instanceof Error && e.message.length < 80 ? e.message : "Couldn't upload that picture", emoji: '🙈' })
    }
  }

  async function saveCoverFrame(frame: ImageFrame) {
    const before = cosplay
    setCosplay({ ...cosplay, cover_frame: frame })
    try {
      setCosplay(await updateCosplay(sb, cosplay.id, { cover_frame: frame }))
      toast({ title: 'Cover framing saved!', emoji: '🖼️' })
    } catch (err) {
      setCosplay(before)
      fail('save that framing', err)
    }
  }

  async function removeCosplay() {
    try {
      await deleteCosplay(sb, cosplay.id)
      router.push('/cosplays')
    } catch { fail('delete that') }
  }

  // ----- cosplay reference photos -----
  async function addCosplayPhotos(files: File[]) {
    const slots = Math.max(0, MAX_REF_PHOTOS - cosplayPhotos.length)
    if (slots === 0) {
      toast({ title: `You can add up to ${MAX_REF_PHOTOS} reference photos`, emoji: '📸' })
      return
    }
    const toUpload = files.slice(0, slots)
    if (files.length > slots) {
      toast({ title: `Only uploading ${slots} photo${slots === 1 ? '' : 's'} (max ${MAX_REF_PHOTOS})`, emoji: '📸' })
    }
    let pos = nextPosition(cosplayPhotos)
    let count = cosplayPhotos.length
    let added = 0
    for (const file of toUpload) {
      try {
        const created = await addCosplayPhoto(sb, cosplay.id, file, pos, count)
        setCosplayPhotos((prev) => [...prev, created])
        pos += 1
        count += 1
        added += 1
      } catch (err) {
        if (isMissingSchemaError(err)) {
          toast({ title: MIGRATION_HINT, emoji: '🛠️' })
          break
        }
        toast({ title: err instanceof Error && err.message.length < 100 ? err.message : "Couldn't upload that photo", emoji: '🙈' })
      }
    }
    if (added > 0) {
      toast({ title: added === 1 ? 'Reference photo added!' : `${added} reference photos added!`, emoji: '📸' })
      void afterChange()
    }
  }

  async function removeCosplayPhoto(photo: CosplayPhoto) {
    const before = cosplayPhotos
    setCosplayPhotos((prev) => prev.filter((p) => p.id !== photo.id))
    try {
      await deleteCosplayPhoto(sb, photo)
      void afterChange()
    } catch (err) {
      setCosplayPhotos(before)
      fail('delete that photo', err)
    }
  }

  async function reorderCosplayPhotosHandler(next: CosplayPhoto[], updates: { id: string; position: number }[]) {
    const before = cosplayPhotos
    setCosplayPhotos(next)
    try {
      await reorderCosplayPhotos(sb, updates)
    } catch (err) {
      setCosplayPhotos(before)
      fail('save the photo order', err)
    }
  }

  async function saveCosplayPhotoFrame(photo: CosplayPhoto, frame: ImageFrame) {
    const before = cosplayPhotos
    setCosplayPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, frame } : p)))
    try {
      const saved = await updateCosplayPhotoFrame(sb, photo.id, frame)
      setCosplayPhotos((prev) => prev.map((p) => (p.id === saved.id ? saved : p)))
      toast({ title: 'Photo framing saved!', emoji: '🖼️' })
    } catch (err) {
      setCosplayPhotos(before)
      fail('save that framing', err)
    }
  }

  // ----- items -----
  async function addItem(values: ItemFormValues, pendingFiles?: File[]) {
    const countBefore = items.length
    const position = nextPosition(items.filter((i) => i.category === values.category))
    const created = await createItem(sb, { ...values, cosplay_id: cosplay.id, position })
    setItems((prev) => [...prev, created])
    if (pendingFiles && pendingFiles.length > 0) {
      let pPos = 0
      for (const file of pendingFiles.slice(0, MAX_REF_PHOTOS)) {
        try {
          const ph = await addItemPhoto(sb, created.id, file, pPos, pPos)
          setItemPhotos((prev) => [...prev, ph])
          pPos += 1
        } catch {
          // Non-fatal: element itself saved
        }
      }
    }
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
    if (saved.in_wardrobe && saved.category !== 'materials') {
      setWardrobeItems((prev) => {
        if (prev.some((w) => w.id === saved.id)) return prev.map((w) => (w.id === saved.id ? { ...w, ...saved } : w))
        return [{ ...saved, source_cosplay_name: cosplay.character_name, source_cosplay_series: cosplay.series, source_photo_path: photosByItem[saved.id]?.[0]?.storage_path ?? null }, ...prev]
      })
    } else {
      setWardrobeItems((prev) => prev.filter((w) => w.id !== saved.id))
    }
    setEditingItem(null)
    void afterChange()
  }

  async function patchItem(item: Item, patch: ItemPatch) {
    const optimistic: Item = { ...item, ...patch, done_at: patch.status ? (patch.status === 'done' ? new Date().toISOString() : null) : item.done_at }
    setItems((prev) => prev.map((i) => (i.id === item.id ? optimistic : i)))
    try {
      const saved = await updateItem(sb, item.id, patch)
      setItems((prev) => prev.map((i) => (i.id === saved.id ? saved : i)))
      if (patch.in_wardrobe !== undefined) {
        if (patch.in_wardrobe && saved.category !== 'materials') {
          setWardrobeItems((prev) => {
            if (prev.some((w) => w.id === saved.id)) return prev
            return [{ ...saved, source_cosplay_name: cosplay.character_name, source_cosplay_series: cosplay.series, source_photo_path: photosByItem[saved.id]?.[0]?.storage_path ?? null }, ...prev]
          })
          toast({ title: `${item.name} saved to Wardrobe Stash ♻️`, emoji: '✨' })
        } else {
          setWardrobeItems((prev) => prev.filter((w) => w.id !== saved.id))
          toast({ title: `${item.name} removed from Wardrobe Stash`, emoji: '👗' })
        }
      }
      if (patch.status === 'done' && item.status !== 'done') {
        void celebrate('small')
        toast({ title: `${item.name} done!`, emoji: '⭐' })
        void afterChange()
      } else if (patch.status !== undefined || patch.mode !== undefined) {
        if (item.status === 'done') void afterChange()
      }
    } catch {
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)))
      fail('update that element')
    }
  }

  async function removeItem(item: Item) {
    const before = items
    setItems((prev) => prev.filter((i) => i.id !== item.id))
    try {
      await deleteItem(sb, item.id)
      setSteps((prev) => prev.filter((st) => st.item_id !== item.id))
      setItemPhotos((prev) => prev.filter((ph) => ph.item_id !== item.id))
      setFixes((prev) => prev.map((f) => (f.item_id === item.id ? { ...f, item_id: null } : f)))
      setLogs((prev) => prev.map((l) => (l.item_id === item.id ? { ...l, item_id: null } : l)))
      void afterChange()
    } catch { setItems(before); fail('delete that element') }
  }

  async function reorder(next: Item[], updates: OrderUpdate[]) {
    const before = items
    setItems(next)
    try { await reorderItems(sb, updates) } catch {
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
      void afterChange()
    } catch (err) {
      setSteps((prev) => prev.map((st) => (st.id === step.id ? step : st)))
      fail('update that step', err)
    }
  }

  async function removeStep(step: ItemStep) {
    setSteps((prev) => prev.filter((st) => st.id !== step.id))
    try {
      await deleteStep(sb, step.id)
      if (step.is_done) void afterChange()
    } catch (err) {
      setSteps((prev) => [...prev, step])
      fail('delete that step', err)
    }
  }

  // ----- item reference photos -----
  async function addItemPhotos(item: Item, files: File[]) {
    const existing = photosByItem[item.id] ?? []
    const slots = Math.max(0, MAX_REF_PHOTOS - existing.length)
    if (slots === 0) {
      toast({ title: `You can add up to ${MAX_REF_PHOTOS} reference photos per element`, emoji: '📸' })
      return
    }
    const toUpload = files.slice(0, slots)
    if (files.length > slots) {
      toast({ title: `Only uploading ${slots} photo${slots === 1 ? '' : 's'} (max ${MAX_REF_PHOTOS})`, emoji: '📸' })
    }
    let pos = nextPosition(existing)
    let count = existing.length
    let added = 0
    for (const file of toUpload) {
      try {
        const created = await addItemPhoto(sb, item.id, file, pos, count)
        setItemPhotos((prev) => [...prev, created])
        pos += 1
        count += 1
        added += 1
      } catch (err) {
        if (isMissingSchemaError(err)) {
          toast({ title: MIGRATION_HINT, emoji: '🛠️' })
          break
        }
        toast({ title: err instanceof Error && err.message.length < 100 ? err.message : "Couldn't upload that photo", emoji: '🙈' })
      }
    }
    if (added > 0) {
      toast({ title: added === 1 ? 'Reference photo added!' : `${added} reference photos added!`, emoji: '📸' })
      void afterChange()
    }
  }

  async function removeItemPhoto(photo: ItemPhoto) {
    const before = itemPhotos
    setItemPhotos((prev) => prev.filter((p) => p.id !== photo.id))
    try {
      await deleteItemPhoto(sb, photo)
      void afterChange()
    } catch (err) {
      setItemPhotos(before)
      fail('delete that photo', err)
    }
  }

  async function reorderItemPhotosHandler(item: Item, nextForItem: ItemPhoto[], updates: { id: string; position: number }[]) {
    const before = itemPhotos
    setItemPhotos((prev) => [...prev.filter((p) => p.item_id !== item.id), ...nextForItem])
    try {
      await reorderItemPhotos(sb, updates)
    } catch (err) {
      setItemPhotos(before)
      fail('save the photo order', err)
    }
  }

  async function saveItemPhotoFrame(photo: ItemPhoto, frame: ImageFrame) {
    const before = itemPhotos
    setItemPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, frame } : p)))
    try {
      const saved = await updateItemPhotoFrame(sb, photo.id, frame)
      setItemPhotos((prev) => prev.map((p) => (p.id === saved.id ? saved : p)))
      toast({ title: 'Photo framing saved!', emoji: '🖼️' })
    } catch (err) {
      setItemPhotos(before)
      fail('save that framing', err)
    }
  }

  // ----- post-completion fixes & upgrades -----
  async function addFix(input: { kind: FixKind; item_id: string | null; title: string; notes: string | null }) {
    try {
      const created = await createCosplayFix(sb, {
        cosplay_id: cosplay.id,
        ...input,
        position: nextPosition(fixes),
      })
      setFixes((prev) => [...prev, created])
    } catch (err) { fail('add that entry', err); throw new Error('fix') }
  }

  async function toggleFix(fix: CosplayFix) {
    const next = !fix.is_done
    setFixes((prev) => prev.map((f) => (f.id === fix.id ? { ...f, is_done: next } : f)))
    try {
      const saved = await updateCosplayFix(sb, fix.id, { is_done: next })
      setFixes((prev) => prev.map((f) => (f.id === saved.id ? saved : f)))
      if (next) {
        void celebrate('small')
        toast({ title: 'Checked off!', emoji: '🔧' })
      }
      void afterChange()
    } catch (err) {
      setFixes((prev) => prev.map((f) => (f.id === fix.id ? fix : f)))
      fail('update that entry', err)
    }
  }

  async function removeFix(fix: CosplayFix) {
    const before = fixes
    setFixes((prev) => prev.filter((f) => f.id !== fix.id))
    try {
      await deleteCosplayFix(sb, fix.id)
      if (fix.is_done) void afterChange()
    } catch (err) {
      setFixes(before)
      fail('delete that entry', err)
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
      if (next) toast({ title: 'Reminder checked off!', emoji: '✅' })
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
  async function addLog(input: { minutes: number; note: string | null; logged_on: string; item_id: string | null }) {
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

  // ----- WIP progress photos -----
  async function handleAddWipPhotos(input: { files: File[]; caption: string | null; taken_on: string; item_id: string | null }) {
    let pos = nextPosition(wipPhotos)
    let added = 0
    for (const file of input.files) {
      try {
        const created = await addWipPhoto(sb, {
          cosplay_id: cosplay.id,
          file,
          caption: input.caption,
          taken_on: input.taken_on,
          item_id: input.item_id,
          position: pos++,
        })
        setWipPhotos((prev) => [created, ...prev])
        added += 1
      } catch (err) {
        fail('upload that WIP photo', err)
        break
      }
    }
    if (added > 0) {
      toast({ title: added === 1 ? 'WIP photo logged!' : `${added} WIP photos logged!`, emoji: '📷' })
    }
  }

  async function handleDeleteWipPhoto(photo: WipPhoto) {
    const before = wipPhotos
    setWipPhotos((prev) => prev.filter((p) => p.id !== photo.id))
    try {
      await deleteWipPhoto(sb, photo)
    } catch (err) {
      setWipPhotos(before)
      fail('delete that WIP photo', err)
    }
  }

  // ----- public sharing -----
  async function enableSharing() {
    setSharingBusy(true)
    try {
      const token = cosplay.share_token || generateShareToken()
      const saved = await updateCosplay(sb, cosplay.id, { share_token: token })
      setCosplay(saved)
      toast({ title: 'Share link ready!', emoji: '🔗' })
    } catch (err) {
      fail('enable sharing', err)
    } finally {
      setSharingBusy(false)
    }
  }

  async function disableSharing() {
    setSharingBusy(true)
    try {
      const saved = await updateCosplay(sb, cosplay.id, { share_token: null })
      setCosplay(saved)
      toast({ title: 'Share link turned off', emoji: '🔒' })
    } catch (err) {
      fail('disable sharing', err)
    } finally {
      setSharingBusy(false)
    }
  }

  const shareUrl = cosplay.share_token && typeof window !== 'undefined'
    ? `${window.location.origin}/share/cosplay/${cosplay.share_token}`
    : cosplay.share_token ? `/share/cosplay/${cosplay.share_token}` : null

  // ----- events -----
  async function assign(eventId: string, plannedDay: string | null = null) {
    try {
      await assignCosplay(sb, eventId, cosplay.id, plannedDay)
      setAssigned((prev) => {
        const exists = prev.some((l) => l.event_id === eventId)
        return exists
          ? prev.map((l) => (l.event_id === eventId ? { event_id: eventId, planned_day: plannedDay } : l))
          : [...prev, { event_id: eventId, planned_day: plannedDay }]
      })
    } catch { fail('update that event') }
  }

  async function handleEventCreated(ev: ConEvent) {
    setAllEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [...prev, ev]))
    await assign(ev.id, null)
    toast({ title: `Added ${ev.name} and linked this cosplay!`, emoji: '🎪' })
  }

  async function unassign(eventId: string) {
    try {
      await unassignCosplay(sb, eventId, cosplay.id)
      setAssigned((prev) => prev.filter((l) => l.event_id !== eventId))
    } catch { fail('remove that event') }
  }

  return (
    <div className="flex flex-col gap-6">
      <CosplayHeader
        cosplay={cosplay} coverUrl={cover} items={items} stepsByItem={stepsByItem} logs={logs} eventDeadlines={eventDeadlines} currency={currency} busy={busy}
        onStart={(date) => lifecycle(startPatch(date), 'small', 'Let the crafting begin!')}
        onComplete={(date) => lifecycle(completePatch(cosplay, date), 'big', `${cosplay.character_name} is complete!`)}
        onReopen={() => lifecycle(reopenPatch(), null, 'Back to work!')}
        onToggleFavourite={() => togglePatch({ is_favourite: !cosplay.is_favourite }, 'update favourite')}
        onSetBudget={() => setBudgetOpen(true)}
        onToggleArchive={() => togglePatch({ is_archived: !cosplay.is_archived }, 'update archive')}
        onToggleShare={() => setShareOpen(true)}
        onSaved={setCosplay}
        onDelete={removeCosplay}
        onCoverFile={changeCover}
        onCoverFrame={saveCoverFrame}
      />

      {cosplay.status === 'planning' && (
        <div className="sticker !transform-none flex flex-wrap items-center justify-between gap-3 border-butter bg-butter/20 px-5 py-3.5 text-sm">
          <p>
            <strong>💡 Idea stage (planning mode):</strong> Plan your elements, reference photos, and events here. Click <strong>Start cosplay ✂️</strong> above when you&apos;re ready to check off items, track crafting time, log WIPs, and add wear-day reminders!
          </p>
        </div>
      )}

      <ReferencePhotos
        variant="section"
        ownerLabel={cosplay.character_name}
        photos={sortedCosplayPhotos}
        getUrl={getPhotoUrl}
        onAdd={addCosplayPhotos}
        onDelete={removeCosplayPhoto}
        onReorder={reorderCosplayPhotosHandler}
        onUpdateFrame={saveCosplayPhotoFrame}
      />

      <section aria-labelledby="items-heading" className="sticker !transform-none p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <h2 id="items-heading" className="font-display text-2xl">Elements 🧵</h2>
          <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white" role="group" aria-label="Group elements by">
            {([
              { key: 'category', label: 'Categories' },
              { key: 'mode', label: 'Buy / Make' },
            ] as const).map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={itemGroupBy === opt.key}
                onClick={() => setItemGroupBy(opt.key)}
                className={`px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${
                  itemGroupBy === opt.key ? 'bg-lilac/50' : 'hover:bg-lilac/20'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <p className="mb-4 text-sm text-ink/70">Everything you need to get or make. Click anywhere on an element to edit — drag the ⠿ handles to reorder or click a category name to collapse it.</p>
        {cosplay.status === 'completed' ? (
          <p className="mb-5 rounded-2xl bg-mint/20 px-4 py-3 text-sm text-ink/80">
            🎉 This cosplay is marked complete! Reopen it to add new elements, or log repairs &amp; additions in <strong>Fixes &amp; upgrades</strong> below.
          </p>
        ) : (
          <details className="mb-5 rounded-2xl bg-lilac/15 p-4" open={items.length === 0}>
            <summary className="font-display cursor-pointer text-lg font-semibold">Add an element ➕</summary>
            <div className="mt-3">
              <AddItemForm
                currency={currency}
                canComplete={cosplay.status !== 'planning'}
                wardrobeItems={wardrobeItems}
                getPhotoUrl={getPhotoUrl}
                onSubmit={addItem}
              />
            </div>
          </details>
        )}
        <ItemList
          items={items} cosplayId={cosplay.id} groupBy={itemGroupBy} categoryOrder={cosplay.category_order} currency={currency}
          canProgress={cosplay.status !== 'planning'}
          canCraftTimer={cosplay.status === 'in_progress'}
          minutesByItem={minutesByItem}
          onPatch={patchItem} onEdit={setEditingItem} onDelete={removeItem} onLogTime={addLog}
          stepsByItem={stepsByItem} onAddStep={addStep} onToggleStep={toggleStep} onDeleteStep={removeStep}
          photosByItem={photosByItem} getPhotoUrl={getPhotoUrl}
          onAddPhotos={addItemPhotos} onDeletePhoto={removeItemPhoto} onReorderPhotos={reorderItemPhotosHandler}
          onUpdatePhotoFrame={saveItemPhotoFrame}
          onReorderItems={reorder} onReorderCategories={reorderCategories}
        />
      </section>

      {(cosplay.status === 'completed' || fixes.length > 0) && (
        <FixesUpgrades
          fixes={fixes}
          items={items}
          onAdd={addFix}
          onToggle={toggleFix}
          onDelete={removeFix}
        />
      )}

      {cosplay.status !== 'planning' && (
        <WipTimeline
          photos={wipPhotos}
          items={items}
          getUrl={getPhotoUrl}
          onAdd={handleAddWipPhotos}
          onDelete={handleDeleteWipPhoto}
        />
      )}

      {cosplay.status === 'planning' ? (
        <EventChips allEvents={allEvents} assignedLinks={assigned} onAssign={assign} onUnassign={unassign} onEventCreated={handleEventCreated} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <TaskChecklist tasks={tasks} onAdd={addTask} onToggle={toggleTask} onDelete={removeTask} />
          <div className="flex flex-col gap-6">
            <TimeTracker cosplayId={cosplay.id} items={items} logs={logs} onAdd={addLog} onDelete={removeLog} />
            <EventChips allEvents={allEvents} assignedLinks={assigned} onAssign={assign} onUnassign={unassign} onEventCreated={handleEventCreated} />
          </div>
        </div>
      )}

      <CosplayPhotoshoots cosplayId={cosplay.id} shoots={props.initialPhotoshoots} getPhotoUrl={getPhotoUrl} />

      <BudgetPrompt open={budgetOpen} character={cosplay.character_name} currency={currency} onSave={saveBudget} onDismiss={dismissBudget} />

      <Modal open={!!editingItem} onClose={() => setEditingItem(null)} title="Edit element">
        {editingItem && (
          <AddItemForm
            key={editingItem.id}
            currency={currency}
            initial={editingItem}
            loggedMinutes={minutesByItem[editingItem.id] ?? 0}
            onSubmit={saveItemEdit}
            onCancel={() => setEditingItem(null)}
          />
        )}
      </Modal>

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="Share cosplay 🔗">
        {cosplay.share_token && shareUrl ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-ink/75">
              Anyone with this read-only link can view your progress, elements, reference gallery, and WIP photos (your private notes, email, and prices stay hidden).
            </p>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl}
                aria-label="Public share URL"
                className="min-w-0 flex-1 rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm"
              />
              <Button
                size="sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(shareUrl)
                  toast({ title: 'Link copied!', emoji: '📋' })
                }}
              >
                Copy
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-full bg-lilac/30 px-4 py-2 text-sm font-semibold hover:bg-lilac/50"
              >
                Preview public page ↗
              </a>
              <Button variant="danger" size="sm" disabled={sharingBusy} onClick={() => void disableSharing()}>
                {sharingBusy ? 'Updating…' : 'Turn off sharing 🔒'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-ink/75">
              Create a public read-only showcase link for Discord, Instagram, or group cosplay teammates!
            </p>
            <div className="flex gap-2">
              <Button disabled={sharingBusy} onClick={() => void enableSharing()}>
                {sharingBusy ? 'Creating link…' : 'Create public share link ✨'}
              </Button>
              <Button variant="ghost" onClick={() => setShareOpen(false)}>Cancel</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
