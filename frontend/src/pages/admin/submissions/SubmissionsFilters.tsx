import type { LessonOption } from './types'

type Props = {
  status: string
  userClass: string
  lesson: string
  search: string
  classes: string[]
  lessons: LessonOption[]
  showReset: boolean
  onStatusChange: (value: string) => void
  onClassChange: (value: string) => void
  onLessonChange: (value: string) => void
  onSearchChange: (value: string) => void
  onReset: () => void
}

const selectStyle = {
  backgroundColor: '#151c2c',
  color: '#e6edf3',
  border: '1px solid #243049',
  borderRadius: 6,
  padding: '6px 10px',
  fontSize: '13px',
} as const

const labelStyle = { color: '#a9b1bb', fontSize: '13px', whiteSpace: 'nowrap' } as const

export function SubmissionsFilters({
  status,
  userClass,
  lesson,
  search,
  classes,
  lessons,
  showReset,
  onStatusChange,
  onClassChange,
  onLessonChange,
  onSearchChange,
  onReset,
}: Props) {
  return (
    <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <label style={labelStyle}>Статус:</label>
        <select value={status} onChange={(e) => onStatusChange(e.target.value)} className="input" style={{ ...selectStyle, minWidth: 160 }}>
          <option value="">Все статусы</option>
          <option value="pending">Ожидает проверки</option>
          <option value="completed">Завершено</option>
        </select>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <label style={labelStyle}>Класс:</label>
        <select value={userClass} onChange={(e) => onClassChange(e.target.value)} className="input" style={{ ...selectStyle, minWidth: 120 }}>
          <option value="">Все классы</option>
          {classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <label style={labelStyle}>Урок:</label>
        <select value={lesson} onChange={(e) => onLessonChange(e.target.value)} className="input" style={{ ...selectStyle, minWidth: 160 }}>
          <option value="">Все уроки</option>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.language} — {l.title}
            </option>
          ))}
        </select>
      </div>

      {showReset && (
        <button
          className="btn"
          onClick={onReset}
          style={{ fontSize: '12px', padding: '6px 12px', backgroundColor: '#3dd179', color: '#092013' }}
        >
          Сбросить
        </button>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 220 }}>
        <label style={labelStyle}>Поиск:</label>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Имя пользователя или номер задания"
          className="input"
          style={{ ...selectStyle, flex: 1, minWidth: 200 }}
        />
      </div>
    </div>
  )
}
