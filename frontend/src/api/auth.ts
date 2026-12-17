import { api } from './client'
import type { User } from './types'

export async function login(username: string, password: string) {
  const res = await api.post<{ user: User; access_token: string; token_type: string; role: string }>('/auth/login', { username, password })
  // The JWT is set as an httpOnly cookie by the backend; only persist the
  // non-sensitive user object (used for role-based UI routing).
  localStorage.setItem('user', JSON.stringify(res.data.user))
  return res.data
}

export async function logout() {
  try {
    await api.post('/auth/logout')
  } catch {
    // ignore network errors on logout
  }
  localStorage.removeItem('user')
}
