import type { CardioLog } from '@/lib/api/cardio-logs'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertAffected } from './own'

export async function getCardioLogs(date: string, userId: string): Promise<CardioLog[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('cardio_logs')
    .select('id, memo, completed')
    .eq('user_id', userId)
    .eq('date', date)
    .order('session_number', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as CardioLog[]
}

export async function setCardioCompleted(id: string, completed: boolean): Promise<void> {
  const uid = await requireUserId()
  const { data, error } = await db().from('cardio_logs').update({ completed }).eq('id', id).eq('user_id', uid).select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}
