import type { TestResult } from './types'

type Props = {
  status: boolean | null | undefined
  pending: boolean
  detailedResults: TestResult[] | undefined
  teacherComment: string | undefined
}

const commentBoxStyle = {
  marginTop: 12,
  padding: '12px',
  backgroundColor: '#111a2b',
  border: '1px solid #243049',
  borderRadius: '10px',
  color: '#e6edf3',
} as const

/** Результат отправки: статус, упавшие тесты и комментарий преподавателя. */
export function TaskResultFeedback({ status, pending, detailedResults, teacherComment }: Props) {
  return (
    <>
      {status !== undefined && status !== null && (
        <span style={{ color: status ? '#3dd179' : '#a9b1bb' }}>{status ? 'Верно' : 'Неверно'}</span>
      )}

      {pending && <span style={{ color: 'orange' }}>Ожидает проверки</span>}

      {detailedResults && detailedResults.length > 0 && (
        <div style={{ marginTop: 8, color: 'red', whiteSpace: 'pre-wrap' }}>
          {detailedResults.map((res, idx) => (
            <div key={idx}>{res.ok ? null : `Тест №${idx + 1} не пройден: ${res.msg}`}</div>
          ))}
        </div>
      )}

      {teacherComment && (
        <div style={commentBoxStyle}>
          <div style={{ color: '#a9b1bb', fontSize: '14px', marginBottom: '6px', fontWeight: '500' }}>
            Комментарий преподавателя:
          </div>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>{teacherComment}</div>
        </div>
      )}
    </>
  )
}
