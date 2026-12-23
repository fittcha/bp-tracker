import { getJSON } from './http'
import type { Workout } from './workouts'
import type { UrbanLogRow } from '@/lib/workout/urban-stats'

// 편집자 상수·동기 헬퍼는 서버(own.ts)도 쓰므로 클라이언트 import 없는 모듈에 둔다.
export { URBAN_EDITORS, canEditUrban, URBAN_CATEGORY } from '@/lib/urban-editors'

export const getUrbanTrainings = (): Promise<Workout[]> => getJSON('getUrbanTrainings', [])
// 통계용: 그 유저의 urban 훈련 로그 전부. 집계는 deriveUrbanStats가 한다.
export const getUrbanLogs = (userId: string): Promise<UrbanLogRow[]> => getJSON('getUrbanLogs', [userId])

// 편집 (코치 계정 전용 UI에서만 호출; 서버가 편집자를 다시 확인한다)
export { createUrbanTraining, updateUrbanTraining, archiveUrbanTraining } from './actions'
