import { useEffect, useState } from 'react'
import {
  teacherCreateStudent,
  teacherGetStudentCard,
  teacherGetStudentLanguages,
  teacherListStudents,
  teacherResetStudentPassword,
  teacherSetStudentLanguages,
  teacherUpdateStudent,
} from '../../api'
import type { CardData, LanguageRef } from '../../api'
import { MIN_PASSWORD_LENGTH, type Language, type Student } from './types'

type Options = {
  enabled: boolean
  classes: string[]
  languages: Language[] | LanguageRef[]
  setMessage: (message: string) => void
  showToast: (message: string) => void
  loadLanguages: () => void
}

/**
 * Вкладка «Управление»: список учеников, карточка ученика и модалки
 * создания/редактирования/сброса пароля/выдачи языков.
 */
export function useTeacherStudents({ enabled, classes, languages, setMessage, showToast, loadLanguages }: Options) {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(false)

  const [mgmtSearch, setMgmtSearch] = useState('')
  const [mgmtSortBy, setMgmtSortBy] = useState('username')
  const [mgmtOrder, setMgmtOrder] = useState<'asc' | 'desc'>('asc')

  const [showAddStudent, setShowAddStudent] = useState(false)
  const [newStudentForm, setNewStudentForm] = useState({ username: '', password: '', full_name: '', user_class: '' })

  const [editStudent, setEditStudent] = useState<Student | null>(null)
  const [editForm, setEditForm] = useState({ full_name: '', password: '' })

  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null)
  const [newPassword, setNewPassword] = useState('')

  const [languageModalStudent, setLanguageModalStudent] = useState<Student | null>(null)
  const [selectedStudentLanguageIds, setSelectedStudentLanguageIds] = useState<string[]>([])
  const [languageSaveLoading, setLanguageSaveLoading] = useState(false)

  const [cardStudent, setCardStudent] = useState<Student | null>(null)
  const [cardData, setCardData] = useState<CardData | null>(null)
  const [cardLoading, setCardLoading] = useState(false)
  const [cardError, setCardError] = useState('')
  const [showCard, setShowCard] = useState(false)
  const [cardSearch, setCardSearch] = useState('')
  const [cardSortBy, setCardSortBy] = useState('created_at')
  const [cardOrder, setCardOrder] = useState<'asc' | 'desc'>('desc')

  async function loadStudents() {
    try {
      const data = await teacherListStudents({ search: mgmtSearch, sort_by: mgmtSortBy, order: mgmtOrder })
      setStudents(data)
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки учеников')
    }
  }

  // Смена сортировки применяется сразу, а поиск — с задержкой.
  useEffect(() => {
    if (!enabled) return
    loadStudents()
    if (languages.length === 0) loadLanguages()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, mgmtSortBy, mgmtOrder])

  useEffect(() => {
    if (!enabled) return
    const timer = setTimeout(() => loadStudents(), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mgmtSearch])

  useEffect(() => {
    if (!cardStudent) return
    const timer = setTimeout(() => reloadCard(), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardSearch])

  async function openCard(student: Student) {
    setShowCard(true)
    setCardStudent(student)
    setCardData(null)
    setCardError('')
    setCardLoading(true)
    try {
      const data = await teacherGetStudentCard(student.id, { search: cardSearch, sort_by: cardSortBy, order: cardOrder })
      setCardData(data)
    } catch (err: any) {
      setCardError(err.response?.data?.detail || 'Ошибка загрузки карточки')
    } finally {
      setCardLoading(false)
    }
  }

  function closeCard() {
    setShowCard(false)
    setCardData(null)
    setCardStudent(null)
  }

  async function reloadCard(searchArg?: string, sortByArg?: string, orderArg?: 'asc' | 'desc') {
    const student = cardStudent
    if (!student) return
    setCardLoading(true)
    setCardError('')
    try {
      const data = await teacherGetStudentCard(student.id, {
        search: searchArg ?? cardSearch,
        sort_by: sortByArg ?? cardSortBy,
        order: orderArg ?? cardOrder,
      })
      setCardData(data)
    } catch (err: any) {
      setCardError(err.response?.data?.detail || 'Ошибка загрузки карточки')
    } finally {
      setCardLoading(false)
    }
  }

  function openAddStudent() {
    setShowAddStudent(true)
    setNewStudentForm({ username: '', password: '', full_name: '', user_class: classes[0] || '' })
  }

  async function addStudent(event: React.FormEvent) {
    event.preventDefault()
    if (!newStudentForm.username || !newStudentForm.password || !newStudentForm.user_class) return
    if (newStudentForm.password.length < MIN_PASSWORD_LENGTH) {
      setMessage('Пароль должен содержать не менее 4 символов')
      return
    }
    if (!classes.includes(newStudentForm.user_class)) {
      setMessage('Выберите класс из назначенных вам')
      return
    }
    setLoading(true)
    setMessage('')
    try {
      await teacherCreateStudent({
        username: newStudentForm.username,
        password: newStudentForm.password,
        full_name: newStudentForm.full_name || undefined,
        user_class: newStudentForm.user_class,
      })
      setMessage('Ученик создан')
      setShowAddStudent(false)
      setNewStudentForm({ username: '', password: '', full_name: '', user_class: classes[0] || '' })
      loadStudents()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка создания ученика')
    } finally {
      setLoading(false)
    }
  }

  function openEditStudent(student: Student) {
    setEditStudent(student)
    setEditForm({ full_name: student.full_name || '', password: '' })
  }

  async function editStudentSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!editStudent) return
    setLoading(true)
    setMessage('')
    try {
      await teacherUpdateStudent(editStudent.id, {
        full_name: editForm.full_name || undefined,
        password: editForm.password || undefined,
      })
      showToast('Ученик обновлен')
      setEditStudent(null)
      setEditForm({ full_name: '', password: '' })
      loadStudents()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка обновления')
    } finally {
      setLoading(false)
    }
  }

  async function resetPassword() {
    if (!resetPasswordId || newPassword.length < MIN_PASSWORD_LENGTH) return
    setLoading(true)
    try {
      await teacherResetStudentPassword(resetPasswordId, newPassword)
      setMessage('Пароль сброшен')
      setResetPasswordId(null)
      setNewPassword('')
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка')
    } finally {
      setLoading(false)
    }
  }

  async function openLanguageModal(student: Student) {
    setLanguageModalStudent(student)
    setSelectedStudentLanguageIds([])
    try {
      const data = await teacherGetStudentLanguages(student.id)
      setSelectedStudentLanguageIds(data.language_ids)
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки языков ученика')
    }
  }

  function closeLanguageModal() {
    setLanguageModalStudent(null)
    setSelectedStudentLanguageIds([])
  }

  async function saveLanguageModal() {
    if (!languageModalStudent) return
    setLanguageSaveLoading(true)
    setMessage('')
    try {
      await teacherSetStudentLanguages(languageModalStudent.id, selectedStudentLanguageIds)
      showToast('Языки ученика обновлены')
      closeLanguageModal()
      loadStudents()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка сохранения языков')
    } finally {
      setLanguageSaveLoading(false)
    }
  }

  return {
    students,
    loading,
    mgmtSearch,
    setMgmtSearch,
    mgmtSortBy,
    setMgmtSortBy,
    mgmtOrder,
    setMgmtOrder,
    showAddStudent,
    setShowAddStudent,
    newStudentForm,
    setNewStudentForm,
    openAddStudent,
    addStudent,
    editStudent,
    setEditStudent,
    editForm,
    setEditForm,
    openEditStudent,
    editStudentSubmit,
    resetPasswordId,
    setResetPasswordId,
    newPassword,
    setNewPassword,
    resetPassword,
    languageModalStudent,
    selectedStudentLanguageIds,
    setSelectedStudentLanguageIds,
    languageSaveLoading,
    openLanguageModal,
    closeLanguageModal,
    saveLanguageModal,
    cardStudent,
    cardData,
    cardLoading,
    cardError,
    showCard,
    cardSearch,
    setCardSearch,
    cardSortBy,
    setCardSortBy,
    cardOrder,
    setCardOrder,
    openCard,
    closeCard,
    reloadCard,
  }
}

export type TeacherStudentsState = ReturnType<typeof useTeacherStudents>
