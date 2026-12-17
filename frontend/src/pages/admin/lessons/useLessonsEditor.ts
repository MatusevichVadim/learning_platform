import { useEffect, useState } from 'react'
import axios from 'axios'
import { authHeaders } from '../../../api'
import type { Language, Lesson } from './types'

/** Список уроков и действия над ними: создание, переименование, порядок, удаление. */
export function useLessonsEditor(onSelectLesson?: (id: number) => void) {
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [languages, setLanguages] = useState<Language[]>([])
  const [form, setForm] = useState<Partial<Lesson>>({ language: 'python', title: '' })
  const [taskCounts, setTaskCounts] = useState<Record<number, number>>({})
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null)
  const [editingLessonTitle, setEditingLessonTitle] = useState('')

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function refresh() {
    const res = await axios.get('/api/admin/lessons', { headers: authHeaders() })
    setLessons(res.data)

    const countsRes = await axios.get('/api/admin/tasks', { headers: authHeaders() })
    const counts: Record<number, number> = {}
    for (const task of countsRes.data) {
      counts[task.lesson_id] = (counts[task.lesson_id] || 0) + 1
    }
    setTaskCounts(counts)

    const langsRes = await axios.get('/api/admin/languages', { headers: authHeaders() })
    setLanguages(langsRes.data)
  }

  async function create() {
    await axios.post('/api/admin/lessons', form, { headers: authHeaders() })
    setForm({ language: 'python', title: '' })
    await refresh()
  }

  async function remove(id: number) {
    if (!confirm('Удалить урок и все его задания?')) return
    try {
      await axios.delete(`/api/admin/lessons/${id}`, { headers: authHeaders() })
      await refresh()
    } catch (error) {
      console.error('Failed to delete lesson:', error)
      alert('Ошибка при удалении урока')
    }
  }

  async function downloadTasks(lessonId: number) {
    const res = await axios.get('/api/admin/tasks', { headers: authHeaders() })
    const tasks = res.data.filter((t: any) => t.lesson_id === lessonId)
    const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lesson_${lessonId}_tasks.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function startEditTitle(lesson: Lesson) {
    setEditingLessonId(lesson.id)
    setEditingLessonTitle(lesson.title)
  }

  async function saveTitle(lessonId: number) {
    try {
      await axios.put(`/api/admin/lessons/${lessonId}`, { title: editingLessonTitle }, { headers: authHeaders() })
      setEditingLessonId(null)
      setEditingLessonTitle('')
      await refresh()
    } catch (error) {
      console.error('Failed to update lesson title:', error)
      alert('Ошибка при сохранении названия')
    }
  }

  function cancelTitleEdit() {
    setEditingLessonId(null)
    setEditingLessonTitle('')
  }

  async function moveLesson(lessonId: number, direction: 'up' | 'down') {
    try {
      await axios.post(`/api/admin/lessons/${lessonId}/move`, { direction }, { headers: authHeaders() })
      await refresh()
    } catch (error) {
      console.error('Failed to move lesson:', error)
    }
  }

  return {
    lessons,
    languages,
    form,
    setForm,
    taskCounts,
    editingLessonId,
    editingLessonTitle,
    setEditingLessonTitle,
    refresh,
    create,
    remove,
    downloadTasks,
    startEditTitle,
    saveTitle,
    cancelTitleEdit,
    moveLesson,
  }
}

export type LessonsState = ReturnType<typeof useLessonsEditor>
