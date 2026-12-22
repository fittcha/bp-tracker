import { getJSON } from './http'

export interface WorkoutTemplate {
  id?: string
  week_id: string
  day_number: number
  section: string
  exercise_name: string
  sets: string | null
  reps: string | null
  rest_seconds: number | null
  notes: string | null
  sort_order: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let weeksCache: any[] | null = null

export async function getWeeks() {
  if (weeksCache) return weeksCache
  weeksCache = await getJSON<any[]>('getWeeks', []) // eslint-disable-line @typescript-eslint/no-explicit-any
  return weeksCache
}

export const getTemplatesByWeek = (weekId: string) => getJSON<WorkoutTemplate[]>('getTemplatesByWeek', [weekId])
export const getTemplatesByIds = (ids: string[]) =>
  getJSON<{ id: string; sets: string | null; reps: string | null; rest_seconds: number | null }[]>('getTemplatesByIds', [ids])

export { createTemplate, deleteTemplate, copyWeekTemplates } from './actions'
