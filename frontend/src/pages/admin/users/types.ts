export type AdminUser = {
  id: number
  username: string
  full_name?: string
  role: string
  is_active: boolean
  created_at: string
  rating?: number
  rating_bonus?: number
  user_class?: string
}

export type Language = { id: string; name: string; image_url?: string }

// Должно совпадать с backend PasswordReset (min_length=4), иначе будет 422.
export const MIN_PASSWORD_LENGTH = 4

export const emptyUserForm = () => ({
  username: '',
  password: '',
  full_name: '',
  role: 'user',
  user_class: '',
  rating_change: '',
})
