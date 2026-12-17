import { api } from './client'
import type { LanguageRef, LessonRef, SubmitResponse, TaskRef } from './types'

export async function listLanguages() {
  const res = await api.get('/languages')
  return res.data as LanguageRef[]
}

export async function listLessons(language: string) {
  const res = await api.get('/lessons', { params: { language } })
  return res.data as LessonRef[]
}

export async function getLesson(lessonId: number) {
  const res = await api.get(`/lessons/${lessonId}`)
  return res.data as LessonRef
}

export async function listTasks(lessonId: number) {
  const res = await api.get(`/lessons/${lessonId}/tasks`)
  return res.data as TaskRef[]
}

export async function getTask(taskId: number) {
  const res = await api.get(`/tasks/${taskId}`)
  return res.data as TaskRef
}

export async function lessonStatus(lessonId: number) {
  const res = await api.get(`/lessons/${lessonId}/status`)
  return res.data as Record<string, boolean | null>
}

export async function submitQuiz(taskId: number, answer: string) {
  const res = await api.post(`/tasks/${taskId}/submit-quiz`, { answer })
  return res.data as SubmitResponse
}

export async function submitCode(taskId: number, code: string) {
  const res = await api.post(`/tasks/${taskId}/submit-code`, { code })
  return res.data as SubmitResponse
}

export async function getTaskSubmission(taskId: number) {
  const res = await api.get(`/tasks/${taskId}/submission`)
  return res.data
}

export async function leaderboard() {
  const res = await api.get('/leaderboard')
  return res.data as Array<{
    id: number
    username: string
    full_name: string
    rating: number
    rating_bonus: number
    user_class?: string
  }>
}
