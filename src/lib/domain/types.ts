export type CosplayStatus = 'planning' | 'in_progress' | 'completed'
export type ItemMode = 'buy' | 'make'
export type ItemStatus = 'todo' | 'in_progress' | 'done'
export type ItemCategory =
  | 'clothing' | 'armor' | 'props' | 'wig' | 'makeup'
  | 'accessories' | 'shoes' | 'materials' | 'other'

export type DefaultView = 'cards' | 'bubbles' | 'list'

export interface Profile {
  id: string
  display_name: string | null
  avatar_url: string | null
  currency: string
  created_at: string | null
  onboarded: boolean
  default_view: DefaultView
  celebrations: boolean
}

export interface ImageFrame {
  x: number
  y: number
  zoom: number
}

export interface Cosplay {
  id: string
  user_id: string
  character_name: string
  series: string | null
  variant: string | null
  cover_image_path: string | null
  cover_frame?: ImageFrame | null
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

export interface RefPhoto {
  id: string
  user_id: string
  storage_path: string
  position: number
  frame?: ImageFrame | null
  created_at: string | null
}

export interface CosplayPhoto extends RefPhoto {
  cosplay_id: string
}

export interface ItemPhoto extends RefPhoto {
  item_id: string
}

export type FixKind = 'new_item' | 'fix' | 'upgrade'

export interface CosplayFix {
  id: string
  user_id: string
  cosplay_id: string
  kind: FixKind
  item_id: string | null
  title: string
  notes: string | null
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
  item_id?: string | null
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
  steps_done: number
  reference_photos_count: number
  fixes_done: number
  total_cosplays: number
  favourite_cosplays: number
  events_planned: number
  distinct_categories_done: number
}

export type CosplaySummaryItem = Pick<Item, 'price' | 'quantity' | 'status'> & {
  item_steps?: Pick<ItemStep, 'is_done'>[]
}

export interface EventDeadlineLink {
  event_id: string
  start_date: string
  planned_day: string | null
}

export type CosplaySummary = Cosplay & {
  items: CosplaySummaryItem[]
  time_logs: Pick<TimeLog, 'minutes'>[]
  event_ids: string[]
  event_deadlines?: EventDeadlineLink[]
}

export const ITEM_STATUS_LABELS: Record<ItemMode, Record<ItemStatus, string>> = {
  buy: { todo: 'Need to buy', in_progress: 'Ordered', done: 'Got it!' },
  make: { todo: 'To make', in_progress: 'Making', done: 'Made!' },
}

export const ITEM_CATEGORIES: { value: ItemCategory; label: string }[] = [
  { value: 'clothing', label: 'Clothing' },
  { value: 'armor', label: 'Armor' },
  { value: 'props', label: 'Props' },
  { value: 'wig', label: 'Wig' },
  { value: 'makeup', label: 'Makeup' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'materials', label: 'Materials' },
  { value: 'other', label: 'Other' },
]
