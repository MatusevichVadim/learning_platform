type Props = {
  password: string
  loading: boolean
  minLength: number
  onPasswordChange: (value: string) => void
  onClose: () => void
  onSubmit: () => void
}

/** Модалка сброса пароля — общая для админки и панели учителя. */
export function ResetPasswordModal({ password, loading, minLength, onPasswordChange, onClose, onSubmit }: Props) {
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
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div className="card" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
        <h3>Сбросить пароль</h3>
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          placeholder={`Пароль (минимум ${minLength} символа)`}
        />
        {password.length > 0 && password.length < minLength && (
          <div style={{ marginTop: 8, color: '#ff6b6b', fontSize: 13 }}>
            Пароль должен содержать не менее {minLength} символов
          </div>
        )}
        <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
            Отмена
          </button>
          <button
            className="btn"
            onClick={onSubmit}
            disabled={loading || password.length < minLength}
            style={{ backgroundColor: '#3dd179', color: '#092013' }}
          >
            {loading ? '...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}
