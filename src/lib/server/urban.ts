import type { Workout, WorkoutExercise } from '@/lib/api/workouts'
import type { UrbanLogRow } from '@/lib/workout/urban-stats'
import { URBAN_CATEGORY } from '@/lib/urban-editors'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertEditor, assertAffected } from './own'
import { insertExercises, replaceExercises } from './workouts'

export async function getUrbanTrainings(): Promise<Workout[]> {
  await requireUserId()
  const { data, error } = await db()
    .from('workouts')
    .select('*')
    .is('owner_user_id', null)
    .is('default_weekday', null)
    .is('program_date', null)
    .eq('category', URBAN_CATEGORY)
    .eq('archived', false)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as Workout[]
}

// 통계용: 그 유저의 urban 훈련 로그 전부(완료 여부·메모 포함). 집계는 deriveUrbanStats가 한다.
export async function getUrbanLogs(userId: string): Promise<UrbanLogRow[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('workout_logs')
    .select('date, completed, memo, workout_exercises!inner ( workout_id, workouts!inner ( category ) )')
    .eq('user_id', userId)
    .eq('workout_exercises.workouts.category', URBAN_CATEGORY)
  if (error) throw new Error(error.message)
  type Row = { date: string; completed: boolean; memo: string | null; workout_exercises?: { workout_id: string } | null }
  return ((data ?? []) as unknown as Row[])
    .filter((r) => !!r.workout_exercises?.workout_id)
    .map((r) => ({ workoutId: r.workout_exercises!.workout_id, date: r.date, completed: r.completed, memo: r.memo }))
}

// 새 urban 훈련. sort_order는 현재 최대 + 1 → 목록 맨 아래에 붙는다.
export async function createUrbanTraining(
  title: string,
  exercises: Omit<WorkoutExercise, 'id' | 'workout_id'>[],
): Promise<Workout> {
  await assertEditor()
  const { data: last, error: le } = await db()
    .from('workouts')
    .select('sort_order')
    .is('owner_user_id', null)
    .is('default_weekday', null)
    .is('program_date', null)
    .eq('category', URBAN_CATEGORY)
    .order('sort_order', { ascending: false })
    .limit(1)
  if (le) throw new Error(le.message)
  const nextOrder = ((last?.[0] as { sort_order: number } | undefined)?.sort_order ?? -1) + 1

  const { data, error } = await db()
    .from('workouts')
    .insert({
      title,
      owner_user_id: null,
      default_weekday: null,
      program_date: null,
      program_label: null,
      category: URBAN_CATEGORY,
      sort_order: nextOrder,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  const workout = data as Workout
  await insertExercises(workout.id, exercises)
  return workout
}

// 동작 전체 교체 방식. 대상은 공용 urban 항목만.
export async function updateUrbanTraining(
  workoutId: string,
  title: string,
  exercises: Omit<WorkoutExercise, 'id' | 'workout_id'>[],
): Promise<void> {
  await assertEditor()
  const { data, error } = await db()
    .from('workouts')
    .update({ title, category: URBAN_CATEGORY })
    .eq('id', workoutId)
    .is('owner_user_id', null)
    .eq('category', URBAN_CATEGORY)
    .select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
  await replaceExercises(workoutId, exercises)
}

// 삭제 = 아카이브. 행을 지우면 이미 담아 기록한 로그의 FK가 끊긴다. 복구: archived = false.
export async function archiveUrbanTraining(workoutId: string): Promise<void> {
  await assertEditor()
  const { data, error } = await db()
    .from('workouts')
    .update({ archived: true })
    .eq('id', workoutId)
    .is('owner_user_id', null)
    .eq('category', URBAN_CATEGORY)
    .select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}
