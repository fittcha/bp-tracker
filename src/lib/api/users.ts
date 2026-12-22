import { getJSON } from './http'
import { uploadAvatarAction } from './actions'

export interface User {
  id: string
  username: string
  has_pin: boolean
  created_by: string | null
  created_at: string
  active?: boolean
  avatar_url?: string | null
}

// pin_hash는 anon이 못 읽는다(migration-pin-lockdown.sql). '*' 금지.
export const USER_COLS = 'id, username, created_by, created_at, active, avatar_url, has_pin'

export const searchUsersByUsername = (query: string, excludeId: string): Promise<User[]> =>
  getJSON('searchUsersByUsername', [query, excludeId])

export const getUserProfile = (userId: string): Promise<{ username: string; avatarUrl: string | null }> =>
  getJSON('getUserProfile', [userId])

// 서버가 경로(uid/avatar-타임스탬프.jpg)를 정한다. userId는 호출부 호환용.
export function uploadAvatar(file: Blob, _userId: string): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  return uploadAvatarAction(form)
}

export { updateAvatarUrl } from './actions'
