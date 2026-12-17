import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../api'

/** Куда ведёт роль после входа. */
function homeFor(role?: string): string {
  if (role === 'admin') return '/admin'
  if (role === 'teacher') return '/teacher'
  return '/languages'
}

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    // If already logged in, redirect appropriately.
    const userStr = localStorage.getItem('user')
    if (userStr) {
      try {
        const user = JSON.parse(userStr)
        navigate(homeFor(user.role), { replace: true })
      } catch {
        localStorage.removeItem('user')
      }
    }
  }, [navigate])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!username.trim() || !password) return
    setLoading(true)
    setError('')
    try {
      const data = await login(username.trim(), password)
      const role = data.user?.role ?? data.role
      navigate(homeFor(role), { replace: true })
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Неверный логин или пароль')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1 className="title">Вход</h1>
        <form onSubmit={onSubmit}>
          <input
            className="input"
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Логин"
            autoComplete="username"
          />
          <input
            className="input"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Пароль"
            type="password"
            style={{ marginTop: 12 }}
            autoComplete="current-password"
          />
          {error && <div style={{ color: 'red', marginTop: 12, fontSize: '14px' }}>{error}</div>}
          <button className="btn" type="submit" disabled={loading} style={{ marginTop: 16 }}>
            {loading ? 'Вход...' : 'Войти'}
          </button>
        </form>
      </div>
    </div>
  )
}
