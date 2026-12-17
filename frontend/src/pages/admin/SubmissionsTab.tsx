import { useNavigate } from 'react-router-dom'
import { ReviewToast } from '../../components/ReviewToast'
import { DeleteSubmissionDialog } from './submissions/DeleteSubmissionDialog'
import { SubmissionModal } from './submissions/SubmissionModal'
import { SubmissionsFilters } from './submissions/SubmissionsFilters'
import { SubmissionsTable } from './submissions/SubmissionsTable'
import { useSubmissionsPage } from './submissions/useSubmissionsPage'

export default function SubmissionsTab() {
  const navigate = useNavigate()
  const state = useSubmissionsPage()

  return (
    <div>
      <SubmissionsFilters
        status={state.statusFilter}
        userClass={state.classFilter}
        lesson={state.lessonFilter}
        search={state.searchQuery}
        classes={state.allClasses}
        lessons={state.allLessons}
        showReset={state.hasFilters}
        onStatusChange={state.setStatusFilter}
        onClassChange={state.setClassFilter}
        onLessonChange={state.setLessonFilter}
        onSearchChange={state.setSearchQuery}
        onReset={state.resetFilters}
      />

      {state.loadError && (
        <div
          style={{
            marginBottom: 12,
            padding: '10px 14px',
            borderRadius: 6,
            backgroundColor: '#3d1d24',
            border: '1px solid #dc3545',
            color: '#ffb3bd',
            fontSize: '13px',
          }}
        >
          {state.loadError}
        </div>
      )}

      <SubmissionsTable
        rows={state.submissions}
        page={state.page}
        pageSize={state.pageSize}
        total={state.total || 0}
        onPageChange={state.setPage}
        onRowClick={state.openSubmission}
        onUserClick={(userName) => navigate(`/admin/user/${encodeURIComponent(userName)}/submissions`)}
      />

      {state.showModal && state.selectedSubmission && (
        <SubmissionModal
          submission={state.selectedSubmission}
          comment={state.comment}
          onCommentChange={state.setComment}
          taskDescription={state.taskDescription}
          taskKind={state.taskKind}
          copiedCode={state.copiedCode}
          loading={state.loading}
          onCopyCode={state.copyCode}
          onClose={state.closeSubmission}
          onReview={state.reviewSubmission}
          onRequestDelete={() => state.setShowDeleteConfirm(true)}
        />
      )}

      {state.showDeleteConfirm && state.selectedSubmission && (
        <DeleteSubmissionDialog
          loading={state.loading}
          onCancel={() => state.setShowDeleteConfirm(false)}
          onConfirm={async () => {
            const submission = state.selectedSubmission
            if (!submission) return
            await state.deleteSubmission(submission.id)
            state.setShowDeleteConfirm(false)
          }}
        />
      )}

      {state.notice && <ReviewToast notice={state.notice} onClose={state.dismissNotice} />}
    </div>
  )
}
