export type Task = {
  id: number
  title: string
  description: string
  kind: string
  test_spec?: string
  rating?: number
}

export type LessonInfo = { id: number; title: string; order_index: number }

export type SubmissionDetails = {
  id: number
  is_correct: boolean
  result: string
  code: string | null
  status: string
  created_at: string
  /** Число неверных попыток по версии сервера — источник истины для лимита в 3 попытки. */
  incorrect_attempts?: number
}

export type TestResult = { ok: boolean; msg?: string }
