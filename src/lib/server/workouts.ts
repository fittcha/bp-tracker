import type { Workout, WorkoutExercise, CurrentProgram } from '@/lib/api/workouts'
import { deriveProgram, type ProgramRow } from '@/lib/workout/program-week'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertOwns, assertAffected } from './own'

type ExInput = Omit<WorkoutExercise, 'id' | 'workout_id'>

export async function getPersonalWorkouts(userId: string): Promise<Workout[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('workouts')
    .select('*')
    .eq('owner_user_id', userId)
    .eq('archived', false)
    .order('category', { ascending: true, nullsFirst: false })
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as Workout[]
}

// 그 요일에 매핑된 공용 기본운동
export async function getDefaultWorkoutsForWeekday(weekday: number): Promise<Workout[]> {
  await requireUserId()
  const { data, error } = await db()
    .from('workouts')
    .select('*')
    .is('owner_user_id', null)
    .eq('default_weekday', weekday)
    .eq('archived', false)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as Workout[]
}

// 그 날짜에 배정된 공용 프로그램 세션 (날짜 기반). owner=공용, sort_order 순.
export async function getWorkoutsForDate(date: string): Promise<Workout[]> {
  await requireUserId()
  const { data, error } = await db()
    .from('workouts')
    .select('*')
    .is('owner_user_id', null)
    .eq('program_date', date)
    .eq('archived', false)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as Workout[]
}

// 홈 배너용: 활성 공용 프로그램의 진행 상태. 주차 판정은 program-week.deriveProgram(라벨 기준).
export async function getCurrentProgram(today: string): Promise<CurrentProgram | null> {
  await requireUserId()
  const { data, error } = await db()
    .from('workouts')
    .select('program_date, program_label')
    .is('owner_user_id', null)
    .not('program_date', 'is', null)
    .not('program_label', 'is', null)
    .eq('archived', false)
    .order('program_date', { ascending: true })
  if (error) throw new Error(error.message)
  return deriveProgram((data ?? []) as ProgramRow[], today)
}

// 공용 운동 또는 본인 개인 운동의 동작만. 남의 개인 운동이면 FORBIDDEN.
export async function getWorkoutExercises(workoutId: string): Promise<WorkoutExercise[]> {
  const uid = await requireUserId()
  const { data: w, error: we } = await db().from('workouts').select('owner_user_id').eq('id', workoutId).maybeSingle()
  if (we) throw new Error(we.message)
  if (w && w.owner_user_id !== null && w.owner_user_id !== uid) throw new Error('FORBIDDEN')
  const { data, error } = await db()
    .from('workout_exercises')
    .select('*')
    .eq('workout_id', workoutId)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as WorkoutExercise[]
}

export async function insertExercises(workoutId: string, exercises: ExInput[]): Promise<void> {
  if (exercises.length === 0) return
  const rows = exercises.map((ex, i) => ({ ...ex, workout_id: workoutId, sort_order: ex.sort_order ?? i }))
  const { error } = await db().from('workout_exercises').insert(rows)
  if (error) throw new Error(error.message)
}

// 동작 전량 교체(간단·견고). 기존 로그의 exercise_name은 복사본이라 영향 없음.
export async function replaceExercises(workoutId: string, exercises: ExInput[]): Promise<void> {
  const { error } = await db().from('workout_exercises').delete().eq('workout_id', workoutId)
  if (error) throw new Error(error.message)
  await insertExercises(workoutId, exercises)
}

export async function createPersonalWorkout(
  userId: string,
  title: string,
  category: string | null,
  exercises: ExInput[],
): Promise<Workout> {
  const uid = await requireUserId()
  assertSelf(userId, uid)
  const { data: w, error } = await db()
    .from('workouts')
    .insert({ title, owner_user_id: uid, created_by: uid, default_weekday: null, category })
    .select()
    .single()
  if (error) throw new Error(error.message)
  const workout = w as Workout
  await insertExercises(workout.id, exercises)
  return workout
}

export async function updatePersonalWorkout(
  workoutId: string,
  title: string,
  category: string | null,
  exercises: ExInput[],
): Promise<void> {
  const uid = await requireUserId()
  await assertOwns('workouts', workoutId, uid)
  const { data, error } = await db()
    .from('workouts')
    .update({ title, category })
    .eq('id', workoutId)
    .eq('owner_user_id', uid)
    .select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
  await replaceExercises(workoutId, exercises)
}

export async function archiveWorkout(workoutId: string): Promise<void> {
  const uid = await requireUserId()
  await assertOwns('workouts', workoutId, uid)
  const { data, error } = await db()
    .from('workouts')
    .update({ archived: true })
    .eq('id', workoutId)
    .eq('owner_user_id', uid)
    .select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}
