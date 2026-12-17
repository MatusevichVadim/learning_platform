export type Task = {
  id: number
  lesson_id: number
  title: string
  description: string
  kind: string
  test_spec?: string
  order_index?: number
  rating?: number
}

export type Lesson = { id: number; language: string; title: string; order_index: number }

export type Language = { id: string; name: string; is_custom: boolean }

export type CodeTest = { input: string; output: string }

export type QuizOption = { text: string; correct: boolean }

export type TaskForm = Task
