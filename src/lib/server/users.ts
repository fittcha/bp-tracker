import type { User } from '@/lib/api/users'
import { isBlankQuery } from '@/lib/workout/share-payload'
import { db } from './db'
import { assertSelf } from './own'
import { requireUserId } from './session'

// pin_hash는 절대 고르지 않는다. '*' 금지.
const USER_COLS = 'id, username, created_by, created_at, active, avatar_url, has_pin'
const MAX_AVATAR = 2 * 1024 * 1024

export async function searchUsersByUsername(query: string, excludeId: string): Promise<User[]> {
  const uid = await requireUserId()
  assertSelf(excludeId, uid)
  if (isBlankQuery(query)) return []
  const { data, error } = await db()
    .from('users')
    .select(USER_COLS)
    .ilike('username', `%${query.trim()}%`)
    .eq('active', true)
    .neq('id', uid)
    .order('username', { ascending: true })
    .limit(20)
  if (error) throw new Error(error.message)
  return (data ?? []) as User[]
}

export async function getUserProfile(userId: string): Promise<{ username: string; avatarUrl: string | null }> {
  const uid = await requireUserId()
  assertSelf(userId, uid)
  const { data, error } = await db().from('users').select('username, avatar_url').eq('id', uid).single()
  if (error) throw new Error(error.message)
  return { username: data.username as string, avatarUrl: (data.avatar_url as string | null) ?? null }
}

export async function updateAvatarUrl(userId: string, url: string | null): Promise<void> {
  const uid = await requireUserId()
  assertSelf(userId, uid)
  const { error } = await db().from('users').update({ avatar_url: url }).eq('id', uid)
  if (error) throw new Error(error.message)
}

// 경로는 서버가 uid로 정한다. 타임스탬프 포함 → URL 변경으로 캐시버스트.
export async function uploadAvatar(form: FormData): Promise<string> {
  const uid = await requireUserId()
  const file = form.get('file')
  if (!(file instanceof Blob)) throw new Error('BAD_FILE')
  if (file.size > MAX_AVATAR) throw new Error('TOO_LARGE')
  const path = `${uid}/avatar-${Date.now()}.jpg`
  const { error } = await db().storage.from('avatars').upload(path, file, { contentType: 'image/jpeg', upsert: false })
  if (error) throw new Error(error.message)
  return db().storage.from('avatars').getPublicUrl(path).data.publicUrl
}
