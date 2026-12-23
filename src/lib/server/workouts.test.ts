import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-db'

let current: ReturnType<typeof fakeDb>
let username = 'esther'
vi.mock('@/lib/server/db', () => ({ db: () => current.client }))
vi.mock('./session', () => ({
  requireUserId: async () => 'me',
  requireUser: async () => ({ id: 'me', username }),
}))

import * as wk from './workouts'
import * as wl from './workout-logs'
import * as urban from './urban'
import * as tpl from './workout-templates'

beforeEach(() => { username = 'esther' })

const writes = () => current.calls.map((c) => c[0]).filter((m) => ['insert', 'update', 'delete', 'upsert'].includes(m as string))

describe('userId 인자가 남이면 FORBIDDEN, DB 호출 없음', () => {
  it.each([
    ['getPersonalWorkouts', () => wk.getPersonalWorkouts('other')],
    ['createPersonalWorkout', () => wk.createPersonalWorkout('other', 't', null, [])],
    ['getWorkoutLogs', () => wl.getWorkoutLogs('2026-01-01', 'other')],
    ['searchWorkoutLogs', () => wl.searchWorkoutLogs('q', 'other')],
    ['getWorkoutLogsWithWorkout', () => wl.getWorkoutLogsWithWorkout('2026-01-01', 'other')],
    ['addCustomExercise', () => wl.addCustomExercise('2026-01-01', 'x', 'other')],
    ['addWorkoutsToDate', () => wl.addWorkoutsToDate('other', '2026-01-01', ['w1'])],
    ['getCompletedDatesInRange', () => wl.getCompletedDatesInRange('other', 'a', 'b')],
    ['getWorkoutDatesInRange', () => wl.getWorkoutDatesInRange('other', 'a', 'b')],
    ['getUrbanLogs', () => urban.getUrbanLogs('other')],
  ])('%s', async (_n, fn) => {
    current = fakeDb([])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toHaveLength(0)
  })
})

describe('남의 개인 운동', () => {
  it('updatePersonalWorkout → FORBIDDEN, delete·update 호출 없음', async () => {
    current = fakeDb([{ data: null }])
    await expect(wk.updatePersonalWorkout('w1', 't', null, [])).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'owner_user_id', 'me'])
    expect(writes()).toHaveLength(0)
  })
  it('archiveWorkout → FORBIDDEN', async () => {
    current = fakeDb([{ data: null }])
    await expect(wk.archiveWorkout('w1')).rejects.toThrow('FORBIDDEN')
    expect(writes()).toHaveLength(0)
  })
  it('getWorkoutExercises: 남의 개인 운동 → FORBIDDEN', async () => {
    current = fakeDb([{ data: { owner_user_id: 'other' } }])
    await expect(wk.getWorkoutExercises('w1')).rejects.toThrow('FORBIDDEN')
  })
  it('addWorkoutsToDate: 남의 개인 운동 포함 → FORBIDDEN, insert 없음', async () => {
    current = fakeDb([{ data: [{ id: 'w1', owner_user_id: 'other' }] }])
    await expect(wl.addWorkoutsToDate('me', '2026-01-01', ['w1'])).rejects.toThrow('FORBIDDEN')
    expect(writes()).toHaveLength(0)
  })
})

describe('id만 받는 로그 쓰기는 user_id 조건, 0행이면 FORBIDDEN', () => {
  it.each([
    ['deleteWorkoutLog', () => wl.deleteWorkoutLog('l1')],
    ['updateCustomExercise', () => wl.updateCustomExercise('l1', { exercise_name: 'x', section: null, custom_sets: null, custom_reps: null })],
    ['upsertWorkoutLog(update)', () => wl.upsertWorkoutLog({ id: 'l1', completed: true } as never)],
  ])('%s', async (_n, fn) => {
    current = fakeDb([{ data: [] }])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toContainEqual(['eq', 'user_id', 'me'])
  })
})

describe('upsertWorkoutLog(update)', () => {
  it('보낸 칸만 고친다', async () => {
    current = fakeDb([{ data: [{ id: 'l1' }] }])
    await wl.upsertWorkoutLog({ id: 'l1', completed: true, user_id: 'other' })
    const upd = current.calls.find((c) => c[0] === 'update')![1]
    expect(JSON.parse(JSON.stringify(upd))).toEqual({ completed: true })
  })
})

describe('insert는 클라이언트 값 대신 세션 uid', () => {
  it('upsertWorkoutLog', async () => {
    current = fakeDb([{ data: { id: 'n' } }])
    await wl.upsertWorkoutLog({ user_id: 'other', date: 'x' } as never)
    const ins = current.calls.find((c) => c[0] === 'insert')![1] as Record<string, unknown>
    expect(ins.user_id).toBe('me')
  })
  it('createPersonalWorkout', async () => {
    current = fakeDb([{ data: { id: 'w9' } }])
    await wk.createPersonalWorkout('me', 't', null, [])
    const ins = current.calls.find((c) => c[0] === 'insert')![1] as Record<string, unknown>
    expect(ins.owner_user_id).toBe('me')
    expect(ins.created_by).toBe('me')
  })
})

describe('편집자만 쓰기', () => {
  it.each([
    ['createUrbanTraining', () => urban.createUrbanTraining('t', [])],
    ['updateUrbanTraining', () => urban.updateUrbanTraining('w1', 't', [])],
    ['archiveUrbanTraining', () => urban.archiveUrbanTraining('w1')],
    ['createTemplate', () => tpl.createTemplate({} as never)],
    ['deleteTemplate', () => tpl.deleteTemplate('t1')],
    ['copyWeekTemplates', () => tpl.copyWeekTemplates('a', 'b')],
  ])('편집자 아니면 %s → FORBIDDEN, DB 호출 없음', async (_n, fn) => {
    current = fakeDb([])
    await expect(fn()).rejects.toThrow('FORBIDDEN')
    expect(current.calls).toHaveLength(0)
  })
  it('편집자의 archiveUrbanTraining은 공용 urban 행만 대상', async () => {
    username = 'chacha'
    current = fakeDb([{ data: [{ id: 'w1' }] }])
    await urban.archiveUrbanTraining('w1')
    expect(current.calls).toContainEqual(['is', 'owner_user_id', null])
    expect(current.calls).toContainEqual(['eq', 'category', 'urban'])
  })
})
