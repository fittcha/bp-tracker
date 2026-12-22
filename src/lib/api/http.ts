import { logout } from '@/lib/auth'

export async function getJSON<T>(fn: string, args: unknown[]): Promise<T> {
  const res = await fetch(`/api/data/${fn}?args=${encodeURIComponent(JSON.stringify(args))}`, { cache: 'no-store' })
  if (res.status === 401) {
    logout() // 로컬 저장소만
    location.href = '/login'
  }
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}
