import type { WorkoutTemplate } from '@/lib/api/workout-templates'
import { db } from './db'
import { requireUserId } from './session'
import { assertEditor } from './own'

export async function getWeeks() {
  await requireUserId()
  const { data, error } = await db().from('weeks').select('*').order('week_number', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

export async function getTemplatesByWeek(weekId: string) {
  await requireUserId()
  const { data, error } = await db()
    .from('workout_templates')
    .select('*')
    .eq('week_id', weekId)
    .order('day_number', { ascending: true })
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

export async function getTemplatesByIds(
  ids: string[],
): Promise<{ id: string; sets: string | null; reps: string | null; rest_seconds: number | null }[]> {
  await requireUserId()
  if (ids.length === 0) return []
  const { data, error } = await db().from('workout_templates').select('id, sets, reps, rest_seconds').in('id', ids)
  if (error) throw new Error(error.message)
  return (data ?? []) as { id: string; sets: string | null; reps: string | null; rest_seconds: number | null }[]
}

export async function createTemplate(data: Omit<WorkoutTemplate, 'id'>) {
  await assertEditor()
  const { data: result, error } = await db().from('workout_templates').insert(data).select().single()
  if (error) throw new Error(error.message)
  return result
}

export async function deleteTemplate(id: string) {
  await assertEditor()
  const { error } = await db().from('workout_templates').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function copyWeekTemplates(fromWeekId: string, toWeekId: string) {
  await assertEditor()
  const templates = await getTemplatesByWeek(fromWeekId)
  if (!templates?.length) return
  const newTemplates = templates.map(({ id, week_id, ...rest }) => ({ ...rest, week_id: toWeekId }))
  const { error } = await db().from('workout_templates').insert(newTemplates)
  if (error) throw new Error(error.message)
}
