import { lookupUser, getMe } from './auth'

// 읽기 함수 목록. 이후 Task가 항목을 더한다. 인자는 클라이언트 입력이므로 각 함수가 검증한다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const READS: Record<string, (...args: any[]) => Promise<unknown>> = {
  lookupUser,
  getMe,
}
