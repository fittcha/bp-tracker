import type {
  ChallengeTemplate, ChallengeProgram, ChallengeProgramDay, ChallengeAttempt, UserChallenge, ActiveChallenge,
} from '@/lib/api/challenges'
import { db } from './db'
import { requireUserId } from './session'
import { assertSelf, assertOwns } from './own'

const MISSING = 'PGRST205' // 테이블 미생성(마이그레이션 PENDING)

export async function getChallengeTemplates(): Promise<ChallengeTemplate[]> {
  await requireUserId()
  const { data, error } = await db().from('challenge_templates').select('*').order('sort_order')
  if (error) {
    if (error.code === MISSING) return []
    throw new Error(error.message)
  }
  return (data ?? []) as ChallengeTemplate[]
}

export async function getProgramsForTemplate(templateKey: string): Promise<ChallengeProgram[]> {
  await requireUserId()
  const { data, error } = await db()
    .from('challenge_programs')
    .select('*')
    .eq('template_key', templateKey)
    .order('sort_order', { ascending: true })
  if (error) {
    if (error.code === MISSING) return []
    throw new Error(error.message)
  }
  return (data ?? []) as ChallengeProgram[]
}

async function getProgramDays(programId: string): Promise<ChallengeProgramDay[]> {
  const { data, error } = await db().from('challenge_program_days').select('*').eq('program_id', programId).order('day_no')
  if (error) throw new Error(error.message)
  return (data ?? []) as ChallengeProgramDay[]
}

async function getAttempts(userChallengeId: string): Promise<ChallengeAttempt[]> {
  const { data, error } = await db()
    .from('challenge_attempts')
    .select('*')
    .eq('user_challenge_id', userChallengeId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as ChallengeAttempt[]
}

async function getDayProgress(userChallengeId: string): Promise<Record<number, number[]>> {
  const { data, error } = await db()
    .from('challenge_day_progress')
    .select('day_no, done_sets')
    .eq('user_challenge_id', userChallengeId)
  if (error) {
    if (error.code === MISSING) return {}
    throw new Error(error.message)
  }
  const map: Record<number, number[]> = {}
  for (const r of (data ?? []) as { day_no: number; done_sets: number[] }[]) {
    map[r.day_no] = Array.isArray(r.done_sets) ? r.done_sets : []
  }
  return map
}

export async function getActiveChallenges(userId: string): Promise<ActiveChallenge[]> {
  assertSelf(userId, await requireUserId())
  const { data, error } = await db()
    .from('user_challenges')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: true })
  if (error) {
    if (error.code === MISSING) return []
    throw new Error(error.message)
  }
  const challenges = (data ?? []) as UserChallenge[]
  return Promise.all(
    challenges.map(async (challenge) => {
      const [days, attempts, progress] = await Promise.all([
        getProgramDays(challenge.program_id),
        getAttempts(challenge.id),
        getDayProgress(challenge.id),
      ])
      return { challenge, days, attempts, progress }
    }),
  )
}

export async function getChallengesData(userId: string): Promise<{ actives: ActiveChallenge[]; templates: ChallengeTemplate[] }> {
  const [actives, templates] = await Promise.all([getActiveChallenges(userId), getChallengeTemplates()])
  return { actives, templates }
}

