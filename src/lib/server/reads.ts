import { lookupUser, getMe } from './auth'
import { getAll1RM, getAllNRM, getAllPaceRecords } from './pr'
import { getUser1RMs } from './user-1rm'
import { getAllWodRecords, getWodRecords } from './wod'
import { getCardioLogs } from './cardio-logs'
import { getDailyLog, getWeightSeries } from './daily-logs'
import { getChallengeTemplates, getProgramsForTemplate, getActiveChallenges, getChallengesData } from './challenges'
import { getStackChallenges } from './stack'

// 읽기 함수 목록. 이후 Task가 항목을 더한다. 인자는 클라이언트 입력이므로 각 함수가 검증한다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const READS: Record<string, (...args: any[]) => Promise<unknown>> = {
  lookupUser,
  getMe,
  getAll1RM,
  getAllNRM,
  getAllPaceRecords,
  getUser1RMs,
  getAllWodRecords,
  getWodRecords,
  getCardioLogs,
  getDailyLog,
  getWeightSeries,
  getChallengeTemplates,
  getProgramsForTemplate,
  getActiveChallenges,
  getChallengesData,
  getStackChallenges,
}
