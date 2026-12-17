import { ReviewToast } from '../../components/ReviewToast'
import { ReviewSubmissionModal } from './userSubmissions/ReviewSubmissionModal'
import { UserSubmissionsTable } from './userSubmissions/UserSubmissionsTable'
import { useUserSubmissions } from './userSubmissions/useUserSubmissions'

export default function UserSubmissions() {
  const s = useUserSubmissions()
  const pages = s.total ? Math.ceil(s.total / s.pageSize) : 0

  return (
    <div className="container">
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3>Результаты пользователя: {decodeURIComponent(s.userName || '')}</h3>
          <button className="btn" onClick={s.goBack} style={{ backgroundColor: '#6c757d' }}>
            {s.isAdmin ? '← Назад к админ панели' : '← Назад в кабинет'}
          </button>
        </div>

        <UserSubmissionsTable
          submissions={s.submissions}
          onOpenLesson={s.openLesson}
          onViewSolution={s.openSolution}
        />

        <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn"
            style={{ backgroundColor: '#007bff', color: 'white' }}
            disabled={s.page <= 1}
            onClick={() => s.setPage((p) => Math.max(1, p - 1))}
          >
            пред
          </button>
          {pages > 0 &&
            Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                className="btn"
                style={{ backgroundColor: p === s.page ? '#0056b3' : '#007bff', color: 'white' }}
                onClick={() => s.setPage(p)}
              >
                {p}
              </button>
            ))}
          <button
            className="btn"
            style={{ backgroundColor: '#007bff', color: 'white' }}
            disabled={pages > 0 ? s.page >= pages : false}
            onClick={() => s.setPage((p) => p + 1)}
          >
            след
          </button>
        </div>
      </div>

      {s.selectedSubmission && (
        <ReviewSubmissionModal
          submission={s.selectedSubmission}
          taskDescription={s.taskDescription}
          comment={s.comment}
          loading={s.loading}
          copiedCode={s.copiedCode}
          onCommentChange={s.setComment}
          onCopyCode={s.copyCodeToClipboard}
          onReview={s.reviewSubmission}
          onClose={s.closeSolution}
        />
      )}

      {s.notice && <ReviewToast notice={s.notice} onClose={s.dismissNotice} />}
    </div>
  )
}
