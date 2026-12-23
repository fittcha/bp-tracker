import { getJSON } from './http'

export interface DailyLog {
  id?: string
  user_id?: string
  date: string
  weight_kg: number | null
  sleep_time: string | null
  wake_time: string | null
  sleep_hours: number | null
  workout_done: boolean
  sugar_processed: string
  total_calories: number | null
  carbs_g: number | null
  protein_g: number | null
  fat_g: number | null
  food_image_url: string | null
  supplements: string | null
  water_liters: number | null
  memo: string | null
  meal_completed: number | null
  meal_total: number | null
  meal_checked: string[] | null
}

export const getDailyLog = (date: string, userId: string): Promise<DailyLog | null> => getJSON('getDailyLog', [date, userId])
export const getWeightSeries = (userId: string): Promise<{ date: string; weight_kg: number }[]> => getJSON('getWeightSeries', [userId])
export { upsertDailyLog } from './actions'
