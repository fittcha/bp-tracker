import type { OneRM, NRM, PaceRecord } from '@/lib/api/pr'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertAffected } from './own'

const MISSING_TABLE = 'PGRST205' // 테이블 미생성(마이그레이션 PENDING) 시 빈 목록

type Table = 'user_1rm' | 'user_nrm' | 'user_pace_records'

async function list<T>(table: Table, userId: string, orders: string[]): Promise<T[]> {
  assertSelf(userId, await requireUserId())
  let q = db().from(table).select('*').eq('user_id', userId)
  for (const o of orders) q = q.order(o)
  const { data, error } = await q
  if (error) {
    if (error.code === MISSING_TABLE) return []
    throw new Error(error.message)
  }
  return (data || []) as T[]
}

// 같은 키(match)의 행이 있으면 갱신, 없으면 추가. user_id는 항상 세션 uid.
async function upsertRow<T>(table: Table, userId: string, match: Record<string, unknown>, values: Record<string, unknown>): Promise<T> {
  assertSelf(userId, await requireUserId())
  let q = db().from(table).select('id').eq('user_id', userId)
  for (const [c, v] of Object.entries(match)) q = q.eq(c, v)
  const { data: existing } = await q.maybeSingle()
  const res = existing
    ? await db().from(table).update({ ...values, updated_at: new Date().toISOString() }).eq('id', (existing as { id: string }).id).eq('user_id', userId).select().single()
    : await db().from(table).insert({ ...match, ...values, user_id: userId }).select().single()
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

async function deleteRow(table: Table, id: string) {
  const uid = await requireUserId()
  const { data, error } = await db().from(table).delete().eq('id', id).eq('user_id', uid).select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}

export const getAll1RM = (userId: string) => list<OneRM>('user_1rm', userId, ['exercise_name'])
export const upsert1RM = (userId: string, exerciseName: string, weight: number | null, weightUnit: string) =>
  upsertRow<OneRM>('user_1rm', userId, { exercise_name: exerciseName }, { weight, weight_unit: weightUnit })
export const delete1RM = (id: string) => deleteRow('user_1rm', id)

export const getAllNRM = (userId: string) => list<NRM>('user_nrm', userId, ['rep_max', 'exercise_name'])
export const upsertNRM = (userId: string, exerciseName: string, repMax: number, weight: number | null, weightUnit: string) =>
  upsertRow<NRM>('user_nrm', userId, { exercise_name: exerciseName, rep_max: repMax }, { weight, weight_unit: weightUnit })
export const deleteNRM = (id: string) => deleteRow('user_nrm', id)

export const getAllPaceRecords = (userId: string) => list<PaceRecord>('user_pace_records', userId, ['equipment', 'distance'])
export const upsertPaceRecord = (userId: string, equipment: string, distance: string, timeSeconds: number | null) =>
  upsertRow<PaceRecord>('user_pace_records', userId, { equipment, distance }, { time_seconds: timeSeconds })
export const deletePaceRecord = (id: string) => deleteRow('user_pace_records', id)
