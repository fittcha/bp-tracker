import { getJSON } from './http'

export interface ChallengeTemplate {
  key: string
  name: string
  exercise: string
  difficulty_mode: 'equipment' | 'range'
  sort_order: number
}

export interface ChallengeProgram {
  id: string
  template_key: string
  difficulty_key: string | null
  label: string | null
  sort_order: number
}

export interface ChallengeProgramDay {
  id: string
  program_id: string
  day_no: number        // 프로그램 내 1-based 전체 순번
  week_no: number        // 1-based 주차
  day_in_week: number    // 주차 내 1-based 일
  sets_text: string      // 세트/라운드 구성, '·' 구분 (예: "5·4·3·2·1", "17·19·15·15·20+")
  rest_seconds: number | null  // 세트간 휴식(초). 없으면 null
}

export interface UserChallenge {
  id: string
  user_id: string
  template_key: string
  program_id: string
  difficulty: Record<string, unknown>
  training_weekdays: number[]
  started_at: string
  status: 'active' | 'archived'
  created_at?: string
  completed_at?: string | null
  carried_streak?: number
  final_streak?: number
}

export interface ChallengeAttempt {
  id: string
  user_challenge_id: string
  day_no: number
  result: 'success' | 'fail'
  done_date: string
  created_at?: string
}

export interface ActiveChallenge {
  challenge: UserChallenge
  days: ChallengeProgramDay[]
  attempts: ChallengeAttempt[]
  progress: Record<number, number[]> // day_no → 완료 세트 인덱스
}

export const getChallengeTemplates = (): Promise<ChallengeTemplate[]> => getJSON('getChallengeTemplates', [])
export const getProgramsForTemplate = (templateKey: string): Promise<ChallengeProgram[]> => getJSON('getProgramsForTemplate', [templateKey])
export const getActiveChallenges = (userId: string): Promise<ActiveChallenge[]> => getJSON('getActiveChallenges', [userId])

// 챌린지 탭 + 홈 위젯 공용 fetcher. k.challenges(uid) 캐시의 canonical shape.
export const getChallengesData = (userId: string): Promise<{ actives: ActiveChallenge[]; templates: ChallengeTemplate[] }> =>
  getJSON('getChallengesData', [userId])

export {
  startChallenge, addAttempt, setDayProgress, clearDayProgress, updateAttemptDate, deleteAttempt,
  resetChallenge, updateChallenge, completeChallenge, deleteChallenge,
} from './actions'
