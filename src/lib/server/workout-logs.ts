import type { WorkoutExercise } from '@/lib/api/workouts'
import type { WorkoutLog, WorkoutLogJoined } from '@/lib/api/workout-logs'
import { buildLogRowsForWorkouts } from '@/lib/workout/log-rows'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertAffected } from './own'

export async function getWorkoutLogs(date: string, userId: string) {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('workout_logs')
    .select('*')
    .eq('date', date)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

// id가 있으면 보낸 칸만 고친다(undefined인 칸은 요청에서 빠진다).
export async function upsertWorkoutLog(log: Partial<WorkoutLog>) {
  const uid = await requireUserId()
  if (log.id) {
    const { data, error } = await db()
      .from('workout_logs')
      .update({ completed: log.completed, weight_lb: log.weight_lb, weight_unit: log.weight_unit, memo: log.memo })
      .eq('id', log.id)
      .eq('user_id', uid)
      .select('id')
    if (error) throw new Error(error.message)
    assertAffected(data)
  } else {
    const { data, error } = await db()
      .from('workout_logs')
      .insert({ ...log, user_id: uid })
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data
  }
}

async function insertLogs(logs: Omit<WorkoutLog, 'id'>[]): Promise<WorkoutLog[]> {
  if (logs.length === 0) return []
  const { data, error } = await db().from('workout_logs').insert(logs).select()
  if (error) throw new Error(error.message)
  return (data ?? []) as WorkoutLog[]
}

export async function addCustomExercise(
  date: string,
  exerciseName: string,
  userId: string,
  section?: string,
  customSets?: string,
  customReps?: string,
) {
  const uid = await requireUserId()
  assertSelf(userId, uid)
  const { data, error } = await db()
    .from('workout_logs')
    .insert({
      date,
      user_id: uid,
      template_id: null,
      is_custom: true,
      exercise_name: exerciseName,
      section: section || null,
      completed: false,
      weight_lb: null,
      weight_unit: 'lb',
      memo: null,
      custom_sets: customSets || null,
      custom_reps: customReps || null,
      custom_notes: null,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateCustomExercise(
  id: string,
  fields: { exercise_name: string; section: string | null; custom_sets: string | null; custom_reps: string | null },
) {
  const uid = await requireUserId()
  const { data, error } = await db()
    .from('workout_logs')
    .update({
      exercise_name: fields.exercise_name,
      section: fields.section,
      custom_sets: fields.custom_sets,
      custom_reps: fields.custom_reps,
    })
    .eq('id', id)
    .eq('user_id', uid)
    .select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}

export async function deleteWorkoutLog(id: string) {
  const uid = await requireUserId()
  const { data, error } = await db().from('workout_logs').delete().eq('id', id).eq('user_id', uid).select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}

// 그날 카드 통째로 빼기: 해당 로그 id들 일괄 삭제. 본인 로그만 지워진다. (운동 정의는 보존)
export async function deleteWorkoutLogs(ids: string[]) {
  const uid = await requireUserId()
  if (ids.length === 0) return
  const { error } = await db().from('workout_logs').delete().in('id', ids).eq('user_id', uid)
  if (error) throw new Error(error.message)
}

export async function searchWorkoutLogs(query: string, userId: string, completedOnly: boolean = true) {
  assertSelf(userId, await requireUserId())
  let q = db().from('workout_logs').select('*').eq('user_id', userId).ilike('exercise_name', `%${query}%`)
  if (completedOnly) q = q.eq('completed', true)
  const { data, error } = await q
    .order('date', { ascending: false })
    .order('section', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

export async function getWorkoutLogsWithWorkout(
  date: string,
  userId: string,
): Promise<WorkoutLogJoined[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('workout_logs')
    .select(
      'id, user_id, date, created_at, template_id, workout_exercise_id, is_custom, exercise_name, section, completed, weight_lb, weight_unit, memo, custom_sets, custom_reps, custom_notes, set_group, set_info, set_lead, ' +
        'workout_exercises ( workout_id, sort_order, workouts ( title, owner_user_id, program_label, category ) ), ' +
        'workout_templates ( sets, reps, notes, sort_order )',
    )
    .eq('date', date)
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
  // 동작 표시 순서. 시즌2 로그는 workout_exercises.sort_order, 시즌1 템플릿 로그는
  // workout_templates.sort_order로 원래 순서가 보존돼 있다. 둘 다 없으면(커스텀) 동순위 →
  // created_at·id로 안정 정렬. 예전엔 we.sort_order만 봐서 템플릿/커스텀 행이 비결정적
  // 순서로 와 '같은 섹션 안 동작이 뒤섞여' 보이던 문제 해결.
  const orderKey = (r: Record<string, unknown>): number => {
    const we = (r.workout_exercises as { sort_order?: number } | null)?.sort_order
    const tpl = (r.workout_templates as { sort_order?: number } | null)?.sort_order
    return we ?? tpl ?? 9999
  }
  const sorted = ((data ?? []) as unknown as Record<string, unknown>[]).slice().sort((a, b) => {
    const d = orderKey(a) - orderKey(b)
    if (d !== 0) return d
    const ca = String(a.created_at ?? ''), cb = String(b.created_at ?? '')
    if (ca !== cb) return ca < cb ? -1 : 1
    return String(a.id ?? '') < String(b.id ?? '') ? -1 : 1
  })
  return sorted.map((row) => {
    const we = row.workout_exercises as
      | { workout_id: string; sort_order?: number; workouts?: { title: string; owner_user_id: string | null; program_label: string | null; category: string | null } | null }
      | null
    const tmpl = row.workout_templates as { sets: string | null; reps: string | null; notes: string | null } | null
    const { workout_exercises, workout_templates, ...rest } = row
    void workout_exercises
    void workout_templates
    const base = rest as unknown as WorkoutLog
    return {
      ...base,
      // 시즌1 레거시 등 template 연결 로그: 세트/횟수/노트가 workout_templates에 있음 → 렌더용 custom_*로 보강
      custom_sets: base.custom_sets || tmpl?.sets || null,
      custom_reps: base.custom_reps || tmpl?.reps || null,
      custom_notes: base.custom_notes || tmpl?.notes || null,
      workout: we
        ? { workout_id: we.workout_id, title: we.workouts?.title ?? '', owner_user_id: we.workouts?.owner_user_id ?? null, program_label: we.workouts?.program_label ?? null, category: we.workouts?.category ?? null }
        : null,
    }
  })
}

// 여러 운동을 한 날짜에 한 번에 담는다. 라운드트립 3번(동작 일괄조회 → 그날 로그 조회 → 삽입)으로 고정.
// 중복 판정은 buildLogRowsForWorkouts(순수·테스트됨). 공용 또는 본인 개인 운동만 담을 수 있다.
export async function addWorkoutsToDate(userId: string, date: string, workoutIds: string[]): Promise<WorkoutLog[]> {
  const uid = await requireUserId()
  assertSelf(userId, uid)
  if (workoutIds.length === 0) return []
  const { data: ws, error: wse } = await db().from('workouts').select('id, owner_user_id').in('id', workoutIds)
  if (wse) throw new Error(wse.message)
  if (((ws ?? []) as { owner_user_id: string | null }[]).some((w) => w.owner_user_id !== null && w.owner_user_id !== uid)) {
    throw new Error('FORBIDDEN')
  }
  const { data: exData, error: ee } = await db()
    .from('workout_exercises')
    .select('*')
    .in('workout_id', workoutIds)
    .order('sort_order', { ascending: true })
  if (ee) throw new Error(ee.message)
  const byWorkout = new Map<string, WorkoutExercise[]>()
  for (const ex of (exData ?? []) as WorkoutExercise[]) {
    const arr = byWorkout.get(ex.workout_id)
    if (arr) arr.push(ex)
    else byWorkout.set(ex.workout_id, [ex])
  }
  if (byWorkout.size === 0) return []

  const { data: existing, error: xe } = await db()
    .from('workout_logs')
    .select('workout_exercise_id, exercise_name')
    .eq('user_id', uid)
    .eq('date', date)
  if (xe) throw new Error(xe.message)
  const exist = (existing ?? []) as { workout_exercise_id: string | null; exercise_name: string }[]

  const rows = buildLogRowsForWorkouts({
    userId: uid,
    date,
    workouts: workoutIds.map((id) => ({ workoutId: id, exercises: byWorkout.get(id) ?? [] })),
    existingExerciseIds: new Set(exist.map((r) => r.workout_exercise_id).filter((v): v is string => !!v)),
    existingNames: new Set(exist.map((r) => r.exercise_name)),
  })
  return insertLogs(rows)
}

export async function addWorkoutToDate(userId: string, date: string, workoutId: string): Promise<WorkoutLog[]> {
  return addWorkoutsToDate(userId, date, [workoutId])
}

// 캘린더용: 기간 내 '완료 동작이 1개 이상' 있는 날짜 목록(중복 제거).
export async function getCompletedDatesInRange(userId: string, startDate: string, endDate: string): Promise<string[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('workout_logs')
    .select('date')
    .eq('user_id', userId)
    .eq('completed', true)
    .gte('date', startDate)
    .lte('date', endDate)
  if (error) throw new Error(error.message)
  return [...new Set((data ?? []).map((r: { date: string }) => r.date))]
}

// 캘린더용: 기간 내 운동 로그가 '있는' 모든 날짜(완료 무관, 중복 제거).
export async function getWorkoutDatesInRange(userId: string, startDate: string, endDate: string): Promise<string[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('workout_logs')
    .select('date')
    .eq('user_id', userId)
    .gte('date', startDate)
    .lte('date', endDate)
  if (error) throw new Error(error.message)
  return [...new Set((data ?? []).map((r: { date: string }) => r.date))]
}
