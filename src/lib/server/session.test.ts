import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-db'

const jar = { get: vi.fn(), set: vi.fn(), delete: vi.fn() }
vi.mock('next/headers', () => ({ cookies: async () => jar }))
let current: ReturnType<typeof fakeDb>
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))

import { requireUserId, createSession, destroySession } from './session'
import { assertEditor } from './own'
import { URBAN_EDITORS } from '@/lib/urban-editors'

const H = 3600_000
const session = (remainingMs: number) => ({
  data: { user_id: 'u1', expires_at: new Date(Date.now() + remainingMs).toISOString() },
})
const user = (username = 'chacha', active = true) => ({ data: { id: 'u1', username, active } })
const hasUpdate = () => current.calls.some(c => c[0] === 'update')

beforeEach(() => {
  vi.clearAllMocks()
  jar.get.mockReturnValue({ value: 'tok' })
})

describe('requireUserId', () => {
  it('쿠키 없음 → UNAUTHENTICATED', async () => {
    jar.get.mockReturnValue(undefined)
    current = fakeDb([])
    await expect(requireUserId()).rejects.toThrow('UNAUTHENTICATED')
  })
  it('만료된 행 → UNAUTHENTICATED', async () => {
    current = fakeDb([session(-H), user()])
    await expect(requireUserId()).rejects.toThrow('UNAUTHENTICATED')
  })
  it('active=false → UNAUTHENTICATED', async () => {
    current = fakeDb([session(5 * H), user('chacha', false)])
    await expect(requireUserId()).rejects.toThrow('UNAUTHENTICATED')
  })
  it('정상 → uid', async () => {
    current = fakeDb([session(8 * H), user()])
    await expect(requireUserId()).resolves.toBe('u1')
  })
  it('12시간 세션 5시간 남음 → 만료 연장', async () => {
    current = fakeDb([session(5 * H), user(), {}])
    await requireUserId()
    expect(hasUpdate()).toBe(true)
  })
  it('12시간 세션 8시간 남음 → 연장 안 함', async () => {
    current = fakeDb([session(8 * H), user()])
    await requireUserId()
    expect(hasUpdate()).toBe(false)
  })
})

describe('createSession', () => {
  it('자동 로그인 → maxAge 1년, httpOnly', async () => {
    current = fakeDb([{}])
    await createSession('u1', true)
    const opts = jar.set.mock.calls[0][2]
    expect(opts.maxAge).toBe(365 * 24 * 3600)
    expect(opts.httpOnly).toBe(true)
  })
  it('자동 로그인 아님 → maxAge 없음', async () => {
    current = fakeDb([{}])
    await createSession('u1', false)
    expect(jar.set.mock.calls[0][2].maxAge).toBeUndefined()
  })
})

describe('assertEditor', () => {
  it('편집자 통과', async () => {
    current = fakeDb([session(8 * H), user(URBAN_EDITORS[0])])
    await expect(assertEditor()).resolves.toBe('u1')
  })
  it('esther → FORBIDDEN', async () => {
    current = fakeDb([session(8 * H), user('esther')])
    await expect(assertEditor()).rejects.toThrow('FORBIDDEN')
  })
})

describe('DB 오류', () => {
  const boom = { error: { message: 'boom' } }
  it('세션 조회 오류 → UNAUTHENTICATED 아님', async () => {
    current = fakeDb([boom])
    await expect(requireUserId()).rejects.toThrow('boom')
  })
  it('users 조회 오류 → UNAUTHENTICATED 아님', async () => {
    current = fakeDb([session(8 * H), boom])
    await expect(requireUserId()).rejects.toThrow('boom')
  })
  it('destroySession delete 오류 → throw', async () => {
    current = fakeDb([boom])
    await expect(destroySession()).rejects.toThrow('boom')
  })
})
