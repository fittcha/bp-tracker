import { describe, it, expect, vi } from 'vitest'
import { fakeDb } from './fake-db'

let current: ReturnType<typeof fakeDb>
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))
vi.mock('next/headers', () => ({ cookies: async () => ({}) }))

import { assertSelf, assertAffected, assertOwns } from './own'

describe('own', () => {
  it('assertSelf 다르면 FORBIDDEN', () => {
    expect(() => assertSelf('a', 'b')).toThrow('FORBIDDEN')
    expect(() => assertSelf('a', 'a')).not.toThrow()
  })
  it('assertAffected 빈 배열·null → FORBIDDEN', () => {
    expect(() => assertAffected([])).toThrow('FORBIDDEN')
    expect(() => assertAffected(null)).toThrow('FORBIDDEN')
    expect(() => assertAffected([{ id: 'x' }])).not.toThrow()
  })
  it('assertOwns workouts는 owner_user_id로 확인, 없으면 FORBIDDEN', async () => {
    current = fakeDb([{ data: null }])
    await expect(assertOwns('workouts', 'w1', 'u1')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'owner_user_id', 'u1'])
  })
  it('assertOwns user_challenges는 user_id, 있으면 통과', async () => {
    current = fakeDb([{ data: { id: 'c1' } }])
    await expect(assertOwns('user_challenges', 'c1', 'u1')).resolves.toBeUndefined()
    expect(current.calls).toContainEqual(['eq', 'user_id', 'u1'])
  })
})
