import type { StreakInfo } from '../api'
import { StreakPanel } from './AchievementsTab'

type Props = {
  streak: StreakInfo
  onClose: () => void
}

/** Всплывающее окно с подробностями серии без ошибок. */
export function StreakModal({ streak, onClose }: Props) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div className="ach-streak-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: '#e6edf3' }}>Серия без ошибок</h3>
          <button
            type="button"
            className="ach-streak-close"
            onClick={onClose}
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>
        <StreakPanel streak={streak} />
      </div>
    </div>
  )
}
