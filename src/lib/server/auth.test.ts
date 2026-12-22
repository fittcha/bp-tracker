import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-db'

let current: ReturnType<typeof fakeDb>
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))
const createSession = vi.fn()
const destroySession = vi.fn()
const requireUser = vi.fn()
vi.mock('./session', () => ({
  createSession: (...a: unknown[]) => createSession(...a),
  destroySession: () => destroySession(),
  requireUser: () => requireUser(),
}))

import { login, setupPin, lookupUser, getMe } from './auth'

const u = { data: { id: 'u1', username: 'chacha', has_pin: true } }
beforeEach(() => vi.clearAllMocks())

describe('login', () => {
  it('없는 사용자 → null', async () => {
    current = fakeDb([{}])
    expect(await login('x', '1234', false)).toBeNull()
    expect(createSession).not.toHaveBeenCalled()
  })
  it('verify_pin false → null, 세션 안 만듦', async () => {
    current = fakeDb([u, { data: false }])
    expect(await login('chacha', '0000', false)).toBeNull()
    expect(createSession).not.toHaveBeenCalled()
  })
  it('verify_pin true → 세션 + {id, username}', async () => {
    current = fakeDb([u, { data: true }])
    expect(await login('chacha', '1234', true)).toEqual({ id: 'u1', username: 'chacha' })
    expect(createSession).toHaveBeenCalledWith('u1', true)
  })
  it('비활성 제외 조건으로 조회', async () => {
    current = fakeDb([{}])
    await login('x', '1', false)
    expect(current.calls).toContainEqual(['eq', 'active', true])
  })
})

describe('setupPin', () => {
  it('set_pin false → null', async () => {
    current = fakeDb([u, { data: false }])
    expect(await setupPin('chacha', '1234', false)).toBeNull()
    expect(createSession).not.toHaveBeenCalled()
  })
  it('set_pin true → 세션', async () => {
    current = fakeDb([u, { data: true }])
    expect(await setupPin('chacha', '1234', false)).toEqual({ id: 'u1', username: 'chacha' })
    expect(createSession).toHaveBeenCalledWith('u1', false)
  })
})

describe('lookupUser / getMe', () => {
  it('없음', async () => {
    current = fakeDb([{}])
    expect(await lookupUser('x')).toEqual({ exists: false, hasPin: false })
  })
  it('있음', async () => {
    current = fakeDb([u])
    expect(await lookupUser('chacha')).toEqual({ exists: true, hasPin: true })
  })
  it('getMe: 미인증 → null, 오류는 전파', async () => {
    requireUser.mockRejectedValueOnce(new Error('UNAUTHENTICATED'))
    expect(await getMe()).toBeNull()
    requireUser.mockRejectedValueOnce(new Error('boom'))
    await expect(getMe()).rejects.toThrow('boom')
  })
})
