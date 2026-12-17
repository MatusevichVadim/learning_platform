import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../api'

/**
 * Единая точка входа: у приложения одна страница логина (`/login`).
 * `/` больше не показывает отдельную форму, а редиректит:
 * - неавторизованный → `/login`;
 * - админ → `/admin`, учитель → `/teacher`, ученик → `/languages`.
 */
export default function RootRedirect() {
  const [target, setTarget] = useState<string | null>(null)

  useEffect(() => {
    if (!localStorage.getItem('user')) {
      setTarget('/login')
      return
    }
    // Проверяем cookie-сессию: localStorage может пережить истёкший токен.
    api
      .get('/auth/me')
      .then((res) => {
        const role = res.data?.role
        if (role === 'admin') setTarget('/admin')
        else if (role === 'teacher') setTarget('/teacher')
        else setTarget('/languages')
      })
      .catch(() => {
        localStorage.removeItem('user')
        setTarget('/login')
      })
  }, [])

  if (!target) {
    return (
      <div className="container">
        <div className="card">
          <div style={{ textAlign: 'center', padding: '20px' }}>Загрузка...</div>
        </div>
      </div>
    )
  }

  return <Navigate to={target} replace />
}
