import { cellStyle, headerStyle, type Submission } from './types'
import { formatDateTime } from '../../../utils/date'

type Props = {
  submissions: Submission[]
  onOpenLesson: (lessonId: number) => void
  onViewSolution: (submission: Submission) => void
}

const tableStyle = {
  width: '100%',
  backgroundColor: '#1a1a2e',
  borderRadius: '8px',
  overflow: 'hidden',
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
  border: '1px solid #243049',
} as const

const solutionButton = { fontSize: '12px', padding: '4px 8px' } as const

/** Таблица решений ученика: урок, задание, статус, результат, дата. */
export function UserSubmissionsTable({ submissions, onOpenLesson, onViewSolution }: Props) {
  return (
    <table style={tableStyle}>
      <thead>
        <tr style={{ backgroundColor: '#16213e', borderBottom: '1px solid #243049' }}>
          <th style={headerStyle}>ID</th>
          <th style={headerStyle}>Урок</th>
          <th style={headerStyle}>Задание</th>
          <th style={headerStyle}>Статус</th>
          <th style={headerStyle}>Результат</th>
          <th style={headerStyle}>Дата</th>
        </tr>
      </thead>
      <tbody>
        {submissions.map((s) => (
          <tr key={s.id} style={{ borderBottom: '1px solid #243049' }}>
            <td style={cellStyle}>{s.id}</td>
            <td style={cellStyle}>{s.lesson_title}</td>
            <td style={{ padding: '12px 16px' }}>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault()
                  onOpenLesson(s.lesson_id)
                }}
                style={{ color: '#007bff', textDecoration: 'none', cursor: 'pointer' }}
                onMouseEnter={(e) => ((e.target as HTMLElement).style.textDecoration = 'underline')}
                onMouseLeave={(e) => ((e.target as HTMLElement).style.textDecoration = 'none')}
              >
                {s.task_title}
              </a>
            </td>
            <td
              style={{
                ...cellStyle,
                color: s.status === 'pending' ? '#ffa500' : s.is_correct ? '#3dd179' : '#a9b1bb',
              }}
            >
              {s.status === 'pending' ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Ожидает проверки
                  {s.code && (
                    <button className="btn" style={solutionButton} onClick={() => onViewSolution(s)}>
                      Просмотреть решение
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {s.is_correct ? 'Правильно' : 'Неправильно'}
                  {s.code && (
                    <button
                      className="btn"
                      style={{ ...solutionButton, backgroundColor: 'rgba(255, 255, 255, 0.15)' }}
                      onClick={() => onViewSolution(s)}
                      title="Просмотреть решение"
                    >
                      🔍
                    </button>
                  )}
                </div>
              )}
            </td>
            <td style={cellStyle}>{s.result}</td>
            <td style={cellStyle}>{formatDateTime(s.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
