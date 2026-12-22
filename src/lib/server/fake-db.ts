// 테스트용 가짜 supabase 클라이언트. 체인 호출을 calls에 남기고,
// await 할 때마다 responses에서 차례로 { data, error }를 돌려준다.
const METHODS = [
  'from', 'select', 'insert', 'update', 'delete', 'upsert', 'eq', 'neq', 'in', 'is',
  'not', 'ilike', 'gte', 'lte', 'order', 'limit', 'single', 'maybeSingle', 'rpc',
]

export function fakeDb(responses: { data?: unknown; error?: unknown }[]) {
  const calls: unknown[][] = []
  let i = 0
  const chain: Record<string, unknown> = {
    then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
      const r = responses[i++] ?? {}
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null }).then(resolve, reject)
    },
  }
  for (const m of METHODS) {
    chain[m] = (...args: unknown[]) => {
      calls.push([m, ...args])
      return chain
    }
  }
  return { client: chain as never, calls }
}
