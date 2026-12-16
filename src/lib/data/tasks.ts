import type { SupabaseClient } from '@supabase/supabase-js'
import type { Task } from '@/lib/domain/types'
import { taskDonePatch } from './detail-helpers'

export type TaskInput = { cosplay_id: string; title: string; due_date: string | null }
export type TaskPatch = Partial<Pick<Task, 'title' | 'due_date' | 'is_done'>>

export async function listTasks(sb: SupabaseClient, cosplayId: string): Promise<Task[]> {
  const { data, error } = await sb.from('tasks').select('*').eq('cosplay_id', cosplayId).order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Task[]
}

export async function createTask(sb: SupabaseClient, input: TaskInput): Promise<Task> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('tasks').insert({ ...input, user_id: user.id }).select().single()
  if (error) throw error
  return data as Task
}

/** Setting `is_done` also sets/clears `done_at`. */
export async function updateTask(sb: SupabaseClient, id: string, patch: TaskPatch): Promise<Task> {
  const body = patch.is_done !== undefined ? { ...patch, ...taskDonePatch(patch.is_done) } : patch
  const { data, error } = await sb.from('tasks').update(body).eq('id', id).select().single()
  if (error) throw error
  return data as Task
}

export async function deleteTask(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('tasks').delete().eq('id', id)
  if (error) throw error
}
