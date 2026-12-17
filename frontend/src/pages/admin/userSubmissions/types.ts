export type Submission = {
  id: number
  user_name: string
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
}

export const cellStyle = { padding: '12px 16px', color: '#ffffff', fontSize: '14px' } as const
export const headerStyle = { ...cellStyle, fontWeight: '600', textAlign: 'left' } as const
