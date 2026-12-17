export type UserFormValues = {
  username: string
  password: string
  full_name: string
  role: string
  user_class: string
  rating_change: string
}

type Props = {
  editingUser: { rating?: number; rating_bonus?: number } | null
  form: UserFormValues
  loading: boolean
  onChange: (form: UserFormValues) => void
  onClose: () => void
  onSubmit: (event: React.FormEvent) => void
}

/** Итоговый рейтинг с учётом введённой поправки. */
function finalRating(user: Props['editingUser'], change: string): number {
  if (!user) return 0
  const base = (user.rating ?? 0) + (user.rating_bonus ?? 0)
  if (change === '') return base
  const delta = Number(change)
  return isNaN(delta) ? base : base + delta
}

export function UserFormModal({ editingUser, form, loading, onChange, onClose, onSubmit }: Props) {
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
      <div className="card" style={{ width: 400, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h3>{editingUser ? 'Редактировать пользователя' : 'Добавить пользователя'}</h3>
        <form onSubmit={onSubmit}>
          <input
            className="input"
            value={form.username}
            onChange={(e) => onChange({ ...form, username: e.target.value })}
            placeholder="Логин"
          />
          {!editingUser && (
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={(e) => onChange({ ...form, password: e.target.value })}
              placeholder="Пароль"
              style={{ marginTop: 12 }}
            />
          )}
          <input
            className="input"
            value={form.full_name}
            onChange={(e) => onChange({ ...form, full_name: e.target.value })}
            placeholder="ФИО"
            style={{ marginTop: 12 }}
          />
          <input
            className="input"
            value={form.user_class}
            onChange={(e) => onChange({ ...form, user_class: e.target.value })}
            placeholder="Класс"
            style={{ marginTop: 12 }}
          />
          <select
            className="input"
            value={form.role}
            onChange={(e) => onChange({ ...form, role: e.target.value })}
            style={{ marginTop: 12 }}
          >
            <option value="user">Пользователь</option>
            <option value="teacher">Учитель</option>
            <option value="admin">Администратор</option>
          </select>

          {editingUser && (
            <div style={{ marginTop: 12 }}>
              <label style={{ display: 'block', marginBottom: 6 }}>Изменить рейтинг</label>
              <input
                className="input"
                type="number"
                value={form.rating_change}
                onChange={(e) => onChange({ ...form, rating_change: e.target.value })}
                placeholder=""
              />
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                Итоговый рейтинг: {finalRating(editingUser, form.rating_change)}
              </div>
            </div>
          )}

          <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
              Отмена
            </button>
            <button type="submit" className="btn" disabled={loading} style={{ backgroundColor: '#3dd179', color: '#092013' }}>
              {loading ? '...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
