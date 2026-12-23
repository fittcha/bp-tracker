import { getJSON } from './http'
import { uploadAvatarAction } from './actions'

export interface User {
  id: string
  username: string
  avatar_url?: string | null
}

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
