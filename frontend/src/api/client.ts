import axios from 'axios'

// Base URL for the backend API. In the dev server it is proxied from /api,
// in production it is served from the same domain (via nginx) or from a
// VITE_API_BASE environment variable when building for a remote host.
const configuredApiBase = import.meta.env.VITE_API_BASE?.trim()
const normalizedApiBase = configuredApiBase?.replace(/\/+$/, '')
const API_BASE = normalizedApiBase
  ? (normalizedApiBase.endsWith('/api') ? normalizedApiBase : `${normalizedApiBase}/api`)
  : '/api'

// Send cookies (the auth token is stored in an httpOnly cookie, not localStorage)
// on every request, including raw `axios.*` calls used across the admin pages.
axios.defaults.withCredentials = true

export const api = axios.create({ baseURL: API_BASE, withCredentials: true })

// Response interceptor to handle 401 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Don't force a redirect when the failed request is the login attempt
      // itself — that case must be handled locally (show an error message)
      // instead of bouncing the user to the login page.
      const url = error.config?.url || ''
      if (!url.includes('/auth/login')) {
        localStorage.removeItem('user')
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export function authHeaders() {
  // Auth is handled via the httpOnly cookie (sent automatically with
  // withCredentials). This helper is kept for call-site compatibility.
  return {}
}
