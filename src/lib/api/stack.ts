import { getJSON } from './http'
import type { StackEntry } from '@/lib/challenge/stack'

// 쌓기 챌린지 API. 누적은 stack_entries의 delta 합이고, 버튼 한 번이 행 하나다.
// 설계: docs/superpowers/specs/2026-09-28-stack-challenge-design.md

export interface StackChallenge {
  id: string
  user_id: string
  title: string
  goal_count: number | null
  started_at: string
  status: 'active' | 'archived'
  created_at?: string
}

export interface StackChallengeWithEntries {
  challenge: StackChallenge
  entries: StackEntry[]
}

export const getStackChallenges = (userId: string): Promise<StackChallengeWithEntries[]> => getJSON('getStackChallenges', [userId])

export { startStackChallenge, addStackEntry, archiveStackChallenge, updateStackChallenge } from './actions'
