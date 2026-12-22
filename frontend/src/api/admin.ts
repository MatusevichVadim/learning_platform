import { api } from './client'
import type { CardData, LanguageRef, User } from './types'

export async function adminUsers(params?: { search?: string; sort_by?: string; order?: string }) {
  const res = await api.get('/admin/users', { params })
  return res.data
}

export async function createUser(data: {
  username: string
  password: string
  full_name?: string
  role: string
  user_class?: string
}) {
  const res = await api.post('/admin/users', data)
  return res.data
}

export async function resetUserPassword(userId: number, password: string) {
  const res = await api.put(`/admin/users/${userId}/reset-password`, { password })
  return res.data
}

export async function toggleUserStatus(userId: number) {
  const res = await api.put(`/admin/users/${userId}/status`)
  return res.data
}

export async function deleteUser(userId: number) {
  const res = await api.delete(`/admin/users/${userId}`)
  return res.data
}

export async function updateUser(
  userId: number,
  data: {
    username?: string
    full_name?: string
    role?: string
    is_active?: boolean
    rating_bonus?: number
    user_class?: string
  }
) {
  const res = await api.put(`/admin/users/${userId}`, data)
  return res.data
}

export async function adminUserCard(userId: number, params?: { search?: string; sort_by?: string; order?: string }) {
  const res = await api.get(`/admin/users/${userId}/card`, { params })
  return res.data as CardData
}

export async function adminListLanguages() {
  const res = await api.get('/admin/languages')
  return res.data as LanguageRef[]
}

export async function adminGetUserLanguages(userId: number) {
  const res = await api.get(`/admin/users/${userId}/languages`)
  return res.data as { user_id: number; language_ids: string[] }
}

export async function adminSetUserLanguages(userId: number, languageIds: string[]) {
  const res = await api.put(`/admin/users/${userId}/languages`, { language_ids: languageIds })
  return res.data as { user_id: number; language_ids: string[] }
}

export async function adminSubmissions() {
  const res = await api.get('/admin/submissions')
  return res.data
}

export async function adminTeachers() {
  const res = await api.get('/admin/teachers')
  return res.data as User[]
}

export async function adminClasses() {
  const res = await api.get('/admin/classes')
  return res.data as Array<{ user_class: string }>
}

export async function adminTeacherClasses(teacherId: number) {
  const res = await api.get(`/admin/teachers/${teacherId}/classes`)
  return res.data as { classes: string[] }
}

export async function adminAssignClassToTeacher(teacherId: number, userClass: string) {
  const res = await api.post(`/admin/teachers/${teacherId}/classes`, { user_class: userClass })
  return res.data
}

export async function adminUnassignClassFromTeacher(teacherId: number, userClass: string) {
  const res = await api.delete(`/admin/teachers/${teacherId}/classes/${encodeURIComponent(userClass)}`)
  return res.data
}

export type CustomAchievementConditionField = {
  name: string
  label: string
  type: 'number' | 'language' | 'lesson' | 'task' | 'select'
  default?: any
  min?: number
  max?: number
  required?: boolean
  options?: Array<{ value: string; label: string }>
}

export type CustomAchievementConditionType = {
  type: string
  label: string
  description: string
  target_label: string
  target_default: number
  suggest_missable?: boolean
  extra_fields: CustomAchievementConditionField[]
}

export type CustomAchievement = {
  id: number
  code: string
  name: string
  description: string
  hint: string
  category: string
  tier: 'common' | 'rare' | 'epic' | 'legend'
  icon: string
  stars: number
  mode: 'normal' | 'retry' | 'missable'
  is_secret: boolean
  is_active: boolean
  condition_type: string
  condition_target: number
  condition_extra: Record<string, any>
  condition_summary?: string
  earned_count: number
  created_at?: string
  updated_at?: string
  recomputed?: { users: number; unlocked: number }
}

export type CustomAchievementsMeta = {
  items: CustomAchievement[]
  condition_types: CustomAchievementConditionType[]
  tiers: Array<{ value: string; label: string }>
  modes: Array<{ value: string; label: string }>
  icons: string[]
  languages: Array<{ id: string; name: string }>
  lessons: Array<{ id: number; title: string; language: string }>
  tasks: Array<{ id: number; title: string; lesson: string }>
}

export async function adminAchievements() {
  const res = await api.get('/admin/achievements')
  return res.data as CustomAchievementsMeta
}

export async function adminCreateAchievement(data: Record<string, any>) {
  const res = await api.post('/admin/achievements', data)
  return res.data as CustomAchievement
}

export async function adminUpdateAchievement(id: number, data: Record<string, any>) {
  const res = await api.put(`/admin/achievements/${id}`, data)
  return res.data as CustomAchievement
}

export async function adminDeleteAchievement(id: number) {
  const res = await api.delete(`/admin/achievements/${id}`)
  return res.data as { status: string; id: number }
}

export async function adminUploadMarkdownImage(file: File) {
  const formData = new FormData()
  formData.append('file', file)
  const res = await api.post('/admin/markdown/upload-image', formData)
  return res.data as { url: string; filename: string }
}
