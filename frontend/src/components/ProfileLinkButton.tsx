import { useEffect, useState } from 'react'
import { getMyStreak, type StreakInfo } from '../api'
import ProfileModal from './ProfileModal'
import { StreakModal } from './StreakModal'

type Props = {
  /** Показывать кнопку «Мой профиль» рядом с чипом серии. */
  showProfile?: boolean
  /** Показывать чип серии без ошибок. */
  showStreak?: boolean
}

/** Личный кабинет поверх задания/урока — чтобы не терять текущую страницу. */
export default function ProfileLinkButton({ showProfile = true, showStreak = true }: Props) {
  const [open, setOpen] = useState(false)
  const [streak, setStreak] = useState<StreakInfo | null>(null)
  const [streakModalOpen, setStreakModalOpen] = useState(false)

  // Серия без ошибок видна рядом с кнопкой профиля на любой странице ученика
  // и обновляется после ответа на уроке (событие streak-updated).
  useEffect(() => {
    if (!showStreak) return
    let cancelled = false
    const refresh = () => {
      getMyStreak()
        .then((data) => {
          if (!cancelled) setStreak(data)
        })
        .catch(() => {
          // нет сети — чип просто не появится до следующего обновления
        })
    }
    refresh()
    window.addEventListener('streak-updated', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('streak-updated', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [showStreak])

  return (
    <>
      <div className="btn-row">
        {showStreak && streak && streak.current >= 3 && (
          <button
            type="button"
            className="btn ach-streak-trigger"
            onClick={() => setStreakModalOpen(true)}
            title={`Серия без ошибок: ${streak.current}`}
            aria-label={`Серия без ошибок: ${streak.current}`}
          >
            <span key={streak.current} className="ach-streak-flame" aria-hidden="true">
              🔥
            </span>
            <span>{streak.current}</span>
          </button>
        )}
        {showProfile && (
          <button
            className="btn"
            onClick={() => setOpen(true)}
            style={{ backgroundColor: '#007bff', color: '#fff', fontSize: 14, padding: '8px 16px' }}
          >
            Мой профиль
          </button>
        )}
      </div>
      {showStreak && streakModalOpen && streak && (
        <StreakModal streak={streak} onClose={() => setStreakModalOpen(false)} />
      )}
      {showProfile && open && <ProfileModal onClose={() => setOpen(false)} />}
    </>
  )
}
