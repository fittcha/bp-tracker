import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-db'

let current: ReturnType<typeof fakeDb>
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))
vi.mock('./session', () => ({ requireUserId: async () => 'me' }))

import * as pr from './pr'
import * as oneRm from './user-1rm'
import * as wod from './wod'
import * as cardio from './cardio-logs'
import * as daily from './daily-logs'

beforeEach(() => vi.clearAllMocks())

describe('userId 인자가 남이면 FORBIDDEN', () => {
  it.each([
    ['pr.getAll1RM', () => pr.getAll1RM('other')],
    ['pr.upsertNRM', () => pr.upsertNRM('other', 'x', 1, 1, 'kg')],
    ['pr.getAllPaceRecords', () => pr.getAllPaceRecords('other')],
    ['1rm.getUser1RMs', () => oneRm.getUser1RMs('other')],
    ['wod.getAllWodRecords', () => wod.getAllWodRecords('other')],
    ['wod.createWodRecord', () => wod.createWodRecord('other', {} as never)],
    ['cardio.getCardioLogs', () => cardio.getCardioLogs('2026-01-01', 'other')],
    ['daily.getDailyLog', () => daily.getDailyLog('2026-01-01', 'other')],
    ['daily.getWeightSeries', () => daily.getWeightSeries('other')],
  ])('%s', async (_n, fn) => {
    current = fakeDb([])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toHaveLength(0)
  })
})

describe('id만 받는 쓰기: user_id 조건 + 0행이면 FORBIDDEN', () => {
  it('pr.delete1RM', async () => {
    current = fakeDb([{ data: [] }])
    await expect(pr.delete1RM('r1')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
  it('user-1rm.deleteUser1RM 본인 행이면 통과', async () => {
    current = fakeDb([{ data: [{ id: 'r1' }] }])
    await expect(oneRm.deleteUser1RM('r1')).resolves.toBeUndefined()
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
  it('wod.deleteWodRecord', async () => {
    current = fakeDb([{ data: [] }])
    await expect(wod.deleteWodRecord('w1')).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
  it('cardio.setCardioCompleted', async () => {
    current = fakeDb([{ data: [] }])
    await expect(cardio.setCardioCompleted('c1', true)).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
  it('daily.upsertDailyLog 갱신은 id+user_id 조건, 0행 FORBIDDEN', async () => {
    current = fakeDb([{ data: [] }])
    await expect(daily.upsertDailyLog({ id: 'd1', date: 'x' } as never)).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
})

describe('insert는 클라이언트의 user_id를 uid로 덮어씀', () => {
  it('daily.upsertDailyLog 신규', async () => {
    current = fakeDb([{}])
    await daily.upsertDailyLog({ date: 'x', user_id: 'victim' } as never)
    expect(current.calls).toContainEqual(['insert', { date: 'x', user_id: 'me' }])
  })
  it('user-1rm.upsertUser1RM', async () => {
    current = fakeDb([{}])
    await oneRm.upsertUser1RM({ user_id: 'victim', exercise_name: 'a', weight: 1, weight_unit: 'kg' })
    const up = current.calls.find(c => c[0] === 'upsert')!
    expect(up[1]).toMatchObject({ user_id: 'me' })
  })
  it('wod.createWodRecord 레코드 안의 user_id도 무시', async () => {
    current = fakeDb([{ data: { id: 'w' } }])
    await wod.createWodRecord('me', { user_id: 'victim', wod_name: 'Fran' } as never)
    const ins = current.calls.find(c => c[0] === 'insert')!
    expect(ins[1]).toMatchObject({ user_id: 'me', wod_name: 'Fran' })
  })
})

describe('getWeightSeries', () => {
  it('몸무게 있는 날만 날짜순으로', async () => {
    current = fakeDb([{ data: [{ date: 'a', weight_kg: 70 }, { date: 'b', weight_kg: null }] }])
    expect(await daily.getWeightSeries('me')).toEqual([{ date: 'a', weight_kg: 70 }])
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
})
