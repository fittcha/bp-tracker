import { getJSON } from './http'
import type { CurrentProgram } from '@/lib/workout/program-week'

export interface Workout {
  id: string
  title: string
  owner_user_id: string | null
  default_weekday: number | null
  category: string | null
  notes: string | null
  archived: boolean
  sort_order: number
  created_by: string | null
  program_date?: string | null   // 공용 프로그램 세션 날짜(YYYY-MM-DD)
  program_label?: string | null  // 프로그램 태그 eyebrow
  created_at?: string
}

export interface WorkoutExercise {
  id: string
  workout_id: string
  section: string | null
  exercise_name: string
  sets: string | null
  reps: string | null
  notes: string | null
  sort_order: number
  set_group?: number | null  // 개인운동 세트 그룹 순서(1-based)
  set_info?: string | null   // 그룹 헤더(예: '3 Sets')
  set_lead?: string | null   // 그룹 위 연결자('into'|자유텍스트|null)
}

export type { CurrentProgram }

export const getPersonalWorkouts = (userId: string): Promise<Workout[]> => getJSON('getPersonalWorkouts', [userId])
export const getDefaultWorkoutsForWeekday = (weekday: number): Promise<Workout[]> => getJSON('getDefaultWorkoutsForWeekday', [weekday])
export const getWorkoutsForDate = (date: string): Promise<Workout[]> => getJSON('getWorkoutsForDate', [date])
export const getCurrentProgram = (today: string): Promise<CurrentProgram | null> => getJSON('getCurrentProgram', [today])
export const getWorkoutExercises = (workoutId: string): Promise<WorkoutExercise[]> => getJSON('getWorkoutExercises', [workoutId])

export { createPersonalWorkout, updatePersonalWorkout, archiveWorkout } from './actions'
