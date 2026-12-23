import type { AuthUser } from '@/lib/auth'
import { db } from './db'
import { createSession, destroySession, requireUser } from './session'

// 비활성 사용자는 없는 것으로 본다.
async function findUser(username: string) {
  const { data, error } = await db()
    .from('users')
    .select('id, username, has_pin')
    .eq('username', username)
    .eq('active', true)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as { id: string; username: string; has_pin: boolean } | null
}

async function pinFlow(rpc: 'verify_pin' | 'set_pin', username: string, pin: string, autoLogin: boolean): Promise<AuthUser | null> {
  const u = await findUser(username)
  if (!u) return null
  const { data, error } = await db().rpc(rpc, { p_user_id: u.id, p_pin: pin })
  if (error) throw new Error(error.message)
  if (data !== true) return null
  await createSession(u.id, autoLogin)
  return { id: u.id, username: u.username }
}

export const login = (username: string, pin: string, autoLogin: boolean) =>
  pinFlow('verify_pin', username, pin, autoLogin)

export const setupPin = (username: string, pin: string, autoLogin: boolean) =>
  pinFlow('set_pin', username, pin, autoLogin)

export async function lookupUser(username: string): Promise<{ exists: boolean; hasPin: boolean }> {
  const u = await findUser(username)
  return { exists: !!u, hasPin: !!u?.has_pin }
}

export async function getMe(): Promise<AuthUser | null> {
  try {
    return await requireUser()
  } catch (e) {
    if (e instanceof Error && e.message === 'UNAUTHENTICATED') return null
    throw e
  }
}

export const logout = destroySession
