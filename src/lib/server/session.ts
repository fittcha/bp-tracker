import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from './db'

const COOKIE = 'rx_session'
const HOUR = 3600_000
const SHORT = 12 * HOUR
const LONG = 365 * 24 * HOUR

export async function createSession(userId: string, autoLogin: boolean): Promise<void> {
  const token = randomBytes(32).toString('base64url')
  const ttl = autoLogin ? LONG : SHORT
  const { error } = await db()
    .from('user_sessions')
    .insert({ token, user_id: userId, expires_at: new Date(Date.now() + ttl).toISOString() })
  if (error) throw new Error(error.message)
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(autoLogin ? { maxAge: LONG / 1000 } : {}),
  })
}

export async function destroySession(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token) {
    const { error } = await db().from('user_sessions').delete().eq('token', token)
    if (error) throw new Error(error.message)
  }
  jar.delete(COOKIE)
}

export async function requireUser(): Promise<{ id: string; username: string }> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) throw new Error('UNAUTHENTICATED')
  const { data: s, error: se } = await db()
    .from('user_sessions')
    .select('user_id, expires_at')
    .eq('token', token)
    .maybeSingle()
  if (se) throw new Error(se.message)
  const remaining = s ? new Date(s.expires_at).getTime() - Date.now() : 0
  if (!s || remaining <= 0) throw new Error('UNAUTHENTICATED')
  const { data: u, error: ue } = await db()
    .from('users')
    .select('id, username, active')
    .eq('id', s.user_id)
    .maybeSingle()
  if (ue) throw new Error(ue.message)
  if (!u || !u.active) throw new Error('UNAUTHENTICATED')

  // 미끄러지는 만료: 기간의 절반 아래로 남으면 기간만큼 다시 늘린다.
  // 기간은 저장하지 않고 추정(남은 시간이 12시간 넘으면 자동 로그인 1년).
  // ponytail: 1년 세션이 12시간 아래로 남으면 12시간짜리로 오인 — 쓰는 사용자는 그 전에 이미 연장됨.
  const ttl = remaining > SHORT ? LONG : SHORT
  if (remaining < ttl / 2) {
    await db()
      .from('user_sessions')
      .update({ expires_at: new Date(Date.now() + ttl).toISOString() })
      .eq('token', token)
  }
  return { id: u.id, username: u.username }
}

export async function requireUserId(): Promise<string> {
  return (await requireUser()).id
}
