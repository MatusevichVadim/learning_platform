import { useEffect, useState } from 'react'
import axios from 'axios'
import { authHeaders } from '../../../api'
import { buildReviewNotice, type ReviewNotice } from '../../../components/ReviewToast'
import type { LessonOption, Submission } from './types'

const STORAGE_KEYS = {
  status: 'admin_sub_status',
  userClass: 'admin_sub_class',
  lesson: 'admin_sub_lesson',
  search: 'admin_sub_search',
}

function describeError(error: unknown): string {
  const status = (error as any)?.response?.status
  const detail = (error as any)?.response?.data?.detail
  return (
    `Не удалось загрузить данные${status ? ` (HTTP ${status})` : ''}` +
    (detail ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : '')
  )
}

/**
 * Состояние страницы «Отправки»: серверные фильтры, пагинация, просмотр и
 * проверка решения. Всё общение с API живёт здесь, компоненты — только вид.
 */
export function useSubmissionsPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [page, setPage] = useState(1)
  const [pageSize] = useState(50)
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [comment, setComment] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [taskKind, setTaskKind] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  // Итог проверки: что стало с рейтингом и не «дожало» ли решение серию.
  const [notice, setNotice] = useState<ReviewNotice | null>(null)

  // Фильтры живут в localStorage, чтобы переживать перезагрузку страницы.
  const [statusFilter, setStatusFilter] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.status) || ''
  )
  const [classFilter, setClassFilter] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.userClass) || ''
  )
  const [lessonFilter, setLessonFilter] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.lesson) || ''
  )
  const [searchQuery, setSearchQuery] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.search) || ''
  )
  const [debouncedSearch, setDebouncedSearch] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.search) || ''
  )

  const [allClasses, setAllClasses] = useState<string[]>([])
  const [allLessons, setAllLessons] = useState<LessonOption[]>([])

  // Debounce свободного поиска: запрос на каждое нажатие не нужен.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Любое изменение фильтра возвращает на первую страницу.
  useEffect(() => {
    setPage(1)
  }, [statusFilter, classFilter, lessonFilter, debouncedSearch])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.status, statusFilter)
  }, [statusFilter])
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.userClass, classFilter)
  }, [classFilter])
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.lesson, lessonFilter)
  }, [lessonFilter])
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.search, searchQuery)
  }, [searchQuery])

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, statusFilter, classFilter, lessonFilter, debouncedSearch])

  // Справочники для фильтров: только те классы и уроки, где есть отправки.
  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get('/api/admin/submissions/filter-options', { headers: authHeaders() })
        setAllClasses((res.data?.classes || []).filter(Boolean))
        setAllLessons(res.data?.lessons || [])
      } catch (error) {
        console.error('Failed to load filter options:', error)
        setLoadError('Не удалось загрузить списки фильтров')
      }
    })()
  }, [])

  async function refresh() {
    setLoading(true)
    try {
      const res = await axios.get('/api/admin/submissions', {
        headers: authHeaders(),
        params: {
          page,
          page_size: pageSize,
          status: statusFilter,
          user_class: classFilter,
          lesson_id: lessonFilter,
          search: debouncedSearch,
        },
      })
      setSubmissions(res.data.data || [])
      setTotal(res.data.total || 0)
      setLoadError('')
    } catch (error) {
      setLoadError(describeError(error))
      console.error('Failed to load submissions:', error)
    } finally {
      setLoading(false)
    }
  }

  function resetFilters() {
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key))
    setStatusFilter('')
    setClassFilter('')
    setLessonFilter('')
    setSearchQuery('')
    setPage(1)
  }

  async function reviewSubmission(submissionId: number, isCorrect: boolean) {
    setLoading(true)
    try {
      const res = await axios.post(
        `/api/admin/submissions/${submissionId}/review`,
        { is_correct: isCorrect, comment },
        { headers: authHeaders() }
      )
      setNotice(buildReviewNotice(res.data || {}, isCorrect, selectedSubmission?.user_name))
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, status: 'completed', is_correct: isCorrect } : s))
      )
      setShowModal(false)
      setSelectedSubmission(null)
      setComment('')
    } catch (error) {
      console.error('Failed to review submission:', error)
      alert('Ошибка при проверке решения')
    } finally {
      setLoading(false)
    }
  }

  async function deleteSubmission(submissionId: number) {
    setLoading(true)
    try {
      await axios.delete(`/api/admin/submissions/${submissionId}`, { headers: authHeaders() })
      setSubmissions((prev) => prev.filter((s) => s.id !== submissionId))
      setSelectedSubmission(null)
      refresh()
    } catch (error) {
      console.error('Failed to delete submission:', error)
      alert('Ошибка при удалении решения')
    } finally {
      setLoading(false)
    }
  }

  async function openSubmission(submission: Submission) {
    setSelectedSubmission(submission)
    setComment('')
    setTaskDescription('')
    setTaskKind('')
    setCopiedCode(false)

    try {
      const res = await axios.get(`/api/admin/tasks/${submission.task_id}`, { headers: authHeaders() })
      const taskData = res.data
      setTaskDescription(taskData.description || 'Описание не найдено')
      if (taskData.title) {
        setSelectedSubmission({ ...submission, task_title: taskData.title })
      }
      if (taskData.kind) {
        setTaskKind(taskData.kind)
      }
    } catch (error) {
      console.error('Failed to fetch task description:', error)
      setTaskDescription(`Название задачи: ${submission.task_title}`)
    }

    setShowModal(true)
  }

  function closeSubmission() {
    setShowModal(false)
    setSelectedSubmission(null)
  }

  async function copyCode(code: string) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code)
      } else {
        // Fallback для старых браузеров и небезопасного контекста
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
      setTimeout(() => setCopiedCode(false), 2000)
    } catch (error) {
      console.error('Failed to copy code:', error)
    }
  }

  const hasFilters = Boolean(statusFilter || classFilter || lessonFilter || searchQuery)

  return {
    submissions,
    page,
    setPage,
    pageSize,
    total,
    loading,
    loadError,
    statusFilter,
    setStatusFilter,
    classFilter,
    setClassFilter,
    lessonFilter,
    setLessonFilter,
    searchQuery,
    setSearchQuery,
    allClasses,
    allLessons,
    hasFilters,
    resetFilters,
    showModal,
    selectedSubmission,
    comment,
    setComment,
    taskDescription,
    taskKind,
    copiedCode,
    copyCode,
    openSubmission,
    closeSubmission,
    reviewSubmission,
    deleteSubmission,
    showDeleteConfirm,
    setShowDeleteConfirm,
    notice,
    dismissNotice: () => setNotice(null),
  }
}

export type SubmissionsPageState = ReturnType<typeof useSubmissionsPage>
