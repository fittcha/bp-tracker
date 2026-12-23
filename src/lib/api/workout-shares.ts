import { getJSON } from './http'

export interface PendingShare { id: string; fromUsername: string; title: string; avatarUrl: string | null }
export interface SentShare { id: string; toUsername: string; avatarUrl: string | null }

export const getPendingShares = (toId: string): Promise<PendingShare[]> => getJSON('getPendingShares', [toId])
export const getSentPendingShares = (fromId: string, sourceWorkoutId: string): Promise<SentShare[]> =>
  getJSON('getSentPendingShares', [fromId, sourceWorkoutId])

export { shareWorkout, acceptShare, rejectShare, cancelShare } from './actions'
