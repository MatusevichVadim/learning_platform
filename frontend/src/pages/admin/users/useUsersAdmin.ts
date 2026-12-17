import { useEffect, useState } from 'react'
import {
  adminGetUserLanguages,
  adminListLanguages,
  adminSetUserLanguages,
  adminUserCard,
  adminUsers,
  createUser,
  deleteUser,
  resetUserPassword,
  toggleUserStatus,
  updateUser,
} from '../../../api'
import { MIN_PASSWORD_LENGTH, emptyUserForm, type AdminUser as User, type Language } from './types'

/** Состояние вкладки «Пользователи»: список, фильтры, карточка и все модалки. */
export function useUsersAdmin() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [toast, setToast] = useState('')
  const [languages, setLanguages] = useState<Language[]>([])

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('created_at')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')

  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [form, setForm] = useState(emptyUserForm)

  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [deleteUserId, setDeleteUserId] = useState<number | null>(null)

  const [languageModalUser, setLanguageModalUser] = useState<User | null>(null)
  const [selectedLanguageIds, setSelectedLanguageIds] = useState<string[]>([])
  const [selectedLanguageId, setSelectedLanguageId] = useState('')
  const [languageSaveLoading, setLanguageSaveLoading] = useState(false)

  const [cardData, setCardData] = useState<Awaited<ReturnType<typeof adminUserCard>> | null>(null)
  const [cardLoading, setCardLoading] = useState(false)
  const [cardError, setCardError] = useState('')
  const [cardUser, setCardUser] = useState<User | null>(null)
  const [showCard, setShowCard] = useState(false)
  const [cardSearch, setCardSearch] = useState('')
  const [cardSortBy, setCardSortBy] = useState('created_at')
  const [cardOrder, setCardOrder] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const timer = setTimeout(() => loadUsers(), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, sortBy, order])

  useEffect(() => {
    const timer = setTimeout(() => reloadCard(), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardSearch])

  useEffect(() => {
    loadLanguages()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadUsers() {
    const data = await adminUsers({ search, sort_by: sortBy, order })
    setUsers(data as User[])
  }

  async function loadLanguages() {
    try {
      setLanguages(await adminListLanguages())
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки языков')
    }
  }

  async function openCard(user: User) {
    setShowCard(true)
    setCardUser(user)
    setCardData(null)
    setCardError('')
    setCardLoading(true)
    try {
      const data = await adminUserCard(user.id, { search: cardSearch, sort_by: cardSortBy, order: cardOrder })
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
    setCardUser(null)
  }

  async function reloadCard(searchArg?: string, sortByArg?: string, orderArg?: 'asc' | 'desc') {
    const user = cardUser
    if (!user) return
    setCardLoading(true)
    setCardError('')
    try {
      const data = await adminUserCard(user.id, {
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

  function toggleCardOrder() {
    const next = cardOrder === 'asc' ? 'desc' : 'asc'
    setCardOrder(next)
    reloadCard(undefined, cardSortBy, next)
  }

  function changeCardSort(value: string) {
    setCardSortBy(value)
    reloadCard(undefined, value, cardOrder)
  }

  async function openLanguageModal(user: User) {
    setLanguageModalUser(user)
    setSelectedLanguageIds([])
    setSelectedLanguageId('')
    try {
      const data = await adminGetUserLanguages(user.id)
      setSelectedLanguageIds(data.language_ids)
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки языков ученика')
    }
  }

  function closeLanguageModal() {
    setLanguageModalUser(null)
    setSelectedLanguageIds([])
    setSelectedLanguageId('')
  }

  async function addLanguage() {
    if (!languageModalUser || !selectedLanguageId) return
    setLanguageSaveLoading(true)
    setMessage('')
    try {
      const nextLanguageIds = [...selectedLanguageIds, selectedLanguageId]
      await adminSetUserLanguages(languageModalUser.id, nextLanguageIds)
      setSelectedLanguageIds(nextLanguageIds)
      setSelectedLanguageId('')
      setToast('Язык назначен')
      loadUsers()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка назначения языка')
    } finally {
      setLanguageSaveLoading(false)
    }
  }

  async function removeLanguage(languageId: string) {
    if (!languageModalUser) return
    setLanguageSaveLoading(true)
    setMessage('')
    try {
      const nextLanguageIds = selectedLanguageIds.filter((id) => id !== languageId)
      await adminSetUserLanguages(languageModalUser.id, nextLanguageIds)
      setSelectedLanguageIds(nextLanguageIds)
      setToast('Язык отозван')
      loadUsers()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка отзыва языка')
    } finally {
      setLanguageSaveLoading(false)
    }
  }

  function openAddModal() {
    setEditingUser(null)
    setForm(emptyUserForm())
    setShowModal(true)
  }

  function openEditModal(user: User) {
    setEditingUser(user)
    setForm({
      username: user.username,
      password: '',
      full_name: user.full_name || '',
      role: user.role,
      user_class: user.user_class || '',
      rating_change: '',
    })
    setShowModal(true)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      if (editingUser) {
        const payload: any = {
          username: form.username,
          full_name: form.full_name || undefined,
          role: form.role,
          is_active: editingUser.is_active,
          user_class: form.user_class || undefined,
        }
        if (form.rating_change !== '' && form.rating_change !== null && form.rating_change !== undefined) {
          const delta = Number(form.rating_change)
          if (!isNaN(delta)) payload.rating_bonus = (editingUser.rating_bonus ?? 0) + delta
        }
        await updateUser(editingUser.id, payload)
        setToast('Успешно')
      } else {
        await createUser({
          username: form.username,
          password: form.password,
          full_name: form.full_name || undefined,
          role: form.role,
          user_class: form.user_class || undefined,
        })
        setToast('Успешно')
      }
      setShowModal(false)
      loadUsers()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка')
    } finally {
      setLoading(false)
    }
  }

  async function resetPassword() {
    if (!resetPasswordId || newPassword.length < MIN_PASSWORD_LENGTH) return
    setLoading(true)
    try {
      await resetUserPassword(resetPasswordId, newPassword)
      setToast('Успешно')
      setResetPasswordId(null)
      setNewPassword('')
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка')
    } finally {
      setLoading(false)
    }
  }

  async function toggleStatus(userId: number) {
    setLoading(true)
    try {
      await toggleUserStatus(userId)
      loadUsers()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка')
    } finally {
      setLoading(false)
    }
  }

  async function removeUser() {
    if (deleteUserId === null) return
    setLoading(true)
    try {
      await deleteUser(deleteUserId)
      setToast('Успешно')
      setDeleteUserId(null)
      loadUsers()
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка')
    } finally {
      setLoading(false)
    }
  }

  return {
    users,
    loading,
    message,
    toast,
    languages,
    search,
    setSearch,
    sortBy,
    setSortBy,
    order,
    setOrder: (next: 'asc' | 'desc') => setOrder(next),
    showModal,
    setShowModal,
    editingUser,
    form,
    setForm,
    openAddModal,
    openEditModal,
    submit,
    resetPasswordId,
    setResetPasswordId,
    newPassword,
    setNewPassword,
    resetPassword,
    deleteUserId,
    setDeleteUserId,
    removeUser,
    toggleStatus,
    languageModalUser,
    selectedLanguageIds,
    selectedLanguageId,
    setSelectedLanguageId,
    languageSaveLoading,
    openLanguageModal,
    closeLanguageModal,
    addLanguage,
    removeLanguage,
    cardData,
    cardLoading,
    cardError,
    showCard,
    cardSearch,
    setCardSearch,
    cardSortBy,
    cardOrder,
    openCard,
    closeCard,
    changeCardSort,
    toggleCardOrder,
  }
}

export type UsersAdminState = ReturnType<typeof useUsersAdmin>
