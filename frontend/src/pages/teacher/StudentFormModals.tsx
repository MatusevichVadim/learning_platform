import type { Language, Student } from './types'
import { MIN_PASSWORD_LENGTH } from './types'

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

type AddProps = {
  classes: string[]
  form: { username: string; password: string; full_name: string; user_class: string }
  loading: boolean
  onChange: (form: AddProps['form']) => void
  onClose: () => void
  onSubmit: (event: React.FormEvent) => void
}

export function AddStudentModal({ classes, form, loading, onChange, onClose, onSubmit }: AddProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div className="card" style={{ width: 400, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h3>Добавить ученика</h3>
        <form onSubmit={onSubmit}>
          <input
            className="input"
            value={form.username}
            onChange={(e) => onChange({ ...form, username: e.target.value })}
            placeholder="Логин"
            required
          />
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={(e) => onChange({ ...form, password: e.target.value })}
            placeholder="Пароль (минимум 4 символа)"
            required
            style={{ marginTop: 12 }}
          />
          <input
            className="input"
            value={form.full_name}
            onChange={(e) => onChange({ ...form, full_name: e.target.value })}
            placeholder="ФИО"
            style={{ marginTop: 12 }}
          />
          <select
            className="input"
            value={form.user_class}
            onChange={(e) => onChange({ ...form, user_class: e.target.value })}
            style={{ marginTop: 12 }}
            required
          >
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
              Отмена
            </button>
            <button type="submit" className="btn" disabled={loading} style={{ backgroundColor: '#3dd179', color: '#092013' }}>
              {loading ? '...' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

type EditProps = {
  student: Student
  form: { full_name: string; password: string }
  loading: boolean
  onChange: (form: EditProps['form']) => void
  onClose: () => void
  onSubmit: (event: React.FormEvent) => void
}

export function EditStudentModal({ form, loading, onChange, onClose, onSubmit }: EditProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div className="card" style={{ width: 400, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h3>Редактировать ученика</h3>
        <form onSubmit={onSubmit}>
          <input
            className="input"
            value={form.full_name}
            onChange={(e) => onChange({ ...form, full_name: e.target.value })}
            placeholder="ФИО"
            style={{ marginTop: 12 }}
          />
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={(e) => onChange({ ...form, password: e.target.value })}
            placeholder="Новый пароль (минимум 4 символа)"
            style={{ marginTop: 12 }}
          />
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

type LanguageProps = {
  student: Student
  languages: Language[]
  selectedIds: string[]
  saving: boolean
  onToggle: (languageId: string) => void
  onClose: () => void
  onSave: () => void
}

export function StudentLanguagesModal({ student, languages, selectedIds, saving, onToggle, onClose, onSave }: LanguageProps) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div className="card" style={{ width: 460, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h3>Языки: {student.full_name || student.username}</h3>
        <p style={{ color: '#a9b1bb', fontSize: 13 }}>Отметьте языки, которые будут доступны этому ученику.</p>
        {languages.length === 0 ? (
          <p style={{ color: '#dc3545' }}>Языки еще не созданы</p>
        ) : (
          <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
            {languages.map((language) => (
              <label
                key={language.id}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8, backgroundColor: '#101a2a', borderRadius: 6 }}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(language.id)}
                  onChange={() => onToggle(language.id)}
                  disabled={saving}
                />
                <span>{language.name}</span>
              </label>
            ))}
          </div>
        )}
        <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
            Отмена
          </button>
          <button
            className="btn"
            onClick={onSave}
            disabled={saving || languages.length === 0}
            style={{ backgroundColor: '#3dd179', color: '#092013' }}
          >
            {saving ? '...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}

export { MIN_PASSWORD_LENGTH }
