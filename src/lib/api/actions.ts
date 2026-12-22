'use server'

import * as auth from '@/lib/server/auth'

// 쓰기 액션. 이후 Task가 함수를 더한다.
export async function loginAction(username: string, pin: string, autoLogin: boolean) {
  return auth.login(username, pin, autoLogin)
}
export async function setupPinAction(username: string, pin: string, autoLogin: boolean) {
  return auth.setupPin(username, pin, autoLogin)
}
export async function logoutAction() {
  return auth.logout()
}
