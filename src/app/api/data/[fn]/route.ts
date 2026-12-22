import { READS } from '@/lib/server/reads'

export const dynamic = 'force-dynamic'

const headers = { 'cache-control': 'no-store' }
const status = (s: number) => new Response(null, { status: s, headers })

export async function GET(req: Request, { params }: { params: Promise<{ fn: string }> }) {
  const { fn } = await params
  if (!Object.hasOwn(READS, fn)) return status(404)
  let args: unknown
  try {
    args = JSON.parse(new URL(req.url).searchParams.get('args') ?? '[]')
  } catch {
    return status(400)
  }
  if (!Array.isArray(args)) return status(400)
  try {
    return Response.json(await READS[fn](...args), { headers })
  } catch (e) {
    const m = e instanceof Error ? e.message : ''
    return status(m === 'UNAUTHENTICATED' ? 401 : m === 'FORBIDDEN' ? 403 : 500)
  }
}
