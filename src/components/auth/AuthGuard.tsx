'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { getLoggedInUser, logout, type AuthUser } from '@/lib/auth'
import { getJSON } from '@/lib/api/http'

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const [checked, setChecked] = useState(false)
  const [authed, setAuthed] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    const user = getLoggedInUser()
    setAuthed(!!user)
    setChecked(true)

    if (!user && pathname !== '/login') {
      router.replace('/login')
    } else if (user && pathname !== '/login') {
      // 서버 세션 확인(기다리지 않음). 없거나 다른 계정이면 로컬 로그아웃 후 로그인 화면.
      getJSON<AuthUser | null>('getMe', []).then(me => {
        if (me?.id !== user.id) { logout(); router.replace('/login') }
      }).catch(() => {})
    }
  }, [pathname, router])

  if (!checked) return null
  if (pathname === '/login') return <>{children}</>
  if (!authed) return null
  return <>{children}</>
}
