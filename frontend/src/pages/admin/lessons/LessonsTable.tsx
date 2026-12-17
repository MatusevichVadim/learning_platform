import type { LessonsState } from './useLessonsEditor'
import type { Lesson } from './types'

type Props = {
  state: LessonsState
  onSelectLesson?: (id: number) => void
  onEditAdditionalInfo: (lessonId: number) => void
}

const headerStyle = { padding: '12px 16px', color: '#ffffff', fontSize: '14px', fontWeight: '600', textAlign: 'left' } as const
const cellStyle = { padding: '12px 16px', color: '#ffffff', fontSize: '14px' } as const

const smallButton = {
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  padding: '4px 8px',
  fontSize: '12px',
  cursor: 'pointer',
} as const

export function LessonsTable({ state: s, onSelectLesson, onEditAdditionalInfo }: Props) {
  const lessons: Lesson[] = s.lessons.filter((lesson) => lesson.language === s.form.language)

  return (
    <table
      style={{
        width: '100%',
        backgroundColor: '#1a1a2e',
        borderRadius: '8px',
        overflow: 'hidden',
        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
        border: '1px solid #243049',
      }}
    >
      <thead>
        <tr style={{ backgroundColor: '#16213e', borderBottom: '1px solid #243049' }}>
          <th style={headerStyle}>Название</th>
          <th style={headerStyle}>Заданий</th>
          <th style={headerStyle}>Доп. информация</th>
          <th style={headerStyle}>Действия</th>
        </tr>
      </thead>
      <tbody>
        {lessons.map((lesson) => (
          <tr key={lesson.id} style={{ borderBottom: '1px solid #243049' }}>
            <td style={cellStyle}>
              {s.editingLessonId === lesson.id ? (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    className="input"
                    value={s.editingLessonTitle}
                    onChange={(e) => s.setEditingLessonTitle(e.target.value)}
                    style={{ padding: '4px 8px', fontSize: '14px' }}
                  />
                  <button
                    className="btn small"
                    onClick={() => s.saveTitle(lesson.id)}
                    style={{ ...smallButton, backgroundColor: '#28a745' }}
                  >
                    ✓
                  </button>
                  <button className="btn small" onClick={s.cancelTitleEdit} style={{ ...smallButton, backgroundColor: '#6c757d' }}>
                    ✕
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>{lesson.title}</span>
                  <button
                    className="btn small"
                    onClick={() => s.startEditTitle(lesson)}
                    style={{ ...smallButton, backgroundColor: '#ffc107', color: '#000' }}
                    title="Изменить название"
                  >
                    ✏️
                  </button>
                </div>
              )}
            </td>
            <td style={cellStyle}>
              <button
                className="btn small"
                onClick={() => onSelectLesson?.(lesson.id)}
                style={{ ...smallButton, backgroundColor: '#007bff' }}
              >
                {s.taskCounts[lesson.id] ?? 0}
              </button>
            </td>
            <td style={cellStyle}>
              <button
                className="btn small"
                onClick={() => onEditAdditionalInfo(lesson.id)}
                style={{ ...smallButton, backgroundColor: '#17a2b8' }}
                title="Дополнительная информация"
              >
                📝
              </button>
            </td>
            <td style={cellStyle}>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  className="btn small"
                  onClick={() => s.moveLesson(lesson.id, 'up')}
                  style={{ ...smallButton, backgroundColor: '#6c757d' }}
                  title="Переместить вверх"
                >
                  ↑
                </button>
                <button
                  className="btn small"
                  onClick={() => s.moveLesson(lesson.id, 'down')}
                  style={{ ...smallButton, backgroundColor: '#6c757d' }}
                  title="Переместить вниз"
                >
                  ↓
                </button>
                <button
                  className="btn small"
                  onClick={() => s.downloadTasks(lesson.id)}
                  style={{ ...smallButton, backgroundColor: '#28a745' }}
                  title="Скачать задания (JSON)"
                >
                  ⬇️
                </button>
                <button
                  className="btn small"
                  onClick={() => s.remove(lesson.id)}
                  style={{ ...smallButton, backgroundColor: '#dc3545' }}
                  title="Удалить урок"
                >
                  🗑️
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
