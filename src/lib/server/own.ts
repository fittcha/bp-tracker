import { URBAN_EDITORS } from '@/lib/urban-editors'
import { db } from './db'
import { requireUser } from './session'

export function assertSelf(userId: string, uid: string): void {
  if (userId !== uid) throw new Error('FORBIDDEN')
}

// 쓰기 쿼리에 .select('id')를 붙여 받은 영향 행. 비었으면 남의 id(또는 없는 id).
export function assertAffected(rows: unknown[] | null): void {
  if (!rows || rows.length === 0) throw new Error('FORBIDDEN')
}

export async function assertOwns(
  table: 'user_challenges' | 'stack_challenges' | 'workouts',
  id: string,
  uid: string,
): Promise<void> {
  const col = table === 'workouts' ? 'owner_user_id' : 'user_id'
  const { data, error } = await db().from(table).select('id').eq('id', id).eq(col, uid).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('FORBIDDEN')
}

export async function assertEditor(): Promise<string> {
  const u = await requireUser()
  if (!URBAN_EDITORS.includes(u.username)) throw new Error('FORBIDDEN')
  return u.id
}
