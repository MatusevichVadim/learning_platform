import { useEffect, useState } from 'react'
import axios from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { authHeaders } from '../../../api'
import { buildReviewNotice, type ReviewNotice } from '../../../components/ReviewToast'
import type { Submission } from './types'

/**
 * Решения одного ученика: страница, загрузка списка, просмотр и проверка
 * решения. Доступ — только админ или сам ученик (иначе редирект на свою карточку).
 */
export function useUserSubmissions() {
  const { userName } = useParams<{ userName: string }>()
  const navigate = useNavigate()
  const me = JSON.parse(localStorage.getItem('user') || '{}')
  const isAdmin = me?.role === 'admin'
  const myName = me?.username

  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState<number | null>(null)
  const [pageSize, setPageSize] = useState(50)
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [comment, setComment] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  // Итог проверки: изменение рейтинга и новые достижения ученика.
  const [notice, setNotice] = useState<ReviewNotice | null>(null)

  // Non-admin users may only view their own card.
  useEffect(() => {
    if (!isAdmin) {
      const target = decodeURIComponent(userName || '')
      if (!myName || target !== myName) {
        navigate(myName ? `/admin/user/${encodeURIComponent(myName)}/submissions` : '/profile', { replace: true })
      }
    }
  }, [userName, isAdmin, myName, navigate])

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, userName])

  async function refresh() {
    if (!userName) return
    const res = await axios.get('/api/admin/submissions', {
      headers: authHeaders(),
      params: { user_name: decodeURIComponent(userName), page, page_size: pageSize },
    })
    setSubmissions(res.data.data)
    setTotal(res.data.total)
    setPageSize(res.data.page_size)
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
      // Update the submission status locally
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, status: 'completed', is_correct: isCorrect } : s))
      )
      setSelectedSubmission(null)
      setComment('')
    } catch (error) {
      console.error('Failed to review submission:', error)
      alert('Ошибка при проверке решения')
    } finally {
      setLoading(false)
    }
  }

  async function openSolution(submission: Submission) {
    setSelectedSubmission(submission)
    setComment('')
    setTaskDescription('')
    try {
      const res = await axios.get(`/api/admin/tasks/${submission.task_id}`, { headers: authHeaders() })
      const taskData = res.data
      setTaskDescription(taskData.description || 'Описание не найдено')
      if (taskData.title) {
        setSelectedSubmission({ ...submission, task_title: taskData.title })
      }
    } catch (error) {
      console.error('Failed to fetch task description:', error)
      setTaskDescription(`Название задачи: ${submission.task_title}`)
    }
  }

  function closeSolution() {
    setSelectedSubmission(null)
    setComment('')
  }

  async function copyCodeToClipboard(code: string) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code)
      } else {
        // Fallback for older browsers or non-secure contexts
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

  function goBack() {
    navigate(isAdmin ? '/admin' : '/profile')
  }

  function openLesson(lessonId: number) {
    navigate(`/lesson/${lessonId}`)
  }

  return {
    userName,
    isAdmin,
    submissions,
    page,
    setPage,
    total,
    pageSize,
    selectedSubmission,
    comment,
    setComment,
    taskDescription,
    loading,
    copiedCode,
    reviewSubmission,
    openSolution,
    closeSolution,
    copyCodeToClipboard,
    goBack,
    openLesson,
    notice,
    dismissNotice: () => setNotice(null),
  }
}

export type UserSubmissionsState = ReturnType<typeof useUserSubmissions>
