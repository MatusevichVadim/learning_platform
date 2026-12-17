import type { AdminUser, Language } from './types'

const overlayStyle = {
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
} as const

type DeleteProps = {
  loading: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteUserModal({ loading, onCancel, onConfirm }: DeleteProps) {
  return (
    <div style={overlayStyle} onClick={onCancel}>
      <div className="card" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
        <h3>Удаление аккаунта</h3>
        <p style={{ color: '#a9b1bb' }}>Вы уверены, что хотите удалить аккаунт? Это действие необратимо.</p>
        <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onCancel} style={{ backgroundColor: '#6c757d' }}>
            Отмена
          </button>
          <button className="btn" onClick={onConfirm} disabled={loading} style={{ backgroundColor: '#dc3545', color: '#fff' }}>
            {loading ? '...' : 'Удалить'}
          </button>
        </div>
      </div>
    </div>
  )
}

type LanguagesProps = {
  student: AdminUser
  languages: Language[]
  assignedIds: string[]
  selectedId: string
  saving: boolean
  onSelect: (languageId: string) => void
  onAdd: () => void
  onRemove: (languageId: string) => void
  onClose: () => void
}

/** Языки ученика: выдача и отзыв применяются сразу, без общей кнопки «Сохранить». */
export function UserLanguagesModal({
  student,
  languages,
  assignedIds,
  selectedId,
  saving,
  onSelect,
  onAdd,
  onRemove,
  onClose,
}: LanguagesProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div className="card" style={{ width: 460, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h3>Языки: {student.full_name || student.username}</h3>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', marginBottom: 6 }}>Уже назначенные языки</label>
          {assignedIds.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {assignedIds.map((languageId) => {
                const language = languages.find((item) => item.id === languageId)
                return (
                  <span
                    key={languageId}
                    style={{
                      backgroundColor: '#101a2a',
                      border: '1px solid #243049',
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: 13,
                      color: '#e6edf3',
                    }}
                  >
                    {language?.name || languageId}
                    <button
                      onClick={() => onRemove(languageId)}
                      disabled={saving}
                      style={{ background: 'none', border: 'none', color: '#ff6b6b', cursor: 'pointer', marginLeft: 6, fontSize: 12 }}
                    >
                      ×
                    </button>
                  </span>
                )
              })}
            </div>
          ) : (
            <div style={{ color: '#888', fontSize: 13, marginBottom: 12 }}>Нет назначенных языков</div>
          )}
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', marginBottom: 6 }}>Добавить язык</label>
          <select className="input" value={selectedId} onChange={(e) => onSelect(e.target.value)} style={{ fontSize: 14 }}>
            <option value="">Выберите язык...</option>
            {languages
              .filter((language) => !assignedIds.includes(language.id))
              .map((language) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                </option>
              ))}
          </select>
        </div>

        <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
            Закрыть
          </button>
          <button
            className="btn"
            onClick={onAdd}
            disabled={saving || !selectedId}
            style={{ backgroundColor: '#3dd179', color: '#092013' }}
          >
            {saving ? '...' : 'Назначить'}
          </button>
        </div>
      </div>
    </div>
  )
}
