import { useEffect, useRef, useState } from 'react'
import { teacherGetSubmissions, teacherGetTask, teacherReviewSubmission } from '../../api'
import type { SubmissionsPageData, TeacherSubmission } from './types'

type Options = {
  activeTab: 'lessons' | 'results' | 'management'
  setMessage: (message: string) => void
  showToast: (message: string) => void
}

const PAGE_SIZE = 50

/**
 * Вкладка «Результаты»: серверная пагинация без фильтров и клиентская
 * фильтрация, когда фильтр выбран (данные забираются одним запросом).
 */
export function useTeacherResults({ activeTab, setMessage, showToast }: Options) {
  const [submissionsData, setSubmissionsData] = useState<SubmissionsPageData | null>(null)
  const [submissionsLoading, setSubmissionsLoading] = useState(false)
  const [submissionsPage, setSubmissionsPage] = useState(1)

  const [submissionsClassFilter, setSubmissionsClassFilter] = useState('')
  const [submissionsStudentFilter, setSubmissionsStudentFilter] = useState('')
  const [submissionsLessonFilter, setSubmissionsLessonFilter] = useState('')
  const [submissionsTaskFilter, setSubmissionsTaskFilter] = useState('')
  const [submissionsStatusFilter, setSubmissionsStatusFilter] = useState('')
  const [submissionsSearchQuery, setSubmissionsSearchQuery] = useState('')
  const [submissionsSortBy, setSubmissionsSortBy] = useState('created_at')
  const [submissionsOrder, setSubmissionsOrder] = useState<'asc' | 'desc'>('desc')

  const [selectedSubmission, setSelectedSubmission] = useState<TeacherSubmission | null>(null)
  const [submissionComment, setSubmissionComment] = useState('')
  const [submissionTaskDescription, setSubmissionTaskDescription] = useState('')
  const [submissionTaskKind, setSubmissionTaskKind] = useState('')
  const [reviewLoading, setReviewLoading] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Клиентская фильтрация: в этом режиме все данные уже загружены.
  const [filteredSubmissions, setFilteredSubmissions] = useState<TeacherSubmission[]>([])
  const [filteredPage, setFilteredPage] = useState(1)
  const [isFilteredMode, setIsFilteredMode] = useState(false)

  async function loadSubmissions() {
    setSubmissionsLoading(true)
    try {
      const data = await teacherGetSubmissions({
        class_filter: submissionsClassFilter,
        student_filter: submissionsStudentFilter,
        lesson_filter: submissionsLessonFilter,
        task_filter: submissionsTaskFilter,
        status_filter: submissionsStatusFilter,
        page: submissionsPage,
        page_size: PAGE_SIZE,
        sort_by: submissionsSortBy,
        order: submissionsOrder,
      })
      setSubmissionsData(data)
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки решений')
    } finally {
      setSubmissionsLoading(false)
    }
  }

  async function loadFilteredSubmissions() {
    setSubmissionsLoading(true)
    try {
      const data = await teacherGetSubmissions({
        class_filter: submissionsClassFilter,
        student_filter: submissionsStudentFilter,
        lesson_filter: submissionsLessonFilter,
        task_filter: submissionsTaskFilter,
        status_filter: submissionsStatusFilter,
        page: 1,
        page_size: 100000,
        sort_by: submissionsSortBy,
        order: submissionsOrder,
      })
      const filtered = data.data.filter((s) => {
        if (submissionsStatusFilter && s.status !== submissionsStatusFilter) return false
        if (submissionsClassFilter && s.user_class !== submissionsClassFilter) return false
        if (submissionsLessonFilter && s.lesson_title !== submissionsLessonFilter) return false
        if (submissionsTaskFilter && s.task_title !== submissionsTaskFilter) return false
        if (
          submissionsStudentFilter &&
          !(
            s.username?.toLowerCase().includes(submissionsStudentFilter.toLowerCase()) ||
            s.full_name?.toLowerCase().includes(submissionsStudentFilter.toLowerCase())
          )
        ) {
          return false
        }
        if (submissionsSearchQuery.trim()) {
          const q = submissionsSearchQuery.trim().toLowerCase()
          if (s.username?.toLowerCase().includes(q)) return true
          if (s.full_name?.toLowerCase().includes(q)) return true
          if (String(s.id).includes(q)) return true
          return false
        }
        return true
      })
      setFilteredSubmissions(filtered)
      setIsFilteredMode(true)
      setFilteredPage(1)
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки решений')
    } finally {
      setSubmissionsLoading(false)
    }
  }

  // Любой фильтр переводит вкладку в клиентский режим, иначе — серверный.
  useEffect(() => {
    if (activeTab !== 'results') return
    const hasFilters =
      submissionsClassFilter ||
      submissionsStudentFilter ||
      submissionsLessonFilter ||
      submissionsTaskFilter ||
      submissionsStatusFilter ||
      submissionsSearchQuery
    if (hasFilters) {
      loadFilteredSubmissions()
    } else {
      setIsFilteredMode(false)
      loadSubmissions()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeTab,
    submissionsClassFilter,
    submissionsStudentFilter,
    submissionsLessonFilter,
    submissionsTaskFilter,
    submissionsStatusFilter,
    submissionsSearchQuery,
    submissionsSortBy,
    submissionsOrder,
  ])

  // Постраничный листинг работает только вне режима фильтрации.
  useEffect(() => {
    if (activeTab === 'results' && !isFilteredMode) {
      loadSubmissions()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, submissionsPage, isFilteredMode])

  useEffect(() => {
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    }
  }, [])

  function resetFilters() {
    setSubmissionsClassFilter('')
    setSubmissionsStudentFilter('')
    setSubmissionsLessonFilter('')
    setSubmissionsTaskFilter('')
    setSubmissionsStatusFilter('')
    setSubmissionsSearchQuery('')
    setFilteredPage(1)
    setSubmissionsPage(1)
  }

  async function openSubmission(submission: TeacherSubmission) {
    setSelectedSubmission(submission)
    setSubmissionComment('')
    setSubmissionTaskDescription('')
    setSubmissionTaskKind('')
    try {
      const taskData = await teacherGetTask(submission.task_id)
      setSubmissionTaskDescription(taskData.description || 'Описание не найдено')
      if (taskData.kind) setSubmissionTaskKind(taskData.kind)
    } catch (error) {
      console.error('Failed to fetch task description:', error)
      setSubmissionTaskDescription(`Задание: ${submission.task_title}`)
    }
  }

  function closeSubmission() {
    setSelectedSubmission(null)
  }

  async function copyCode(code: string) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = code
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        textArea.style.top = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        document.body.removeChild(textArea)
      }
      setCopiedCode(true)
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopiedCode(false), 2000)
    } catch (error) {
      console.error('Failed to copy code:', error)
    }
  }

  async function reviewSubmission(isCorrect: boolean) {
    if (!selectedSubmission) return
    setReviewLoading(true)
    try {
      const result = await teacherReviewSubmission(selectedSubmission.id, {
        is_correct: isCorrect,
        comment: submissionComment,
      })
      const unlocked: Array<{ name: string }> = result?.achievements_unlocked || []
      const patch = (s: TeacherSubmission) =>
        s.id === selectedSubmission.id ? { ...s, is_correct: isCorrect, status: 'completed' } : s

      setSubmissionsData((prev) =>
        prev ? { ...prev, data: prev.data.map(patch) } : prev
      )
      if (isFilteredMode) {
        setFilteredSubmissions((prev) => prev.map(patch))
      }
      setSelectedSubmission(null)
      setSubmissionComment('')
      setSubmissionTaskDescription('')
      setSubmissionTaskKind('')
      const names = unlocked.map((item) => item.name).join(', ')
      showToast(
        isCorrect
          ? unlocked.length > 0
            ? `Решение зачтено · достижение: ${names}`
            : 'Решение отмечено как правильное'
          : 'Решение отмечено как неправильное',
      )
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка при проверке решения')
    } finally {
      setReviewLoading(false)
    }
  }

  return {
    submissionsData,
    submissionsLoading,
    submissionsPage,
    setSubmissionsPage,
    pageSize: PAGE_SIZE,
    submissionsClassFilter,
    setSubmissionsClassFilter,
    submissionsStudentFilter,
    setSubmissionsStudentFilter,
    submissionsLessonFilter,
    setSubmissionsLessonFilter,
    submissionsTaskFilter,
    setSubmissionsTaskFilter,
    submissionsStatusFilter,
    setSubmissionsStatusFilter,
    submissionsSearchQuery,
    setSubmissionsSearchQuery,
    selectedSubmission,
    submissionComment,
    setSubmissionComment,
    submissionTaskDescription,
    submissionTaskKind,
    reviewLoading,
    copiedCode,
    filteredSubmissions,
    filteredPage,
    setFilteredPage,
    isFilteredMode,
    resetFilters,
    openSubmission,
    closeSubmission,
    copyCode,
    reviewSubmission,
  }
}

export type TeacherResultsState = ReturnType<typeof useTeacherResults>
