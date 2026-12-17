import type { Submission } from './types'

type Props = {
  submission: Submission
  taskDescription: string
  comment: string
  loading: boolean
  copiedCode: boolean
  onCommentChange: (value: string) => void
  onCopyCode: (code: string) => void
  onReview: (submissionId: number, isCorrect: boolean) => void
  onClose: () => void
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

const paneStyle = {
  backgroundColor: '#151c2c',
  border: '1px solid #243049',
  borderRadius: '14px',
  padding: '20px',
  maxWidth: '800px',
  width: '90%',
  maxHeight: '80vh',
  overflow: 'auto',
} as const

const preStyle = {
  backgroundColor: '#111a2b',
  border: '1px solid #243049',
  borderRadius: '10px',
  padding: '12px',
  color: '#e6edf3',
  fontFamily: 'monospace',
  whiteSpace: 'pre-wrap',
  maxHeight: '300px',
  overflow: 'auto',
} as const

/** Модалка проверки решения: условие, код, комментарий и вердикт. */
export function ReviewSubmissionModal({
  submission,
  taskDescription,
  comment,
  loading,
  copiedCode,
  onCommentChange,
  onCopyCode,
  onReview,
  onClose,
}: Props) {
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={paneStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, color: '#e6edf3' }}>Проверка решения: {submission.user_name}</h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#a9b1bb', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
          >
            ×
          </button>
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

        <h4 style={{ color: '#e6edf3', marginBottom: '8px' }}>Код решения:</h4>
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
          <pre style={preStyle}>{submission.code}</pre>
        </div>

        <div style={{ marginTop: '16px' }}>
          <label>
            <strong style={{ color: '#e6edf3' }}>Комментарий (необязательно):</strong>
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

        <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
          <button className="btn" onClick={() => onReview(submission.id, true)} disabled={loading} style={{ backgroundColor: '#28a745' }}>
            ✓ Правильно
          </button>
          <button className="btn" onClick={() => onReview(submission.id, false)} disabled={loading} style={{ backgroundColor: '#dc3545' }}>
            ✗ Неправильно
          </button>
        </div>
      </div>
    </div>
  )
}
