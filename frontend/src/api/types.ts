export type User = {
  id: number
  username: string
  full_name?: string
  role: string
  is_active: boolean
  rating?: number
  rating_bonus?: number
  user_class?: string
}

export type LanguageRef = { id: string; name: string; image_url?: string }

export type LessonRef = { id: number; title: string; order_index: number }

export type TaskRef = {
  id: number
  title: string
  description: string
  kind: string
  rating?: number
}

export type SubmissionRow = {
  id: number
  lesson_id: number
  lesson_title: string
  language: string
  task_id: number
  task_title: string
  kind?: string
  is_correct: boolean
  /** Задача решена без единой ошибки (первый проверенный ответ верный). */
  first_try_correct?: boolean
  /** Сколько раз ученик присылал решение этой задачи. */
  attempts?: number
  result: string
  status: string
  code?: string
  created_at: string
}

export type AchievementUnlocked = {
  code: string
  name: string
  description: string
  tier: AchievementTier
  icon: string
  stars: number
  category: string
  mode: string
  is_secret?: boolean
}

export type AchievementTier = 'common' | 'rare' | 'epic' | 'legend'

export type AchievementItem = {
  code: string
  category: string
  name: string
  description: string
  hint?: string
  icon: string
  tier: AchievementTier
  stars: number
  mode: string
  is_secret: boolean
  earned: boolean
  earned_at?: string | null
  missed: boolean
  missed_at?: string | null
  current: number
  target: number
  condition_type?: string
}

export type AchievementRecent = {
  code: string
  name: string
  description: string
  icon: string
  tier: AchievementTier
  stars: number
  earned_at?: string | null
  category: string
}

export type AchievementSkill = {
  code: string
  name: string
  level: number
  max_level: number
  current: number
  target: number
  unit: string
}

export type StreakMilestone = {
  code: string
  streak: number
  name: string
  stars: number
  earned: boolean
}

export type NextStreak = {
  code: string
  streak: number
  name: string
  stars: number
  remaining: number
}

export type StreakInfo = {
  current: number
  best: number
  milestones: StreakMilestone[]
  next: NextStreak | null
}

export type AchievementsBlock = {
  earned: number
  total: number
  stars: number
  recent: AchievementRecent[]
  items: AchievementItem[]
  skills: AchievementSkill[]
  categories: Array<{ code: string; label: string }>
}

/**
 * Ответ на отправку решения. Кроме самой попытки сервер сообщает, что она
 * сделала с рейтингом: длину серии, следующую цель и выданные достижения.
 */
export type SubmitResponse = {
  id: number
  user_id: number
  task_id: number
  is_correct: boolean
  result: any
  status?: string
  failed_test_index?: number | null
  created_at?: string
  /** Текущая серия решений подряд без ошибок. */
  streak?: number
  best_streak?: number
  next_streak?: NextStreak | null
  rating_delta?: number
  achievements_unlocked?: AchievementUnlocked[]
  /** Рейтинг ученика после отправки. */
  rating?: number
}

export type LessonProgress = {
  lesson_id: number
  lesson_title: string
  language: string
  order_index?: number
  total_tasks: number
  /** Сколько задач с кодом всего в уроке. */
  total_code_tasks?: number
  /** Сколько задач-тестов всего в уроке. */
  total_quiz_tasks?: number
  solved_code_tasks?: number
  solved_quiz_tasks?: number
  solved_tasks: number
  attempted_tasks?: number
  first_try_solved?: number
  graded_tasks?: number
  last_activity?: string
}

export type CardStats = {
  total_submissions: number
  correct_submissions: number
  pending_submissions: number
  solved_tasks: number
  attempted_tasks: number
  /** Задачи, у которых есть хотя бы один проверенный ответ. */
  graded_tasks: number
  solved_code_tasks: number
  solved_quiz_tasks: number
  /** Сколько задач с кодом ученик начинал. */
  attempted_code_tasks?: number
  /** Сколько задач-тестов ученик начинал. */
  attempted_quiz_tasks?: number
  first_try_solved: number
  /** Доля задач, решённых с первой попытки, %. */
  first_try_rate: number
  lessons_started: number
  lessons_total: number
  /** Занятия = недели, в которые были решения. */
  sessions_count: number
  /** Сколько занятий подряд идёт до последней активной недели. */
  streak_weeks: number
}

export type LastSession = {
  date: string
  lesson_title: string
  lessons: string[]
  lessons_count: number
  attempted_tasks: number
  solved_tasks: number
  graded_tasks: number
  first_try_solved: number
  first_try_rate: number
  correct_answers: number
  total_answers: number
}

export type LanguageProgress = {
  solved: number
  total?: number
  first_try?: number
  solved_code?: number
  solved_quiz?: number
  total_code?: number
  total_quiz?: number
}

export type CardUser = User & { created_at: string; rank?: number | null }

/** Общая карточка ученика: профиль, статистика, отправки и прогресс. */
export type CardData = {
  user: CardUser
  stats: CardStats
  last_session: LastSession | null
  submissions: SubmissionRow[]
  lesson_progress: LessonProgress[]
  languages_progress: Record<string, LanguageProgress>
  achievements: AchievementsBlock
  streak: StreakInfo
}
