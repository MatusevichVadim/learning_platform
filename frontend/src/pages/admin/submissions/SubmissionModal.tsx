import type { Submission } from './types'

type Props = {
  submission: Submission
  comment: string
  onCommentChange: (value: string) => void
  taskDescription: string
  taskKind: string
  copiedCode: boolean
  loading: boolean
  onCopyCode: (code: string) => void
  onClose: () => void
  onReview: (submissionId: number, isCorrect: boolean) => void
  onRequestDelete: () => void
}

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
} as const

export function SubmissionModal({
  submission,
  comment,
  onCommentChange,
  taskDescription,
  taskKind,
  copiedCode,
  loading,
  onCopyCode,
  onClose,
  onReview,
  onRequestDelete,
}: Props) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div
        style={{
          backgroundColor: '#151c2c',
          border: '1px solid #243049',
          borderRadius: '14px',
          padding: '20px',
          maxWidth: '800px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, color: '#e6edf3' }}>Решение пользователя: {submission.user_name}</h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#a9b1bb', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
          >
            ×
          </button>
        </div>

        <div style={{ color: '#e6edf3', marginBottom: '12px' }}>
          <strong>Урок:</strong> {submission.lesson_title}
          <br />
          <strong>Задание:</strong> {submission.task_title}
        </div>

        {taskDescription && (
          <div style={{ marginBottom: '16px' }}>
            <strong style={{ color: '#e6edf3' }}>Условие задания:</strong>
            <div
              style={{
                marginTop: '8px',
                padding: '12px',
                backgroundColor: '#111a2b',
                border: '1px solid #243049',
                borderRadius: '8px',
                color: '#e6edf3',
                maxHeight: '200px',
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
              }}
            >
              {taskDescription}
            </div>
          </div>
        )}

        {taskKind !== 'quiz' && (
          <>
            <div style={{ marginBottom: '12px' }}>
              <strong style={{ color: '#e6edf3' }}>Код решения:</strong>
            </div>
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => (submission.code ? onCopyCode(submission.code) : null)}
                title="Копировать код"
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  backgroundColor: copiedCode ? '#28a745' : 'rgba(255, 255, 255, 0.15)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 10px',
                  fontSize: '14px',
                  cursor: 'pointer',
                  zIndex: 10,
                  transition: 'all 0.2s ease',
                  opacity: 0.7,
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'scale(1.05)'
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.opacity = '0.7'
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                {copiedCode ? '✓' : '📋'}
              </button>
              <pre
                style={{
                  backgroundColor: '#111a2b',
                  border: '1px solid #243049',
                  borderRadius: '10px',
                  padding: '12px',
                  color: '#e6edf3',
                  fontFamily: 'monospace',
                  whiteSpace: 'pre-wrap',
                  maxHeight: '300px',
                  overflow: 'auto',
                }}
              >
                {submission.code}
              </pre>
            </div>
          </>
        )}

        {taskKind !== 'quiz' && (submission.status === 'pending' || submission.is_correct) && (
          <div style={{ marginTop: '16px' }}>
            <label>
              <strong style={{ color: '#e6edf3' }}>Комментарий:</strong>
              <textarea
                className="input"
                value={comment}
                onChange={(e) => onCommentChange(e.target.value)}
                placeholder="Добавьте комментарий к проверке..."
                rows={3}
                style={{ marginTop: '8px', resize: 'vertical' }}
              />
            </label>
          </div>
        )}

        {submission.status === 'pending' && (
          <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
            <button
              className="btn"
              onClick={() => onReview(submission.id, true)}
              disabled={loading}
              style={{ backgroundColor: '#28a745' }}
            >
              ✓ Правильно
            </button>
            <button
              className="btn"
              onClick={() => onReview(submission.id, false)}
              disabled={loading}
              style={{ backgroundColor: '#dc3545' }}
            >
              ✗ Неправильно
            </button>
          </div>
        )}

        {submission.status !== 'pending' && (
          <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
            <button
              className="btn"
              onClick={() => onReview(submission.id, !submission.is_correct)}
              disabled={loading}
              style={{ backgroundColor: submission.is_correct ? '#dc3545' : '#28a745' }}
            >
              {submission.is_correct ? '✗ Пометить неправильным' : '✓ Пометить правильным'}
            </button>
            <button className="btn" onClick={onRequestDelete} disabled={loading} style={{ backgroundColor: '#dc3545' }}>
              🗑 Удалить решение
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
