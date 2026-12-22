'use server'

import * as auth from '@/lib/server/auth'
import * as pr from '@/lib/server/pr'
import * as oneRm from '@/lib/server/user-1rm'
import * as wod from '@/lib/server/wod'
import * as cardio from '@/lib/server/cardio-logs'
import * as daily from '@/lib/server/daily-logs'
import type { User1RM } from './user-1rm'
import type { DailyLog } from './daily-logs'
import type { WodRecord } from './wod'

// 쓰기 액션. 이후 Task가 함수를 더한다.
export async function loginAction(username: string, pin: string, autoLogin: boolean) {
  return auth.login(username, pin, autoLogin)
}
export async function setupPinAction(username: string, pin: string, autoLogin: boolean) {
  return auth.setupPin(username, pin, autoLogin)
}
export async function logoutAction() {
  return auth.logout()
}

// 개인 기록
export async function upsert1RM(...a: Parameters<typeof pr.upsert1RM>) { return pr.upsert1RM(...a) }
export async function delete1RM(id: string) { return pr.delete1RM(id) }
export async function upsertNRM(...a: Parameters<typeof pr.upsertNRM>) { return pr.upsertNRM(...a) }
export async function deleteNRM(id: string) { return pr.deleteNRM(id) }
export async function upsertPaceRecord(...a: Parameters<typeof pr.upsertPaceRecord>) { return pr.upsertPaceRecord(...a) }
export async function deletePaceRecord(id: string) { return pr.deletePaceRecord(id) }
export async function upsertUser1RM(record: User1RM) { return oneRm.upsertUser1RM(record) }
export async function deleteUser1RM(id: string) { return oneRm.deleteUser1RM(id) }
export async function createWodRecord(userId: string, record: Omit<WodRecord, 'id' | 'user_id' | 'created_at'>) { return wod.createWodRecord(userId, record) }
export async function deleteWodRecord(id: string) { return wod.deleteWodRecord(id) }
export async function setCardioCompleted(id: string, completed: boolean) { return cardio.setCardioCompleted(id, completed) }
export async function upsertDailyLog(log: DailyLog) { return daily.upsertDailyLog(log) }
