import { describe, it, expect, vi } from 'vitest'
import { fakeDb } from './fake-db'

let current: ReturnType<typeof fakeDb>
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))
vi.mock('./session', () => ({
  requireUserId: async () => 'me',
  requireUser: async () => ({ id: 'me', username: 'esther' }),
}))

import * as sh from './workout-shares'
import * as us from './users'

const writes = () => current.calls.map((c) => c[0]).filter((m) => ['insert', 'update', 'delete', 'upsert'].includes(m as string))

describe('userId 인자가 남이면 FORBIDDEN, DB 호출 없음', () => {
  it.each([
    ['shareWorkout', () => sh.shareWorkout('other', 'w1', ['x'])],
    ['getPendingShares', () => sh.getPendingShares('other')],
    ['getSentPendingShares', () => sh.getSentPendingShares('other', 'w1')],
    ['searchUsersByUsername', () => us.searchUsersByUsername('q', 'other')],
    ['getUserProfile', () => us.getUserProfile('other')],
    ['updateAvatarUrl', () => us.updateAvatarUrl('other', null)],
  ])('%s', async (_n, fn) => {
    current = fakeDb([])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toHaveLength(0)
  })
})

describe('공유', () => {
  it('shareWorkout: 남의 운동이면 FORBIDDEN, insert 없음', async () => {
    current = fakeDb([{ data: null }])
    await expect(sh.shareWorkout('me', 'w1', ['x'])).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'owner_user_id', 'me'])
    expect(writes()).toHaveLength(0)
  })
  it('shareWorkout: from_user_id는 uid로 덮어씀', async () => {
    current = fakeDb([
      { data: { id: 'w1' } }, { data: { title: 't', category: null } },
      { data: { owner_user_id: 'me' } }, { data: [] }, { data: [] }, {},
    ])
    await sh.shareWorkout('me', 'w1', ['x'])
    const ins = current.calls.find((c) => c[0] === 'insert')!
    expect((ins[1] as { from_user_id: string }[])[0].from_user_id).toBe('me')
  })
  it('acceptShare: 제3자 → FORBIDDEN, delete 없음', async () => {
    current = fakeDb([{ data: null }])
    await expect(sh.acceptShare('s1')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'to_user_id', 'me'])
    expect(writes()).toHaveLength(0)
  })
  it('cancelShare: 보낸 사람만(from_user_id), 0행이면 FORBIDDEN', async () => {
    current = fakeDb([{ data: [] }])
    await expect(sh.cancelShare('s1')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'from_user_id', 'me'])
  })
  it('rejectShare: 받는 사람만(to_user_id)', async () => {
    current = fakeDb([{ data: [] }])
    await expect(sh.rejectShare('s1')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'to_user_id', 'me'])
  })
})

describe('아바타', () => {
  it('2MB 초과 → TOO_LARGE, 업로드 없음', async () => {
    current = fakeDb([])
    const f = new FormData()
    f.append('file', new Blob([new Uint8Array(2 * 1024 * 1024 + 1)]))
    await expect(us.uploadAvatar(f)).rejects.toThrow('TOO_LARGE')
  })
  it('파일 없음 → BAD_FILE', async () => {
    current = fakeDb([])
    await expect(us.uploadAvatar(new FormData())).rejects.toThrow('BAD_FILE')
  })
})
