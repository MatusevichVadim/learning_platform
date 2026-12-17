import { ResultsTable } from './ResultsTable'
import { SubmissionReviewModal } from './SubmissionReviewModal'
import type { TeacherResultsState } from './useTeacherResults'
import type { TeacherSubmission } from './types'

type Props = { state: TeacherResultsState }

function uniqueValues(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))]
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

export function ResultsTab({ state }: Props) {
  const s = state

  if (!s.submissionsData && !s.submissionsLoading) {
    return (
      <div className="card">
        <p style={{ color: '#a9b1bb' }}>Загрузка решений...</p>
      </div>
    )
  }

  if (s.submissionsLoading) {
    return (
      <div className="card">
        <p style={{ color: '#a9b1bb' }}>Загрузка...</p>
      </div>
    )
  }

  const serverData = s.submissionsData || { data: [], total: 0, page: 1, page_size: s.pageSize }
  const displayData: TeacherSubmission[] = s.isFilteredMode ? s.filteredSubmissions : serverData.data
  const displayTotal = s.isFilteredMode ? s.filteredSubmissions.length : serverData.total
  const displayPage = s.isFilteredMode ? s.filteredPage : serverData.page
  const displayPageSize = serverData.page_size

  const uniqueClasses = uniqueValues(displayData.map((x) => x.user_class))
  const uniqueLessons = uniqueValues(displayData.map((x) => x.lesson_title))

  const paginatedData = s.isFilteredMode
    ? displayData.slice((displayPage - 1) * displayPageSize, displayPage * displayPageSize)
    : displayData

  const hasFilters = Boolean(
    s.submissionsStatusFilter ||
      s.submissionsClassFilter ||
      s.submissionsLessonFilter ||
      s.submissionsStudentFilter ||
      s.submissionsTaskFilter ||
      s.submissionsSearchQuery
  )

  const onPageChange = (page: number) => {
    if (s.isFilteredMode) s.setFilteredPage(page)
    else s.setSubmissionsPage(page)
  }

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={labelStyle}>Статус:</label>
          <select
            value={s.submissionsStatusFilter}
            onChange={(e) => {
              s.setSubmissionsStatusFilter(e.target.value)
              s.setSubmissionsPage(1)
              s.setFilteredPage(1)
            }}
            className="input"
            style={{ ...selectStyle, minWidth: 160 }}
          >
            <option value="">Все статусы</option>
            <option value="pending">Ожидает проверки</option>
            <option value="completed">Завершено</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={labelStyle}>Класс:</label>
          <select
            value={s.submissionsClassFilter}
            onChange={(e) => {
              s.setSubmissionsClassFilter(e.target.value)
              s.setSubmissionsPage(1)
              s.setFilteredPage(1)
            }}
            className="input"
            style={{ ...selectStyle, minWidth: 120 }}
          >
            <option value="">Все классы</option>
            {uniqueClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={labelStyle}>Урок:</label>
          <select
            value={s.submissionsLessonFilter}
            onChange={(e) => {
              s.setSubmissionsLessonFilter(e.target.value)
              s.setSubmissionsPage(1)
              s.setFilteredPage(1)
            }}
            className="input"
            style={{ ...selectStyle, minWidth: 160 }}
          >
            <option value="">Все уроки</option>
            {uniqueLessons.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <button
            className="btn"
            onClick={s.resetFilters}
            style={{ fontSize: '12px', padding: '6px 12px', backgroundColor: '#3dd179', color: '#092013' }}
          >
            Сбросить
          </button>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 220 }}>
          <label style={labelStyle}>Поиск:</label>
          <input
            type="text"
            value={s.submissionsSearchQuery}
            onChange={(e) => {
              s.setSubmissionsSearchQuery(e.target.value)
              s.setSubmissionsPage(1)
              s.setFilteredPage(1)
            }}
            placeholder="Имя пользователя или номер задания"
            className="input"
            style={{ ...selectStyle, flex: 1, minWidth: 200 }}
          />
        </div>
      </div>

      <ResultsTable
        rows={paginatedData}
        page={displayPage}
        pageSize={displayPageSize}
        total={displayTotal}
        onPageChange={onPageChange}
        onRowClick={s.openSubmission}
      />

      {s.selectedSubmission && (
        <SubmissionReviewModal
          submission={s.selectedSubmission}
          comment={s.submissionComment}
          onCommentChange={s.setSubmissionComment}
          taskDescription={s.submissionTaskDescription}
          taskKind={s.submissionTaskKind}
          copiedCode={s.copiedCode}
          reviewLoading={s.reviewLoading}
          onCopyCode={s.copyCode}
          onClose={s.closeSubmission}
          onReview={s.reviewSubmission}
        />
      )}
    </div>
  )
}
