import { api } from './client'
import type { CardData, StreakInfo } from './types'

export async function getProfileSummary() {
  const res = await api.get('/profile/summary')
  return res.data as {
    total_solved: number
    total_submissions: number
    /** Доля задач, решённых с первой попытки, %. */
    first_try_rate: number
    sessions_count: number
    streak_weeks: number
    lessons_started: number
    lessons_total: number
    languages_progress: Record<string, { solved: number; total?: number; first_try?: number }>
  }
}

export async function getProfileSubmissions(params: {
  status?: string
  language?: string
  page?: number
  page_size?: number
}) {
  const res = await api.get('/profile/submissions', { params })
  return res.data as { data: any[]; total: number; page: number; page_size: number }
}

export async function getProfileSubmissionDetail(submissionId: number) {
  const res = await api.get(`/profile/submissions/${submissionId}`)
  return res.data as {
    id: number
    task_id: number
    task_title: string
    lesson_title: string
    language: string
    code?: string
    answer?: string
    is_correct: boolean
    result?: string | object
    status: string
    created_at: string
  }
}

export async function getMyCard(params?: { search?: string; sort_by?: string; order?: string }) {
  const res = await api.get('/profile/card', { params })
  return res.data as CardData
}

export type PendingAchievement = {
  code: string
  name: string
  description: string
  hint?: string
  icon: string
  tier: 'common' | 'rare' | 'epic' | 'legend'
  stars: number
  category: string
  mode: string
  is_secret?: boolean
  earned_at?: string
}

export async function getPendingAchievements() {
  const res = await api.get('/profile/achievements/pending')
  return res.data as PendingAchievement[]
}

export async function ackAchievements(codes?: string[]) {
  const res = await api.post('/profile/achievements/ack', codes ? { codes } : {})
  return res.data as { status: string; acked: number }
}

export async function getMyStreak() {
  const res = await api.get('/profile/streak')
  return res.data as StreakInfo
}
