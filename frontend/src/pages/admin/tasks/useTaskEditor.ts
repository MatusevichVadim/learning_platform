import { useEffect, useState } from 'react'
import axios from 'axios'
import { authHeaders } from '../../../api'
import { useTaskOrder } from './useTaskOrder'
import type { CodeTest, Language, Lesson, QuizOption, Task, TaskForm } from './types'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const emptyForm = (kind: string, lessonId = 1): TaskForm => ({
  id: 0,
  lesson_id: lessonId,
  title: '',
  description: '',
  kind,
  test_spec: '',
  rating: 1,
})

function lastTaskKind(): string {
  return localStorage.getItem('last_task_kind') || 'quiz'
}

function parseTaskSpec(raw: string | undefined): any {
  if (!raw) return null
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch {
    return null
  }
}

/**
 * Вся логика вкладки «Задания»: загрузка справочников, выбор задания,
 * создание/обновление/удаление, массовый импорт и отложенное сохранение
 * порядка (drag-and-drop). Компоненты только рисуют.
 */
export function useTaskEditor(view: 'add' | 'update', initialSelectedLessonId?: number | null) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [languages, setLanguages] = useState<Language[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])

  const [filterLang, setFilterLang] = useState<string>(() => localStorage.getItem('admin_lang') || 'python')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null)
  const [selectedLessonForFilter, setSelectedLessonForFilter] = useState<number | null>(null)
  const [form, setForm] = useState<TaskForm>(() => emptyForm(lastTaskKind()))

  const [quizOptions, setQuizOptions] = useState<QuizOption[]>([])
  const [codeTests, setCodeTests] = useState<CodeTest[]>([{ input: '', output: '' }])
  const [numExamples, setNumExamples] = useState(1)
  const [allowCustomRun, setAllowCustomRun] = useState(true)
  const [runAllTests, setRunAllTests] = useState(false)
  const [activeTab, setActiveTab] = useState<'tests' | 'langs' | 'editor'>('tests')

  const [showDescriptionPreview, setShowDescriptionPreview] = useState(false)
  const [showMarkdownHelp, setShowMarkdownHelp] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showBulk, setShowBulk] = useState(false)
  const [bulkJson, setBulkJson] = useState('')
  const [bulkMsg, setBulkMsg] = useState('')


  useEffect(() => {
    if (!bulkMsg) return
    const timer = setTimeout(() => setBulkMsg(''), 2000)
    return () => clearTimeout(timer)
  }, [bulkMsg])

  function resetCodeState() {
    setCodeTests([{ input: '', output: '' }])
    setNumExamples(1)
    setAllowCustomRun(true)
    setRunAllTests(false)
    setActiveTab('tests')
  }

  async function refresh() {
    // Несохранённый порядок нужно отправить до чтения сервера, иначе он потеряется.
    await order.flushPendingOrder()
    const tasksRes = await axios.get('/api/admin/tasks', { headers: authHeaders() })
    setTasks(tasksRes.data)
    const lessonsRes = await axios.get('/api/admin/lessons', { headers: authHeaders() })
    setLessons(lessonsRes.data)
    const langsRes = await axios.get('/api/admin/languages', { headers: authHeaders() })
    setLanguages(langsRes.data)
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (initialSelectedLessonId) {
      setSelectedLessonId(initialSelectedLessonId)
      setSelectedLessonForFilter(initialSelectedLessonId)
    }
  }, [initialSelectedLessonId])


  useEffect(() => {
    if (view === 'add') {
      setSelectedId(null)
      setForm(emptyForm(lastTaskKind(), selectedLessonId || 1))
      setQuizOptions([])
      resetCodeState()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedLessonId])

  // При смене языка выбираем последний урок этого языка или первый доступный.
  useEffect(() => {
    const list = lessons.filter((l) => (filterLang ? l.language === filterLang : true))
    if (list.length) {
      const saved = localStorage.getItem('last_selected_lesson_id')
      const savedId = saved ? Number(saved) : null
      const savedLesson = savedId ? list.find((l) => l.id === savedId) : null
      setSelectedLessonId(savedLesson ? savedId : list[0].id)
    } else {
      setSelectedLessonId(null)
    }
  }, [filterLang, lessons])

  async function onSelect(id: number) {
    setSelectedId(id)
    const res = await axios.get(`/api/admin/tasks/${id}`, { headers: authHeaders() })
    const task: Task = res.data
    setForm({
      id: task.id,
      lesson_id: task.lesson_id,
      title: task.title,
      description: task.description,
      kind: task.kind,
      test_spec: task.test_spec,
      rating: task.rating ?? 1,
    })
    setSelectedLessonId(task.lesson_id)
    setSelectedLessonForFilter(task.lesson_id)

    const spec = parseTaskSpec(task.test_spec)
    if (task.kind === 'quiz' && spec) {
      const options: string[] = spec.options || []
      const correctLetters: string[] = Array.isArray(spec.correct)
        ? spec.correct
        : spec.correct
          ? [spec.correct]
          : []
      setQuizOptions(options.map((text, i) => ({ text, correct: correctLetters.includes(LETTERS[i]) })))
      resetCodeState()
    } else if (task.kind === 'code' && spec) {
      setQuizOptions([])
      setCodeTests(
        (spec.tests || []).map((test: any) => ({ input: test[0], output: test[1] })) || [{ input: '', output: '' }]
      )
      setNumExamples(spec.numExamples || 1)
      setAllowCustomRun(spec.allowCustomRun ?? true)
      setRunAllTests(spec.runAllTests ?? false)
      setActiveTab('tests')
    } else {
      setQuizOptions([])
      resetCodeState()
    }
  }

  function buildQuizSpec() {
    const options = quizOptions.map((o) => o.text).filter(Boolean)
    const correctLetters = quizOptions
      .map((o, i) => (o.correct ? i : -1))
      .filter((i) => i >= 0)
      .map((i) => LETTERS[i])
    return { correct: correctLetters, options }
  }

  function buildCodeSpec() {
    return {
      tests: codeTests.map((t) => [t.input, t.output]),
      numExamples,
      allowCustomRun,
      runAllTests,
    }
  }

  async function createTask() {
    if (!selectedLessonId) {
      alert('Выберите язык и урок')
      return
    }
    let testSpec: any
    if (form.kind === 'quiz') {
      testSpec = buildQuizSpec()
    } else if (form.kind === 'code') {
      testSpec = buildCodeSpec()
    } else {
      testSpec = form.test_spec ? maybeParse(form.test_spec) : undefined
    }

    const payload = {
      lesson_id: selectedLessonId,
      language: filterLang || 'python',
      title: form.title,
      description: form.description,
      kind: form.kind,
      test_spec: testSpec,
      rating: Number(form.rating) || 1,
    }
    await axios.post('/api/admin/tasks', payload, { headers: authHeaders() })
    localStorage.setItem('last_selected_lesson_id', selectedLessonId.toString())
    localStorage.setItem('last_task_kind', form.kind)
    await refresh()
    setForm({ ...emptyForm(form.kind, selectedLessonId), test_spec: '' })
    setQuizOptions([])
    resetCodeState()
  }

  async function bulkCreate() {
    if (!selectedLessonId) {
      alert('Выберите урок')
      return
    }
    let items: any[]
    try {
      items = JSON.parse(bulkJson)
    } catch {
      setBulkMsg('Неверный формат JSON')
      return
    }
    if (!Array.isArray(items)) {
      setBulkMsg('Неверный формат: ожидается массив')
      return
    }
    for (const item of items) {
      const payload = {
        lesson_id: selectedLessonId,
        language: filterLang || 'python',
        title: item.title,
        description: item.description || '',
        kind: item.kind || 'quiz',
        test_spec: item.test_spec,
        rating: Number(item.rating) || 1,
      }
      await axios.post('/api/admin/tasks', payload, { headers: authHeaders() })
    }
    await refresh()
    setBulkMsg(`Добавлено заданий: ${items.length}`)
    setShowBulk(false)
    setBulkJson('')
  }

  async function updateTask() {
    const nextForm = { ...form }
    if (form.kind === 'quiz') {
      nextForm.test_spec = JSON.stringify(buildQuizSpec())
    } else if (form.kind === 'code') {
      nextForm.test_spec = JSON.stringify(buildCodeSpec())
    }
    setForm(nextForm)
    await axios.put(`/api/admin/tasks/${form.id}`, nextForm, { headers: authHeaders() })
    await refresh()
    if (selectedId) await onSelect(selectedId)
    setShowSuccess(true)
    setTimeout(() => setShowSuccess(false), 2000)
  }

  function requestDeleteTask() {
    if (!selectedId) return
    setShowDeleteConfirm(true)
  }

  async function confirmDeleteTask() {
    if (!selectedId) return
    setShowDeleteConfirm(false)
    try {
      await axios.delete(`/api/admin/tasks/${selectedId}`, { headers: authHeaders() })
      await refresh()
      setSelectedId(null)
      setForm(emptyForm(lastTaskKind(), selectedLessonId || 1))
      setQuizOptions([])
      resetCodeState()
    } catch (error) {
      console.error('Failed to delete task:', error)
      alert('Ошибка при удалении задания')
    }
  }

  function chooseLanguage(languageId: string) {
    setFilterLang(languageId)
    setSelectedLessonForFilter(null)
    setSelectedId(null)
    setQuizOptions([])
    resetCodeState()
    setForm(emptyForm('quiz'))
    localStorage.setItem('admin_lang', languageId)
  }

  function chooseLessonFilter(lessonId: number) {
    setSelectedLessonForFilter(lessonId)
    setSelectedId(null)
  }

  function chooseLessonForCreate(lessonId: number) {
    setSelectedLessonId(lessonId)
    localStorage.setItem('last_selected_lesson_id', lessonId.toString())
  }

  const order = useTaskOrder({
    tasks,
    setTasks,
    lessonId: selectedLessonForFilter,
    onReorderError: () => {
      refresh()
      if (selectedId) onSelect(selectedId)
    },
  })
  return {
    // справочники и списки
    tasks,
    lessons,
    languages,
    filterLang,
    // выбор
    selectedId,
    selectedLessonId,
    selectedLessonForFilter,
    form,
    setForm,
    // редакторы
    quizOptions,
    setQuizOptions,
    codeTests,
    setCodeTests,
    activeTab,
    setActiveTab,
    showDescriptionPreview,
    setShowDescriptionPreview,
    showMarkdownHelp,
    setShowMarkdownHelp,
    // уведомления и модалки
    showSuccess,
    showDeleteConfirm,
    setShowDeleteConfirm,
    showBulk,
    setShowBulk,
    bulkJson,
    setBulkJson,
    bulkMsg,
    dismissBulkMsg: () => setBulkMsg(''),
    // действия
    onSelect,
    createTask,
    updateTask,
    bulkCreate,
    requestDeleteTask,
    confirmDeleteTask,
    chooseLanguage,
    chooseLessonFilter,
    chooseLessonForCreate,
    // drag & drop
    dragId: order.dragId,
    dragOverId: order.dragOverId,
    dropSide: order.dropSide,
    stickMargin: order.stickMargin,
    startDrag: order.startDrag,
    onContainerDragOver: order.onContainerDragOver,
    onContainerDragLeave: order.onContainerDragLeave,
    onContainerDrop: order.onContainerDrop,
    onContainerDragEnd: order.onContainerDragEnd,
  }
}

export type TaskEditorState = ReturnType<typeof useTaskEditor>

function maybeParse(raw?: string) {
  if (!raw) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}
