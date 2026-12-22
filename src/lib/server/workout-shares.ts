import { buildSharePayload, filterNewRecipients, type SharePayload } from '@/lib/workout/share-payload'
import type { PendingShare, SentShare } from '@/lib/api/workout-shares'
import type { Workout } from '@/lib/api/workouts'
import { db } from './db'
import { assertAffected, assertOwns, assertSelf } from './own'
import { requireUserId } from './session'
import { createPersonalWorkout, getWorkoutExercises } from './workouts'

// 보낸 사람 = 세션 uid, 원본은 uid 것이어야 한다. payload 스냅샷, 이미 대기 중인 수신자는 건너뜀.
export async function shareWorkout(fromId: string, sourceWorkoutId: string, toIds: string[]): Promise<void> {
  const uid = await requireUserId()
  assertSelf(fromId, uid)
  await assertOwns('workouts', sourceWorkoutId, uid)
  if (toIds.length === 0) return
  const { data: w, error: we } = await db().from('workouts').select('title, category').eq('id', sourceWorkoutId).single()
  if (we) throw new Error(we.message)
  const exercises = await getWorkoutExercises(sourceWorkoutId)
  const payload: SharePayload = buildSharePayload(w as Pick<Workout, 'title' | 'category'>, exercises)

  const { data: existing, error: ee } = await db()
    .from('workout_shares').select('to_user_id')
    .eq('from_user_id', uid).eq('source_workout_id', sourceWorkoutId).in('to_user_id', toIds)
  if (ee) throw new Error(ee.message)
  const targets = filterNewRecipients(toIds, (existing ?? []).map((r) => r.to_user_id as string))
  if (targets.length === 0) return

  const rows = targets.map((toId) => ({ from_user_id: uid, to_user_id: toId, source_workout_id: sourceWorkoutId, payload }))
  const { error: ie } = await db().from('workout_shares').insert(rows)
  if (ie) throw new Error(ie.message)
}

async function usernames(ids: string[]) {
  const { data, error } = await db().from('users').select('id, username, avatar_url').in('id', ids)
  if (error) throw new Error(error.message)
  return new Map(
    (data ?? []).map((u) => [u.id as string, { username: u.username as string, avatarUrl: (u.avatar_url as string | null) ?? null }]),
  )
}

export async function getPendingShares(toId: string): Promise<PendingShare[]> {
  const uid = await requireUserId()
  assertSelf(toId, uid)
  const { data, error } = await db()
    .from('workout_shares').select('id, from_user_id, payload')
    .eq('to_user_id', uid).order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as { id: string; from_user_id: string; payload: SharePayload }[]
  if (rows.length === 0) return []
  const byId = await usernames([...new Set(rows.map((r) => r.from_user_id))])
  return rows.map((r) => {
    const info = byId.get(r.from_user_id)
    return { id: r.id, fromUsername: info?.username ?? '알 수 없음', title: r.payload?.title ?? '운동', avatarUrl: info?.avatarUrl ?? null }
  })
}

export async function getSentPendingShares(fromId: string, sourceWorkoutId: string): Promise<SentShare[]> {
  const uid = await requireUserId()
  assertSelf(fromId, uid)
  const { data, error } = await db()
    .from('workout_shares').select('id, to_user_id')
    .eq('from_user_id', uid).eq('source_workout_id', sourceWorkoutId).order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as { id: string; to_user_id: string }[]
  if (rows.length === 0) return []
  const byId = await usernames([...new Set(rows.map((r) => r.to_user_id))])
  return rows.map((r) => {
    const info = byId.get(r.to_user_id)
    return { id: r.id, toUsername: info?.username ?? '알 수 없음', avatarUrl: info?.avatarUrl ?? null }
  })
}

// 수락: 받는 사람만. payload로 내 라이브러리에 개인운동 생성 후 행 삭제.
export async function acceptShare(shareId: string): Promise<void> {
  const uid = await requireUserId()
  const { data, error } = await db()
    .from('workout_shares').select('payload').eq('id', shareId).eq('to_user_id', uid).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('FORBIDDEN')
  const payload = data.payload as SharePayload
  if (payload?.title) await createPersonalWorkout(uid, payload.title, payload.category ?? null, payload.exercises ?? [])
  await deleteShare(shareId, 'to_user_id', uid)
}

async function deleteShare(shareId: string, col: 'to_user_id' | 'from_user_id', uid: string) {
  const { data, error } = await db().from('workout_shares').delete().eq('id', shareId).eq(col, uid).select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}

export async function rejectShare(shareId: string): Promise<void> {
  await deleteShare(shareId, 'to_user_id', await requireUserId())
}
export async function cancelShare(shareId: string): Promise<void> {
  await deleteShare(shareId, 'from_user_id', await requireUserId())
}
