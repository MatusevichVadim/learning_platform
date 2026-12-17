import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ackAchievements, getPendingAchievements, type PendingAchievement } from '../api'
import { ReviewToast, type ReviewNotice } from './ReviewToast'

const POLL_INTERVAL_MS = 27000
const INITIAL_DELAY_MS = 500
const MAX_INDIVIDUAL_TOASTS = 4

function isStudent(): boolean {
  try {
    const raw = localStorage.getItem('user')
    if (!raw) return false
    const parsed = JSON.parse(raw)
    return parsed?.role === 'user'
  } catch {
    return false
  }
}

function plural(count: number, one: string, few: string, many: string): string {
  const lastDigit = count % 10
  const lastTwo = count % 100
  if (lastDigit === 1 && lastTwo !== 11) return one
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return few
  return many
}

function noticeFor(item: PendingAchievement): ReviewNotice {
  return {
    kind: 'achievement',
    title: item.is_secret ? 'Открыт секрет!' : 'Новое достижение!',
    items: [
      {
        code: item.code,
        name: item.name,
        description: item.description,
        tier: item.tier,
        icon: item.icon,
        stars: item.stars,
        is_secret: item.is_secret,
      },
    ],
  }
}

function buildQueue(pending: PendingAchievement[]): ReviewNotice[] {
  if (pending.length <= MAX_INDIVIDUAL_TOASTS) {
    return pending.map(noticeFor)
  }
  const shown = pending.slice(0, 3)
  const rest = pending.slice(3)
  const restStars = rest.reduce((sum, item) => sum + (item.stars || 0), 0)
  const queue: ReviewNotice[] = shown.map(noticeFor)
  queue.push({
    kind: 'achievement',
    title: 'Новые достижения!',
    summary: true,
    moreCount: rest.length,
    subtitle: 'Открой вкладку «Достижения» — там все награды и прогресс',
    items: [
      {
        name: `Ещё ${rest.length} ${plural(rest.length, 'достижение', 'достижения', 'достижений')}`,
        description: 'Открой вкладку «Достижения» — там все награды и прогресс',
        tier: 'rare',
        icon: 'star',
        stars: restStars,
      },
    ],
  })
  return queue
}

/**
 * Показывает ученику достижения, выданные, пока его не было на сайте
 * (например, после проверки кода учителем). Опрашивает сервер при видимой
 * вкладке; полученные тосты сразу подтверждаются, чтобы не показать дважды.
 */
export function AchievementNotifier() {
  const navigate = useNavigate()
  const [queue, setQueue] = useState<ReviewNotice[]>([])
  const [current, setCurrent] = useState<ReviewNotice | null>(null)
  const inFlight = useRef(false)
  const mounted = useRef(true)

  const showNotices = useCallback((notices: ReviewNotice[]) => {
    if (notices.length === 0) return
    setQueue((prev) => [...prev, ...notices])
  }, [])

  // Очередь по одному тосту: следующий появляется после закрытия текущего.
  useEffect(() => {
    if (!current && queue.length > 0) {
      setCurrent(queue[0])
      setQueue((prev) => prev.slice(1))
    }
  }, [current, queue])

  const dismiss = useCallback(() => setCurrent(null), [])

  const poll = useCallback(async () => {
    if (inFlight.current) return
    if (!isStudent()) return
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    inFlight.current = true
    try {
      const pending = await getPendingAchievements()
      if (!mounted.current) return
      if (pending && pending.length > 0) {
        showNotices(buildQueue(pending))
        try {
          await ackAchievements(pending.map((item) => item.code))
        } catch {
          // повторный опрос вернёт те же достижения — ничего страшного
        }
      }
    } catch {
      // нет сети или пользователь разлогинен — тихо ждём следующий опрос
    } finally {
      inFlight.current = false
    }
  }, [showNotices])

  useEffect(() => {
    mounted.current = true
    if (!isStudent()) {
      return () => {
        mounted.current = false
      }
    }

    const initial = setTimeout(poll, INITIAL_DELAY_MS)
    const interval = setInterval(poll, POLL_INTERVAL_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') poll()
    }
    document.addEventListener('visibilitychange', onVisibility)

    // Свежие достижения из урока тоже подхватываем без перезагрузки.
    const onRefresh = () => poll()
    window.addEventListener('achievements:refresh', onRefresh)

    return () => {
      mounted.current = false
      clearTimeout(initial)
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('achievements:refresh', onRefresh)
    }
  }, [poll])

  if (!current) return null

  return (
    <ReviewToast
      notice={current}
      onClose={dismiss}
      onOpen={() => navigate('/profile?tab=achievements')}
    />
  )
}

export default AchievementNotifier
