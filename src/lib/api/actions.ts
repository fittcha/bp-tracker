'use server'

import * as auth from '@/lib/server/auth'
import * as pr from '@/lib/server/pr'
import * as oneRm from '@/lib/server/user-1rm'
import * as wod from '@/lib/server/wod'
import * as cardio from '@/lib/server/cardio-logs'
import * as daily from '@/lib/server/daily-logs'
import * as ch from '@/lib/server/challenges'
import * as stack from '@/lib/server/stack'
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

// 챌린지
export async function startChallenge(...a: Parameters<typeof ch.startChallenge>) { return ch.startChallenge(...a) }
export async function addAttempt(...a: Parameters<typeof ch.addAttempt>) { return ch.addAttempt(...a) }
export async function setDayProgress(userChallengeId: string, dayNo: number, doneSets: number[]) { return ch.setDayProgress(userChallengeId, dayNo, doneSets) }
export async function clearDayProgress(userChallengeId: string, dayNo: number) { return ch.clearDayProgress(userChallengeId, dayNo) }
export async function updateAttemptDate(attemptId: string, doneDate: string) { return ch.updateAttemptDate(attemptId, doneDate) }
export async function deleteAttempt(attemptId: string) { return ch.deleteAttempt(attemptId) }
export async function resetChallenge(id: string) { return ch.resetChallenge(id) }
export async function updateChallenge(...a: Parameters<typeof ch.updateChallenge>) { return ch.updateChallenge(...a) }
export async function completeChallenge(id: string, finalStreak: number) { return ch.completeChallenge(id, finalStreak) }
export async function deleteChallenge(id: string) { return ch.deleteChallenge(id) }
export async function startStackChallenge(...a: Parameters<typeof stack.startStackChallenge>) { return stack.startStackChallenge(...a) }
export async function addStackEntry(...a: Parameters<typeof stack.addStackEntry>) { return stack.addStackEntry(...a) }
export async function archiveStackChallenge(id: string) { return stack.archiveStackChallenge(id) }
export async function updateStackChallenge(...a: Parameters<typeof stack.updateStackChallenge>) { return stack.updateStackChallenge(...a) }
