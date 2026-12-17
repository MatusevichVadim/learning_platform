import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logout } from '../api'
import LeaderboardModal from '../components/LeaderboardModal'
import ProfileContent from '../components/ProfileContent'

export default function Profile() {
  const navigate = useNavigate()
  const [showLeaderboard, setShowLeaderboard] = useState(false)

  function handleLogout() {
    logout().finally(() => navigate('/login', { replace: true }))
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1>{'Личный кабинет'}</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => navigate('/languages')} style={{ backgroundColor: '#6c757d' }}>
            {'← К языкам'}
          </button>
          <button className="btn" onClick={() => setShowLeaderboard(true)} style={{ backgroundColor: '#f39c12', color: '#000' }}>
            {'Лидерборд'}
          </button>
          <button className="btn" onClick={handleLogout} style={{ backgroundColor: '#dc3545' }}>
            {'Выйти'}
          </button>
        </div>
      </div>

      <ProfileContent syncUrl />

      {showLeaderboard && <LeaderboardModal onClose={() => setShowLeaderboard(false)} />}
    </div>
  )
}
