export type CosplayStatus = 'planning' | 'in_progress' | 'completed'
export type ItemMode = 'buy' | 'make'
export type ItemStatus = 'todo' | 'in_progress' | 'done'
export type ItemCategory =
  | 'clothing' | 'armor' | 'props' | 'wig' | 'makeup'
  | 'accessories' | 'shoes' | 'materials' | 'other'

export interface Profile {
  id: string
  display_name: string | null
  avatar_url: string | null
  currency: string
  created_at: string | null
  onboarded: boolean
  default_view: 'cards' | 'bubbles'
  celebrations: boolean
}

export interface Cosplay {
  id: string
  user_id: string
  character_name: string
  series: string | null
  variant: string | null
  cover_image_path: string | null
  notes: string | null
  status: CosplayStatus
  is_favourite: boolean
  is_archived: boolean
  budget: number | null
  started_at: string | null
  finished_at: string | null
  deadline: string | null
  color: string | null
  category_order: string[] | null
  created_at: string | null
  updated_at: string | null
}

export interface Item {
  id: string
  user_id: string
  cosplay_id: string
  name: string
  mode: ItemMode
  category: ItemCategory
  url: string | null
  store: string | null
  image_url: string | null
  price: number | null
  quantity: number
  status: ItemStatus
  notes: string | null
  position: number
  done_at: string | null
  created_at: string | null
}

export interface ItemStep {
  id: string
  user_id: string
  item_id: string
  title: string
  is_done: boolean
  done_at: string | null
  position: number
  created_at: string | null
}

export interface Task {
  id: string
  user_id: string
  cosplay_id: string
  title: string
  is_done: boolean
  done_at: string | null
  due_date: string | null
  position: number
  created_at: string | null
}

export interface TimeLog {
  id: string
  user_id: string
  cosplay_id: string
  minutes: number
  note: string | null
  logged_on: string
  created_at: string | null
}

export interface ConEvent {
  id: string
  user_id: string
  name: string
  location: string | null
  start_date: string
  end_date: string | null
  url: string | null
  notes: string | null
  created_at: string | null
}

export interface CosplayEventLink {
  cosplay_id: string
  event_id: string
  user_id: string
  planned_day: string | null
  created_at: string | null
}

export interface UserStats {
  user_id: string
  buy_items_done: number
  make_items_done: number
  tasks_done: number
  minutes_logged: number
  max_minutes_one_cosplay: number
  cosplays_started: number
  cosplays_completed: number
  linked_items: number
  con_ready_events: number
}

export type CosplaySummary = Cosplay & {
  items: Pick<Item, 'price' | 'quantity' | 'status'>[]
  time_logs: Pick<TimeLog, 'minutes'>[]
  event_ids: string[]
}

export const ITEM_STATUS_LABELS: Record<ItemMode, Record<ItemStatus, string>> = {
  buy: { todo: 'Need to buy', in_progress: 'Ordered', done: 'Got it!' },
  make: { todo: 'To make', in_progress: 'Making', done: 'Made!' },
}

export const ITEM_CATEGORIES: { value: ItemCategory; label: string; emoji: string }[] = [
  { value: 'clothing', label: 'Clothing', emoji: '👗' },
  { value: 'armor', label: 'Armor', emoji: '🛡️' },
  { value: 'props', label: 'Props', emoji: '🗡️' },
  { value: 'wig', label: 'Wig', emoji: '💇' },
  { value: 'makeup', label: 'Makeup', emoji: '💄' },
  { value: 'accessories', label: 'Accessories', emoji: '💍' },
  { value: 'shoes', label: 'Shoes', emoji: '👢' },
  { value: 'materials', label: 'Materials', emoji: '🧵' },
  { value: 'other', label: 'Other', emoji: '✨' },
]
