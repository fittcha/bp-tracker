import { getJSON } from './http'

export interface WorkoutLog {
  id?: string
  user_id?: string
  date: string
  template_id: string | null
  workout_exercise_id: string | null
  is_custom: boolean
  exercise_name: string
  section: string | null
  completed: boolean
  weight_lb: number | null
  weight_unit: 'lb' | 'kg'
  memo: string | null
  custom_sets: string | null
  custom_reps: string | null
  custom_notes: string | null
  set_group?: number | null
  set_info?: string | null
  set_lead?: string | null
}

export type WorkoutLogPatch = Partial<Pick<WorkoutLog, 'completed' | 'weight_lb' | 'weight_unit' | 'memo'>>

export type WorkoutLogJoined = WorkoutLog & {
  workout?: { workout_id: string; title: string; owner_user_id: string | null; program_label: string | null; category: string | null } | null
}

export const getWorkoutLogs = (date: string, userId: string): Promise<WorkoutLog[]> => getJSON('getWorkoutLogs', [date, userId])
export const searchWorkoutLogs = (query: string, userId: string, completedOnly: boolean = true): Promise<WorkoutLog[]> =>
  getJSON('searchWorkoutLogs', [query, userId, completedOnly])
export const getWorkoutLogsWithWorkout = (date: string, userId: string): Promise<WorkoutLogJoined[]> =>
  getJSON('getWorkoutLogsWithWorkout', [date, userId])
export const getCompletedDatesInRange = (userId: string, startDate: string, endDate: string): Promise<string[]> =>
  getJSON('getCompletedDatesInRange', [userId, startDate, endDate])
export const getWorkoutDatesInRange = (userId: string, startDate: string, endDate: string): Promise<string[]> =>
  getJSON('getWorkoutDatesInRange', [userId, startDate, endDate])

export {
  updateWorkoutLogs, addCustomExercise, updateCustomExercise, deleteWorkoutLog, deleteWorkoutLogs,
  addWorkoutsToDate, addWorkoutToDate,
} from './actions'
