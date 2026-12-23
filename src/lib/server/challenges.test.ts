import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-db'

let current: ReturnType<typeof fakeDb>
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))
vi.mock('./session', () => ({ requireUserId: async () => 'me' }))

import * as ch from './challenges'
import * as stack from './stack'

beforeEach(() => vi.clearAllMocks())

describe('userId 인자가 남이면 FORBIDDEN', () => {
  it.each([
    ['getActiveChallenges', () => ch.getActiveChallenges('other')],
    ['getChallengesData', () => ch.getChallengesData('other')],
    ['startChallenge', () => ch.startChallenge({ userId: 'other' } as never)],
    ['getStackChallenges', () => stack.getStackChallenges('other')],
    ['startStackChallenge', () => stack.startStackChallenge({ userId: 'other' } as never)],
  ])('%s', async (_n, fn) => {
    current = fakeDb([])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls.filter((c) => c[0] === 'insert' || c[0] === 'update')).toHaveLength(0)
  })
})

describe('남의 챌린지 id는 FORBIDDEN, 쓰기 호출 없음', () => {
  it.each([
    ['setDayProgress', () => ch.setDayProgress('c1', 1, [0]), 'upsert'],
    ['clearDayProgress', () => ch.clearDayProgress('c1', 1), 'delete'],
    ['addAttempt', () => ch.addAttempt({ userChallengeId: 'c1', dayNo: 1, result: 'success', doneDate: 'x' }), 'insert'],
    ['resetChallenge', () => ch.resetChallenge('c1'), 'delete'],
    ['completeChallenge', () => ch.completeChallenge('c1', 3), 'update'],
    ['deleteChallenge', () => ch.deleteChallenge('c1'), 'delete'],
    ['addStackEntry', () => stack.addStackEntry('s1', 1, 'x'), 'insert'],
    ['archiveStackChallenge', () => stack.archiveStackChallenge('s1'), 'update'],
  ])('%s', async (_n, fn, write) => {
    current = fakeDb([{ data: null }])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
    expect(current.calls.map((c) => c[0])).not.toContain(write)
  })
})

describe('attempt id만 받는 쓰기는 부모 챌린지 소유를 확인', () => {
  it('deleteAttempt: attempt 없음 → FORBIDDEN', async () => {
    current = fakeDb([{ data: null }])
    await expect(ch.deleteAttempt('a1')).rejects.toThrow('FORBIDDEN')
  })
  it('updateAttemptDate: 부모가 남의 것 → FORBIDDEN, update 없음', async () => {
    current = fakeDb([{ data: { user_challenge_id: 'c1' } }, { data: null }])
    await expect(ch.updateAttemptDate('a1', '2026-01-01')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
    expect(current.calls.map((c) => c[0])).not.toContain('update')
  })
  it('deleteAttempt: 본인 것이면 삭제', async () => {
    current = fakeDb([{ data: { user_challenge_id: 'c1' } }, { data: { id: 'c1' } }, {}])
    await expect(ch.deleteAttempt('a1')).resolves.toBeUndefined()
    expect(current.calls.map((c) => c[0])).toContain('delete')
  })
})

describe('insert는 클라이언트 값 대신 세션 uid', () => {
  it('startChallenge', async () => {
    current = fakeDb([{ data: null }, { data: { id: 'c1' } }])
    await ch.startChallenge({ userId: 'me', templateKey: 't', programId: 'p', difficulty: {}, trainingWeekdays: [1] })
    const ins = current.calls.find((c) => c[0] === 'insert')![1] as Record<string, unknown>
    expect(ins.user_id).toBe('me')
  })
  it('startStackChallenge', async () => {
    current = fakeDb([{ data: { id: 's1' } }])
    await stack.startStackChallenge({ userId: 'me', title: 't', goalCount: null, startedAt: 'x' })
    const ins = current.calls.find((c) => c[0] === 'insert')![1] as Record<string, unknown>
    expect(ins.user_id).toBe('me')
  })
  it('addStackEntry: 소유 확인 후 감소는 현재 합까지만', async () => {
    current = fakeDb([{ data: { id: 's1' } }, { data: [{ delta: 3 }, { delta: -1 }] }, {}])
    await stack.addStackEntry('s1', -5, 'x')
    const ins = current.calls.find((c) => c[0] === 'insert')![1] as Record<string, unknown>
    expect(ins.delta).toBe(-2)
  })
})
