import { getJSON } from './http'

export interface User1RM {
  id?: string
  user_id: string
  exercise_name: string
  weight: number
  weight_unit: 'lb' | 'kg'
  updated_at?: string
}

const DEFAULT_EXERCISES = [
  '백스쿼트',
  '프론트스쿼트',
  '데드리프트',
  '벤치프레스',
  '숄더프레스',
  '클린',
  '스내치',
]

export { DEFAULT_EXERCISES }

export const getUser1RMs = (userId: string): Promise<User1RM[]> => getJSON('getUser1RMs', [userId])
export { upsertUser1RM, deleteUser1RM } from './actions'
