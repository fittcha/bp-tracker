import { describe, it, expect, vi, beforeEach } from 'vitest'

const logout = vi.fn()
vi.mock('@/lib/auth', () => ({ logout: () => logout() }))
import { getJSON } from './http'

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('location', { href: '/' })
})

describe('getJSON', () => {
  it('401 → 로컬 logout, /login 이동, throw', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 401 })))
    await expect(getJSON('getMe', [])).rejects.toThrow('401')
    expect(logout).toHaveBeenCalled()
    expect(location.href).toBe('/login')
  })
  it('500 → throw 상태코드, 이동 없음', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    await expect(getJSON('x', [])).rejects.toThrow('500')
    expect(location.href).toBe('/')
  })
  it('200 → JSON, args 인코딩', async () => {
    const f = vi.fn(async () => Response.json({ a: 1 }))
    vi.stubGlobal('fetch', f)
    expect(await getJSON('fn', ['a b'])).toEqual({ a: 1 })
    expect(f).toHaveBeenCalledWith('/api/data/fn?args=' + encodeURIComponent('["a b"]'), expect.anything())
  })
})
