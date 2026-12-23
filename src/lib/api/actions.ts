'use server'

import * as auth from '@/lib/server/auth'
import * as pr from '@/lib/server/pr'
import * as oneRm from '@/lib/server/user-1rm'
import * as wod from '@/lib/server/wod'
import * as cardio from '@/lib/server/cardio-logs'
import * as daily from '@/lib/server/daily-logs'
import * as ch from '@/lib/server/challenges'
import * as stack from '@/lib/server/stack'
import * as wk from '@/lib/server/workouts'
import * as wl from '@/lib/server/workout-logs'
import * as urban from '@/lib/server/urban'
import * as tpl from '@/lib/server/workout-templates'
import * as shares from '@/lib/server/workout-shares'
import * as users from '@/lib/server/users'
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

// 운동
export async function createPersonalWorkout(...a: Parameters<typeof wk.createPersonalWorkout>) { return wk.createPersonalWorkout(...a) }
export async function updatePersonalWorkout(...a: Parameters<typeof wk.updatePersonalWorkout>) { return wk.updatePersonalWorkout(...a) }
export async function archiveWorkout(id: string) { return wk.archiveWorkout(id) }
export async function updateWorkoutLogs(...a: Parameters<typeof wl.updateWorkoutLogs>) { return wl.updateWorkoutLogs(...a) }
export async function addCustomExercise(...a: Parameters<typeof wl.addCustomExercise>) { return wl.addCustomExercise(...a) }
export async function updateCustomExercise(...a: Parameters<typeof wl.updateCustomExercise>) { return wl.updateCustomExercise(...a) }
export async function deleteWorkoutLog(id: string) { return wl.deleteWorkoutLog(id) }
export async function deleteWorkoutLogs(ids: string[]) { return wl.deleteWorkoutLogs(ids) }
export async function addWorkoutsToDate(...a: Parameters<typeof wl.addWorkoutsToDate>) { return wl.addWorkoutsToDate(...a) }
export async function addWorkoutToDate(...a: Parameters<typeof wl.addWorkoutToDate>) { return wl.addWorkoutToDate(...a) }
export async function createUrbanTraining(...a: Parameters<typeof urban.createUrbanTraining>) { return urban.createUrbanTraining(...a) }
export async function updateUrbanTraining(...a: Parameters<typeof urban.updateUrbanTraining>) { return urban.updateUrbanTraining(...a) }
export async function archiveUrbanTraining(id: string) { return urban.archiveUrbanTraining(id) }
export async function createTemplate(...a: Parameters<typeof tpl.createTemplate>) { return tpl.createTemplate(...a) }
export async function deleteTemplate(id: string) { return tpl.deleteTemplate(id) }
export async function copyWeekTemplates(fromWeekId: string, toWeekId: string) { return tpl.copyWeekTemplates(fromWeekId, toWeekId) }

// 공유·사용자
export async function shareWorkout(...a: Parameters<typeof shares.shareWorkout>) { return shares.shareWorkout(...a) }
export async function acceptShare(id: string) { return shares.acceptShare(id) }
export async function rejectShare(id: string) { return shares.rejectShare(id) }
export async function cancelShare(id: string) { return shares.cancelShare(id) }
export async function updateAvatarUrl(userId: string, url: string | null) { return users.updateAvatarUrl(userId, url) }
export async function uploadAvatarAction(form: FormData): Promise<string> { return users.uploadAvatar(form) }
