import { describe, it, expect, vi } from 'vitest'

const reads = vi.hoisted(() => ({
  READS: {
    ok: async (a: number) => ({ a }),
    unauth: async () => { throw new Error('UNAUTHENTICATED') },
    forbid: async () => { throw new Error('FORBIDDEN') },
    boom: async () => { throw new Error('boom') },
  } as Record<string, (...a: never[]) => Promise<unknown>>,
}))
vi.mock('@/lib/server/reads', () => reads)

import { GET } from './[fn]/route'

const call = (fn: string, args?: string) =>
  GET(new Request('http://x/api/data/' + fn + (args === undefined ? '' : '?args=' + encodeURIComponent(args))),
    { params: Promise.resolve({ fn }) })

describe('GET /api/data/[fn]', () => {
  it('없는 fn → 404', async () => expect((await call('nope', '[]')).status).toBe(404))
  it('prototype 키 → 404', async () => expect((await call('toString', '[]')).status).toBe(404))
  it('args가 배열 아님 → 400', async () => expect((await call('ok', '{}')).status).toBe(400))
  it('args 깨진 JSON → 400', async () => expect((await call('ok', '{')).status).toBe(400))
  it('UNAUTHENTICATED → 401', async () => expect((await call('unauth', '[]')).status).toBe(401))
  it('FORBIDDEN → 403', async () => expect((await call('forbid', '[]')).status).toBe(403))
  it('그 밖 → 500', async () => expect((await call('boom', '[]')).status).toBe(500))
  it('정상 → 200 JSON, no-store', async () => {
    const r = await call('ok', '[7]')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ a: 7 })
    expect(r.headers.get('cache-control')).toBe('no-store')
  })
  it('args 생략 → []', async () => expect((await call('ok')).status).toBe(200))
})
