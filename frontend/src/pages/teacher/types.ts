import type { SubmissionRow } from '../../api'

export type Language = { id: string; name: string; image_url?: string }
export type Lesson = { id: number; title: string; order_index: number }

export type Student = {
  id: number
  username: string
  full_name?: string
  user_class?: string
  is_active: boolean
  rating?: number
  rating_bonus?: number
}

/** Отправка в панели учителя: к строке решения добавлены автор и его класс. */
export type TeacherSubmission = SubmissionRow & {
  username: string
  full_name?: string
  user_class?: string
}

export type SubmissionsPageData = {
  data: TeacherSubmission[]
  total: number
  page: number
  page_size: number
}

export const MIN_PASSWORD_LENGTH = 4