export async function startChallenge(p: {
  userId: string
  templateKey: string
  programId: string
  difficulty: Record<string, unknown>
  trainingWeekdays: number[]
}): Promise<UserChallenge> {
  const uid = await requireUserId()
  assertSelf(p.userId, uid)
  // 같은 종목, 7일 내 완료건의 final_streak 이어받기
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const { data: prev } = await db()
    .from('user_challenges')
    .select('final_streak, completed_at')
    .eq('user_id', uid)
    .eq('template_key', p.templateKey)
    .eq('status', 'archived')
    .not('completed_at', 'is', null)
    .gte('completed_at', cutoff)
    .order('completed_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const carried = (prev?.final_streak as number | undefined) ?? 0

  const { data, error } = await db()
    .from('user_challenges')
    .insert({
      user_id: uid,
      template_key: p.templateKey,
      program_id: p.programId,
      difficulty: p.difficulty,
      training_weekdays: p.trainingWeekdays,
      carried_streak: carried,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as UserChallenge
}

export async function addAttempt(p: {
  userChallengeId: string
  dayNo: number
  result: 'success' | 'fail'
  doneDate: string
}): Promise<ChallengeAttempt> {
  await assertOwns('user_challenges', p.userChallengeId, await requireUserId())
  // 성공 attempt가 이미 있으면 잠금 — 추가 거부
  const { data: locked, error: le } = await db()
    .from('challenge_attempts')
    .select('id')
    .eq('user_challenge_id', p.userChallengeId)
    .eq('day_no', p.dayNo)
    .eq('result', 'success')
    .maybeSingle()
  if (le) throw new Error(le.message)
  if (locked) throw new Error('이미 성공한 day입니다')

  const { data, error } = await db()
    .from('challenge_attempts')
    .insert({
      user_challenge_id: p.userChallengeId,
      day_no: p.dayNo,
      result: p.result,
      done_date: p.doneDate,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as ChallengeAttempt
}

export async function setDayProgress(userChallengeId: string, dayNo: number, doneSets: number[]): Promise<void> {
  await assertOwns('user_challenges', userChallengeId, await requireUserId())
  const { error } = await db()
    .from('challenge_day_progress')
    .upsert(
      { user_challenge_id: userChallengeId, day_no: dayNo, done_sets: doneSets, updated_at: new Date().toISOString() },
      { onConflict: 'user_challenge_id,day_no' },
    )
  if (error) {
    if (error.code === MISSING) return
    throw new Error(error.message)
  }
}

export async function clearDayProgress(userChallengeId: string, dayNo: number): Promise<void> {
  await assertOwns('user_challenges', userChallengeId, await requireUserId())
  const { error } = await db()
    .from('challenge_day_progress')
    .delete()
    .eq('user_challenge_id', userChallengeId)
    .eq('day_no', dayNo)
  if (error) {
    if (error.code === MISSING) return
    throw new Error(error.message)
  }
}

// attempt id만 받는 쓰기: attempt → user_challenge를 조회해 소유 확인
async function assertOwnsAttempt(attemptId: string, uid: string): Promise<void> {
  const { data, error } = await db().from('challenge_attempts').select('user_challenge_id').eq('id', attemptId).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error('FORBIDDEN')
  await assertOwns('user_challenges', (data as { user_challenge_id: string }).user_challenge_id, uid)
}

export async function updateAttemptDate(attemptId: string, doneDate: string): Promise<void> {
  await assertOwnsAttempt(attemptId, await requireUserId())
  const { error } = await db().from('challenge_attempts').update({ done_date: doneDate }).eq('id', attemptId)
  if (error) throw new Error(error.message)
}

// 단일 attempt 물리삭제 (성공 잘못 누름 되돌리기 등). 삭제 후 그 day는 남은 attempt로 재파생.
export async function deleteAttempt(attemptId: string): Promise<void> {
  await assertOwnsAttempt(attemptId, await requireUserId())
  const { error } = await db().from('challenge_attempts').delete().eq('id', attemptId)
  if (error) throw new Error(error.message)
}

export async function resetChallenge(userChallengeId: string): Promise<void> {
  await assertOwns('user_challenges', userChallengeId, await requireUserId())
  const { error } = await db().from('challenge_attempts').delete().eq('user_challenge_id', userChallengeId)
  if (error) throw new Error(error.message)
}

// 수정: 훈련 요일 + 난이도 메타(밴드/중량). 트랙/변형(program)은 변경하지 않음.
export async function updateChallenge(userChallengeId: string, p: {
  trainingWeekdays: number[]
  difficulty: Record<string, unknown>
}): Promise<void> {
  const uid = await requireUserId()
  await assertOwns('user_challenges', userChallengeId, uid)
  const { error } = await db()
    .from('user_challenges')
    .update({ training_weekdays: p.trainingWeekdays, difficulty: p.difficulty })
    .eq('id', userChallengeId)
    .eq('user_id', uid)
  if (error) throw new Error(error.message)
}

// 완료: 아카이브 + 완료시각 + 스트릭 스냅샷(삭제 아님, attempts 보존).
export async function completeChallenge(userChallengeId: string, finalStreak: number): Promise<void> {
  const uid = await requireUserId()
  await assertOwns('user_challenges', userChallengeId, uid)
  const { error } = await db()
    .from('user_challenges')
    .update({ status: 'archived', completed_at: new Date().toISOString(), final_streak: finalStreak })
    .eq('id', userChallengeId)
    .eq('user_id', uid)
  if (error) throw new Error(error.message)
}

// 삭제: 인스턴스 + attempts(FK cascade) 전부 제거
export async function deleteChallenge(userChallengeId: string): Promise<void> {
  const uid = await requireUserId()
  await assertOwns('user_challenges', userChallengeId, uid)
  const { error } = await db().from('user_challenges').delete().eq('id', userChallengeId).eq('user_id', uid)
  if (error) throw new Error(error.message)
}
