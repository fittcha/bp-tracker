import { getJSON } from './http'

// 시즌1 저강도 유산소 기록(레거시 날짜 조회용). 시즌2에선 신규 입력 없음.
export interface CardioLog {
  id: string
  memo: string | null
  completed: boolean
}

export const getCardioLogs = (date: string, userId: string): Promise<CardioLog[]> => getJSON('getCardioLogs', [date, userId])
export { setCardioCompleted } from './actions'
