export type Submission = {
  id: number
  user_name: string
  user_class?: string
  lesson_id: number
  lesson_title: string
  language?: string
  task_id: number
  task_title: string
  is_correct: boolean
  result: string
  status: string
  code?: string
  created_at: string
}

export type LessonOption = { id: number; title: string; language: string }
