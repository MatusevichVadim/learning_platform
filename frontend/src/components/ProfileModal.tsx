import { useEffect } from 'react'
import ProfileContent from './ProfileContent'

/** Личный кабинет поверх текущей страницы: смотреть профиль и возвращаться к заданию. */
export default function ProfileModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 900,
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label="Личный кабинет"
        style={{
          width: '100%',
          maxWidth: 1180,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          margin: 0,
        }}
        onClick={event => event.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '20px 20px 12px',
            borderBottom: '1px solid #1e2d3d',
            flexShrink: 0,
          }}
        >
          <h2 style={{ margin: 0 }}>{'Личный кабинет'}</h2>
          <button className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
            {'Закрыть'}
          </button>
        </div>

        <div style={{ overflow: 'auto', padding: 20 }}>
          <ProfileContent />
        </div>
      </div>
    </div>
  )
}
