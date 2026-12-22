import { getJSON } from './http'

// --- 1RM ---
export interface OneRM {
  id: string
  user_id: string
  exercise_name: string
  weight: number | null
  weight_unit: string
  updated_at: string
}

export const getAll1RM = (userId: string): Promise<OneRM[]> => getJSON('getAll1RM', [userId])

export { upsert1RM, delete1RM } from './actions'

// --- nRM ---
export interface NRM {
  id: string
  user_id: string
  exercise_name: string
  rep_max: number
  weight: number | null
  weight_unit: string
  updated_at: string
}

export const getAllNRM = (userId: string): Promise<NRM[]> => getJSON('getAllNRM', [userId])

export { upsertNRM, deleteNRM } from './actions'

// --- Pace Records ---
export interface PaceRecord {
  id: string
  user_id: string
  equipment: string
  distance: string
  time_seconds: number | null
  updated_at: string
}

// 거리 라벨 → km (페이스 계산·표시 공용). HALF=하프마라톤, FULL=풀마라톤.
export const PACE_DISTANCE_KM: Record<string, number> = {
  '2K': 2, '5K': 5, '10K': 10, HALF: 21.0975, FULL: 42.195,
}

export const getAllPaceRecords = (userId: string): Promise<PaceRecord[]> => getJSON('getAllPaceRecords', [userId])

export { upsertPaceRecord, deletePaceRecord } from './actions'
