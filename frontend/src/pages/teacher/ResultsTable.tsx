import { formatDateTime } from '../../utils/date'
import { pageNumbers } from '../../utils/pagination'
import type { TeacherSubmission } from './types'

type Props = {
  rows: TeacherSubmission[]
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onRowClick: (submission: TeacherSubmission) => void
}

const HEADERS: [string, 'left' | 'right', number | null][] = [
  ['Номер', 'left', 90],
  ['Ученик', 'left', null],
  ['Класс', 'left', 80],
  ['Урок', 'left', null],
  ['Задание', 'left', null],
  ['Статус', 'left', null],
  ['Дата', 'right', 125],
]

function StatusCell({ submission }: { submission: TeacherSubmission }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      {submission.status === 'pending' ? (
        <span
          style={{
            display: 'inline-block',
            backgroundColor: 'rgba(217, 175, 91, 0.15)',
            color: '#EAD69E',
            padding: '3px 10px',
            borderRadius: '4px',
            fontSize: '13px',
            fontWeight: '600',
          }}
        >
          Ожидает проверки
        </span>
      ) : (
        <span
          style={{
            display: 'inline-block',
            backgroundColor: submission.is_correct ? 'rgba(46, 204, 113, 0.15)' : 'rgba(231, 76, 60, 0.15)',
            color: submission.is_correct ? '#76E0A6' : '#F1948A',
            padding: '3px 10px',
            borderRadius: '4px',
            fontSize: '13px',
            fontWeight: '600',
          }}
        >
          {submission.is_correct ? 'Правильно' : 'Неправильно'}
        </span>
      )}
      {submission.code && submission.code.includes('AUTO_TEST_SUCCESS') && (
        <span
          style={{
            display: 'inline-block',
            backgroundColor: '#17a2b8',
            color: 'white',
            padding: '2px 6px',
            borderRadius: '10px',
            fontSize: '10px',
            fontWeight: 'bold',
          }}
        >
          ТЕСТЫ
        </span>
      )}
    </div>
  )
}

const cellStyle = { padding: '12px 16px', color: '#ffffff', fontSize: '14px' } as const
const ellipsisStyle = { ...cellStyle, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

export function ResultsTable({ rows, page, pageSize, total, onPageChange, onRowClick }: Props) {
  const totalPages = total > 0 ? Math.ceil(total / pageSize) : 0

  return (
    <>
      <table
        style={{
          width: '100%',
          tableLayout: 'fixed',
          borderCollapse: 'collapse',
          backgroundColor: '#1a1a2e',
          borderRadius: '8px',
          overflow: 'hidden',
          boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
        }}
      >
        <thead>
          <tr style={{ backgroundColor: '#16213e' }}>
            {HEADERS.map(([label, align, width]) => (
              <th
                key={label}
                style={{
                  padding: '12px 16px',
                  textAlign: align,
                  color: '#ffffff',
                  fontWeight: '600',
                  fontSize: '14px',
                  borderBottom: '1px solid #243049',
                  width: width ?? undefined,
                  maxWidth: width ?? undefined,
                }}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.id}
              style={{ borderBottom: '1px solid #243049', cursor: 'pointer' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#1e2540'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
              }}
              onClick={() => onRowClick(s)}
            >
              <td style={{ ...cellStyle, width: '90px', maxWidth: '90px' }}>{s.id}</td>
              <td style={{ ...cellStyle, maxWidth: '180px' }}>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault()
                    onRowClick(s)
                  }}
                  style={{
                    color: '#ffffff',
                    textDecoration: 'none',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {s.username}
                  {s.full_name ? ` (${s.full_name})` : ''}
                </a>
              </td>
              <td style={{ ...cellStyle, width: '80px', maxWidth: '80px' }}>{s.user_class || '-'}</td>
              <td style={{ ...ellipsisStyle, maxWidth: '200px' }}>{s.lesson_title}</td>
              <td style={{ ...ellipsisStyle, maxWidth: '260px' }}>{s.task_title}</td>
              <td style={{ ...cellStyle, maxWidth: '160px' }}>
                <StatusCell submission={s} />
              </td>
              <td
                style={{
                  ...ellipsisStyle,
                  width: '125px',
                  maxWidth: '125px',
                  textAlign: 'right',
                }}
              >
                {formatDateTime(s.created_at)}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} style={{ padding: 20, textAlign: 'center', color: '#888' }}>
                Нет решений
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          className="btn"
          style={{ backgroundColor: '#3dd179', color: '#092013' }}
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          пред
        </button>
        {pageNumbers(page, totalPages).map((p, index) =>
          p === '…' ? (
            <span key={`ellipsis-${index}`}>...</span>
          ) : (
            <button
              key={p}
              className="btn"
              style={{ backgroundColor: p === page ? '#2eb85c' : '#3dd179', color: '#092013' }}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          )
        )}
        <button
          className="btn"
          style={{ backgroundColor: '#3dd179', color: '#092013' }}
          disabled={total > 0 ? page >= totalPages : false}
          onClick={() => onPageChange(page + 1)}
        >
          след
        </button>
      </div>
    </>
  )
}
