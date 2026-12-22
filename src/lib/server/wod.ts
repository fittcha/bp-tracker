import type { WodRecord } from '@/lib/api/wod'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertAffected } from './own'

const MISSING_TABLE = 'PGRST205' // 테이블 미생성(마이그레이션 PENDING) 시 빈 목록

async function records(userId: string, wodName?: string): Promise<WodRecord[]> {
  assertSelf(userId, await requireUserId())
  let q = db().from('wod_records').select('*').eq('user_id', userId)
  if (wodName !== undefined) q = q.eq('wod_name', wodName)
  const { data, error } = await q.order('recorded_at', { ascending: false })
  if (error) {
    if (error.code === MISSING_TABLE) return []
    throw new Error(error.message)
  }
  return (data || []) as WodRecord[]
}

export const getAllWodRecords = (userId: string) => records(userId)
export const getWodRecords = (userId: string, wodName: string) => records(userId, wodName)

export async function createWodRecord(userId: string, record: Omit<WodRecord, 'id' | 'user_id' | 'created_at'>): Promise<WodRecord> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db().from('wod_records').insert({ ...record, user_id: userId }).select().single()
  if (error) throw new Error(error.message)
  return data as WodRecord
}

export async function deleteWodRecord(id: string) {
  const uid = await requireUserId()
  const { data, error } = await db().from('wod_records').delete().eq('id', id).eq('user_id', uid).select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}
