import type { DailyLog } from '@/lib/api/daily-logs'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertAffected } from './own'

export async function getDailyLog(date: string, userId: string): Promise<DailyLog | null> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db().from('daily_logs').select('*').eq('date', date).eq('user_id', userId).single()
  if (error && error.code !== 'PGRST116') throw new Error(error.message)
  return (data ?? null) as DailyLog | null
}

export async function upsertDailyLog(log: DailyLog) {
  const uid = await requireUserId()
  if (log.id) {
    const { id, user_id: _ignored, ...updateData } = log
    void _ignored
    const { data, error } = await db().from('daily_logs').update(updateData).eq('id', id).eq('user_id', uid).select('id')
    if (error) throw new Error(error.message)
    assertAffected(data)
  } else {
    const { error } = await db().from('daily_logs').insert({ ...log, user_id: uid })
    if (error) throw new Error(error.message)
  }
}

export async function getWeightSeries(userId: string): Promise<{ date: string; weight_kg: number }[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db().from('daily_logs').select('date, weight_kg').eq('user_id', userId).order('date', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data || []) as { date: string; weight_kg: number | null }[]).filter(r => r.weight_kg != null) as { date: string; weight_kg: number }[]
}
