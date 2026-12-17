import { useEffect, useRef, useState } from 'react'
import {
  getLesson,
  getTaskSubmission,
  lessonStatus,
  listTasks,
  submitCode,
  submitQuiz,
  type SubmitResponse,
} from '../../api'
import type { ReviewNotice } from '../../components/ReviewToast'
import type { LessonInfo, SubmissionDetails, Task, TestResult } from './types'

const MAX_QUIZ_ATTEMPTS = 3
const POLL_INTERVAL_MS = 3000

function currentUserId(): string {
  try {
    const raw = localStorage.getItem('user')
    if (!raw) return 'guest'
    const parsed = JSON.parse(raw)
    return parsed?.id != null ? String(parsed.id) : 'guest'
  } catch {
    return 'guest'
  }
}

function toStatusMap(s: Record<string, unknown>): Record<number, boolean | null> {
  const result: Record<number, boolean | null> = {}
  Object.entries(s).forEach(([key, value]) => {
    result[Number(key)] = value as boolean | null
  })
  return result
}

/**
 * Состояние урока: задания, ответы, статусы, счётчики попыток и опрос
 * проверки решений. Вся работа с API и localStorage сосредоточена здесь.
 */
export function useLessonProgress(lessonId: string | undefined) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [status, setStatus] = useState<Record<number, boolean | null>>({})
  const [shuffledOpts, setShuffledOpts] = useState<Record<number, string[]>>({})
  const [quizAttempts, setQuizAttempts] = useState<Record<number, number>>({})
  const [detailedResults, setDetailedResults] = useState<Record<number, TestResult[] | undefined>>({})
  const [submissionDetails, setSubmissionDetails] = useState<Record<number, SubmissionDetails | null>>({})
  const [hasPendingSubmissions, setHasPendingSubmissions] = useState(false)
  const [lessonInfo, setLessonInfo] = useState<LessonInfo | null>(null)
  const [additionalInfo, setAdditionalInfo] = useState('')
  // Достижения показываются ровно в момент выдачи — по ответу сервера.
  const [rewardNotice, setRewardNotice] = useState<ReviewNotice | null>(null)

  const userId = currentUserId()
  const lastLessonIdRef = useRef<string | undefined>(undefined)
  const [activeIdx, setActiveIdx] = useState(0)

  function quizAttemptKey(taskId: number) {
    return `quiz_attempts_${userId}_${lessonId}_${taskId}`
  }

  function setActiveTaskIndex(idx: number) {
    setActiveIdx(idx)
    if (!lessonId) return
    try {
      localStorage.setItem(`active_task_${userId}_${lessonId}`, String(idx))
    } catch {
      // приватный режим браузера может запрещать запись
    }
  }

  async function fetchSubmissionDetails(taskList: Task[]) {
    const details: Record<number, SubmissionDetails | null> = {}
    let hasPending = false

    for (const task of taskList) {
      try {
        const submission = await getTaskSubmission(task.id)
        details[task.id] = submission
        if (submission?.status === 'pending') hasPending = true

        // Счётчик попыток берём с сервера: localStorage мог отстать после перезагрузки.
        if (submission && submission.incorrect_attempts !== undefined) {
          const stored = localStorage.getItem(quizAttemptKey(task.id))
          const localCount = stored ? Number(stored) : 0
          if (submission.incorrect_attempts > localCount) {
            localStorage.setItem(quizAttemptKey(task.id), String(submission.incorrect_attempts))
          }
        }
      } catch {
        details[task.id] = null
      }
    }

    setSubmissionDetails(details)
    setHasPendingSubmissions(hasPending)
    return details
  }

  async function syncAttemptsFromServer(taskId: number) {
    try {
      const submission = await getTaskSubmission(taskId)
      setSubmissionDetails((prev) => ({ ...prev, [taskId]: submission }))
      if (submission && submission.incorrect_attempts !== undefined) {
        setQuizAttempts((prev) => {
          localStorage.setItem(quizAttemptKey(taskId), String(submission.incorrect_attempts))
          return { ...prev, [taskId]: submission.incorrect_attempts as number }
        })
      }
    } catch {
      // нет сети — оставляем локальный счётчик
    }
  }

  function applySubmitResult(res: SubmitResponse | null | undefined) {
    if (!res) return
    if (res.streak !== undefined) {
      // Чип серии живёт рядом с кнопкой профиля; просим его обновиться.
      window.dispatchEvent(new Event('streak-updated'))
    }
    const unlocked = res.achievements_unlocked || []
    if (unlocked.length > 0) {
      setRewardNotice({ kind: 'achievement', items: unlocked })
    }
  }

  // Первичная загрузка урока: задания, статусы, попытки, доп. информация.
  useEffect(() => {
    const id = Number(lessonId)
    if (!id) return

    getLesson(id).then(setLessonInfo)

    listTasks(id).then(async (taskList) => {
      setTasks(taskList)
      await fetchSubmissionDetails(taskList)

      const attempts: Record<number, number> = {}
      taskList.forEach((task) => {
        const stored = localStorage.getItem(quizAttemptKey(task.id))
        attempts[task.id] = stored ? Number(stored) : 0
      })
      setQuizAttempts(attempts)
    })

    lessonStatus(id).then((s) => setStatus(toStatusMap(s)))

    fetch(`/api/lessons/${id}/additional-info`)
      .then((res) => res.json())
      .then((data) => setAdditionalInfo(data.additional_info))
      .catch((error) => console.error('Failed to fetch additional info:', error))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId])

  // Восстановление позиции в уроке при перезагрузке / переходе в другой урок.
  useEffect(() => {
    if (!lessonId) return
    if (lastLessonIdRef.current === lessonId) return
    lastLessonIdRef.current = lessonId
    try {
      const stored = localStorage.getItem(`active_task_${userId}_${lessonId}`)
      if (stored !== null) {
        const parsed = Number(stored)
        if (!Number.isNaN(parsed) && parsed >= 0) {
          setActiveIdx(parsed)
          return
        }
      }
    } catch {
      // ignore storage errors
    }
    setActiveIdx(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, userId])

  // Отправленный код возвращаем в редактор, чтобы он пережил перезагрузку.
  useEffect(() => {
    setAnswers((prev) => {
      let changed = false
      const next = { ...prev }
      for (const task of tasks) {
        const submittedCode = submissionDetails[task.id]?.code
        if (task.kind === 'code' && submittedCode && !prev[task.id]) {
          next[task.id] = submittedCode
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [tasks, submissionDetails])

  // Индекс активного задания не должен выйти за границы списка.
  useEffect(() => {
    if (tasks.length === 0) return
    if (activeIdx < 0 || activeIdx >= tasks.length) {
      setActiveTaskIndex(Math.max(0, Math.min(activeIdx, tasks.length - 1)))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks.length])

  useEffect(() => {
    if (!hasPendingSubmissions || tasks.length === 0) return

    const pollInterval = setInterval(async () => {
      try {
        const details = await fetchSubmissionDetails(tasks)

        const statusChanged = tasks.some(
          (task) =>
            submissionDetails[task.id]?.status === 'pending' && details[task.id]?.status === 'completed'
        )
        if (!statusChanged) return

        const id = Number(lessonId)
        if (!id) return
        const s = await lessonStatus(id)
        setStatus(toStatusMap(s))

        // После проверки переходим к следующему заданию, если текущее решено.
        for (const task of tasks) {
          if (s[task.id] === true) {
            const index = tasks.findIndex((t) => t.id === task.id)
            if (index !== -1 && index < tasks.length - 1) {
              setActiveTaskIndex(index + 1)
              break
            }
          }
        }
      } catch (error) {
        console.error('Error polling for submission updates:', error)
      }
    }, POLL_INTERVAL_MS)

    return () => clearInterval(pollInterval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPendingSubmissions, tasks, submissionDetails, lessonId])

  function isCodeReadOnly(task: Task): boolean {
    const detail = submissionDetails[task.id]
    if (!detail) return false
    return detail.status === 'completed' && detail.is_correct === true
  }

  function isCodeSubmitDisabled(task: Task): boolean {
    const detail = submissionDetails[task.id]
    if (!detail) return false
    if (detail.status === 'pending') return true
    if (detail.status === 'completed' && detail.is_correct === true) return true
    return false
  }

  async function onSubmit(task: Task, quizAnswer?: string) {
    const id = Number(lessonId)

    // Варианты перемешиваются только после неверного ответа.
    if (task.kind === 'quiz' && task.test_spec && id) {
      try {
        const s = await lessonStatus(id)
        if (!s[task.id]) {
          const spec = JSON.parse(task.test_spec)
          const opts: string[] = spec.options || []
          const shuffled = opts
            .map((_, i) => i)
            .sort(() => Math.random() - 0.5)
            .map((i) => opts[i])
          setTimeout(() => {
            setShuffledOpts((prev) => ({ ...prev, [task.id]: shuffled }))
          }, 600)
        }
      } catch {
        // некорректный test_spec — оставляем порядок как есть
      }
    }

    const value = quizAnswer !== undefined ? quizAnswer : answers[task.id] || ''

    if (task.kind === 'quiz') {
      // Лимит попыток: берём максимум из локального и серверного счётчиков.
      const detail = submissionDetails[task.id]
      const serverIncorrect = detail?.incorrect_attempts
      const localIncorrect = quizAttempts[task.id] || 0
      const effectiveIncorrect =
        serverIncorrect !== undefined ? Math.max(serverIncorrect, localIncorrect) : localIncorrect
      if (effectiveIncorrect >= MAX_QUIZ_ATTEMPTS && status[task.id] !== true) {
        alert('Для этого задания исчерпан лимит из 3 попыток.')
        return
      }

      try {
        const res = await submitQuiz(task.id, value)
        applySubmitResult(res)
        setDetailedResults((prev) => ({ ...prev, [task.id]: undefined }))
        await syncAttemptsFromServer(task.id)
      } catch (error: any) {
        alert(error?.response?.data?.detail || 'Не удалось отправить ответ')
        // Сервер мог отклонить отправку из-за лимита — подтягиваем счётчик.
        if (error?.response?.status === 400) await syncAttemptsFromServer(task.id)
        return
      }
    } else {
      try {
        const res = await submitCode(task.id, value)
        applySubmitResult(res)
        if (res && res.result && Array.isArray(res.result.results)) {
          setDetailedResults((prev) => ({ ...prev, [task.id]: res.result.results }))
          if (res.failed_test_index) {
            alert(`Тест №${res.failed_test_index} не прошел`)
          }
        } else {
          setDetailedResults((prev) => ({ ...prev, [task.id]: undefined }))
        }
      } catch (error: any) {
        alert(error?.response?.data?.detail || 'Не удалось отправить решение')
        if (error?.response?.status === 400) await syncAttemptsFromServer(task.id)
        return
      }
    }

    if (!id) return
    const s = await lessonStatus(id)
    setStatus(toStatusMap(s))

    if (s[task.id] === true) {
      const index = tasks.findIndex((t) => t.id === task.id)
      if (index !== -1 && index < tasks.length - 1) setActiveTaskIndex(index + 1)
    }

    if (s[task.id] === false) {
      setAnswers((a) => ({ ...a, [task.id]: '' }))
      if (task.kind === 'quiz') {
        setQuizAttempts((prev) => {
          const next = { ...prev, [task.id]: (prev[task.id] || 0) + 1 }
          localStorage.setItem(quizAttemptKey(task.id), String(next[task.id]))
          if (next[task.id] >= MAX_QUIZ_ATTEMPTS) {
            const index = tasks.findIndex((t) => t.id === task.id)
            if (index !== -1 && index < tasks.length - 1) setActiveTaskIndex(index + 1)
          }
          return next
        })
      }
    }

    try {
      const submission = await getTaskSubmission(task.id)
      setSubmissionDetails((prev) => ({ ...prev, [task.id]: submission }))
    } catch (error) {
      console.error('Failed to fetch submission details:', error)
    }
  }

  function setAnswer(taskId: number, value: string) {
    setAnswers((prev) => ({ ...prev, [taskId]: value }))
  }

  return {
    tasks,
    answers,
    setAnswer,
    status,
    shuffledOpts,
    quizAttempts,
    detailedResults,
    submissionDetails,
    lessonInfo,
    additionalInfo,
    activeIdx,
    setActiveTaskIndex,
    isCodeReadOnly,
    isCodeSubmitDisabled,
    rewardNotice,
    dismissRewardNotice: () => setRewardNotice(null),
    onSubmit,
  }
}

export type LessonProgressState = ReturnType<typeof useLessonProgress>
