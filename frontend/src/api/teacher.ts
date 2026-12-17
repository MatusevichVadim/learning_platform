import { api } from './client'
import type { CardData, LanguageRef } from './types'

export async function teacherGetClasses() {
  const res = await api.get('/teacher/classes')
  return res.data as string[]
}

export async function teacherAssignClass(userClass: string) {
  const res = await api.post('/teacher/classes', { user_class: userClass })
  return res.data
}

export async function teacherUnassignClass(userClass: string) {
  const res = await api.delete(`/teacher/classes/${encodeURIComponent(userClass)}`)
  return res.data
}

export async function teacherListStudents(params?: { search?: string; sort_by?: string; order?: string }) {
  const res = await api.get('/teacher/students', { params })
  return res.data as Array<{
    id: number
    username: string
    full_name?: string
    user_class?: string
    is_active: boolean
    rating?: number
    rating_bonus?: number
  }>
}

export async function teacherCreateStudent(data: { username: string; password: string; full_name?: string; user_class: string }) {
  const res = await api.post('/teacher/students', data)
  return res.data
}

export async function teacherUpdateStudent(studentId: number, data: { full_name?: string; password?: string }) {
  const res = await api.put(`/teacher/students/${studentId}`, data)
  return res.data
}

export async function teacherResetStudentPassword(studentId: number, password: string) {
  const res = await api.put(`/teacher/students/${studentId}/reset-password`, { password })
  return res.data
}

export async function teacherGetStudentCard(studentId: number, params?: { search?: string; sort_by?: string; order?: string }) {
  const res = await api.get(`/teacher/students/${studentId}/card`, { params })
  return res.data as CardData
}

export async function teacherGetStudentLanguages(studentId: number) {
  const res = await api.get(`/teacher/students/${studentId}/languages`)
  return res.data as { user_id: number; language_ids: string[] }
}

export async function teacherSetStudentLanguages(studentId: number, languageIds: string[]) {
  const res = await api.put(`/teacher/students/${studentId}/languages`, { language_ids: languageIds })
  return res.data as { user_id: number; language_ids: string[] }
}

export async function teacherListLanguages() {
  const res = await api.get('/teacher/languages')
  return res.data as LanguageRef[]
}

export async function teacherListLessons(language: string) {
  const res = await api.get('/teacher/lessons', { params: { language } })
  return res.data as Array<{ id: number; title: string; order_index: number }>
}

export async function teacherGetLesson(lessonId: number) {
  const res = await api.get(`/teacher/lessons/${lessonId}`)
  return res.data as { id: number; title: string; order_index: number }
}

export async function teacherListTasks(lessonId: number) {
  const res = await api.get(`/teacher/lessons/${lessonId}/tasks`)
  return res.data as Array<{ id: number; title: string; description: string; kind: string; rating?: number }>
}

export async function teacherLessonStatus(lessonId: number) {
  const res = await api.get(`/teacher/lessons/${lessonId}/status`)
  return res.data as Record<string, Record<string, boolean | null>>
}

export async function teacherGetLessonAdditionalInfo(lessonId: number) {
  const res = await api.get(`/teacher/lessons/${lessonId}/additional-info`)
  return res.data as { additional_info: string }
}

export async function teacherGetTask(taskId: number) {
  const res = await api.get(`/teacher/tasks/${taskId}`)
  return res.data as { id: number; title: string; description: string; kind: string; test_spec?: string; rating?: number }
}

export async function teacherGetResults(params?: { class_filter?: string; sort_by?: string; order?: string }) {
  const res = await api.get('/teacher/results', { params })
  return res.data as {
    students: Array<{
      id: number
      username: string
      full_name?: string
      user_class?: string
      is_active: boolean
      rating?: number
      total_submissions: number
      correct_submissions: number
      solved_tasks: number
      success_rate: number
    }>
    classes: string[]
  }
}

export async function teacherGetSubmissions(params?: {
  class_filter?: string
  student_filter?: string
  lesson_filter?: string
  task_filter?: string
  status_filter?: string
  page?: number
  page_size?: number
  sort_by?: string
  order?: string
}) {
  const res = await api.get('/teacher/submissions', { params })
  return res.data as {
    data: Array<{
      id: number
      username: string
      full_name?: string
      user_class?: string
      lesson_id: number
      lesson_title: string
      language: string
      task_id: number
      task_title: string
      is_correct: boolean
      result: string
      status: string
      code?: string
      created_at: string
    }>
    total: number
    page: number
    page_size: number
  }
}

export async function teacherReviewSubmission(submissionId: number, data: { is_correct: boolean; comment?: string }) {
  const res = await api.post(`/teacher/submissions/${submissionId}/review`, data)
  return res.data
}
