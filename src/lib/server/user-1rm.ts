import type { User1RM } from '@/lib/api/user-1rm'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertAffected } from './own'

export async function getUser1RMs(userId: string): Promise<User1RM[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db().from('user_1rm').select('*').eq('user_id', userId).order('updated_at', { ascending: true })
  if (error) throw new Error(error.message)
  return (data || []) as User1RM[]
}

export async function upsertUser1RM(record: User1RM) {
  const uid = await requireUserId()
  const { error } = await db().from('user_1rm').upsert(
    {
      user_id: uid,
      exercise_name: record.exercise_name,
      weight: record.weight,
      weight_unit: record.weight_unit,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,exercise_name' },
  )
  if (error) throw new Error(error.message)
}

export async function deleteUser1RM(id: string) {
  const uid = await requireUserId()
  const { data, error } = await db().from('user_1rm').delete().eq('id', id).eq('user_id', uid).select('id')
  if (error) throw new Error(error.message)
  assertAffected(data)
}
