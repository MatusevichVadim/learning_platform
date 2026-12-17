import { useEffect, useRef, useState } from 'react'
import type { AchievementTier } from '../api'
import { AchievementBadge } from './AchievementBadge'

/** Длительность анимации исчезновения — совпадает с CSS. */
const CLOSE_ANIM_MS = 220

export type NoticeAchievement = {
  code?: string
  name: string
  description?: string
  tier?: AchievementTier
  icon?: string
  stars?: number
  is_secret?: boolean
  category?: string
  mode?: string
}

/**
 * Тост события: результат проверки решения или новое достижение.
 * Игровые уведомления приходят из одного пересчёта рейтинга на сервере,
 * поэтому не расходятся с профилем.
 */
export type ReviewNotice =
  | { kind: 'result'; text: string }
  | {
      kind: 'achievement'
      items: NoticeAchievement[]
      /** Заголовок-надзаголовок, например «Новое достижение!» или имя ученика. */
      title?: string
      subtitle?: string
      /** Сколько ещё достижений не поместилось в отдельные тосты. */
      moreCount?: number
      /** Сводный тост после очереди офлайн-достижений. */
      summary?: boolean
    }

type ReviewPayload = {
  rating_delta?: number
  streak?: number
  achievements_unlocked?: NoticeAchievement[]
}

/**
 * Превращает ответ эндпоинта проверки в уведомление. Если проверка открыла
 * достижения — показываем украшенный тост со значком, иначе короткое
 * подтверждение с изменением рейтинга.
 */
export function buildReviewNotice(
  payload: ReviewPayload,
  isCorrect: boolean,
  name?: string,
): ReviewNotice {
  const unlocked = payload.achievements_unlocked || []
  if (unlocked.length > 0) {
    const title =
      unlocked.length > 1
        ? name
          ? `${name} — новые достижения!`
          : 'Новые достижения!'
        : name
          ? `${name} — новое достижение!`
          : 'Новое достижение!'
    return { kind: 'achievement', items: unlocked, title }
  }

  const delta = payload.rating_delta ?? 0
  const prefix = name ? `${name}: ` : ''
  const verdict = isCorrect ? 'решение зачтено' : 'решение отклонено'
  const rating =
    delta === 0
      ? 'рейтинг без изменений'
      : delta > 0
        ? `рейтинг +${delta}`
        : `рейтинг −${Math.abs(delta)}`

  return { kind: 'result', text: `${prefix}${verdict} · ${rating}` }
}

type Props = {
  notice: ReviewNotice
  onClose: () => void
  /** Переход во вкладку «Достижения» (для офлайн-уведомлений). */
  onOpen?: () => void
}

/** Тост: короткий для проверки, украшенный для достижения. Закрывается сам и по клику. */
export function ReviewToast({ notice, onClose, onOpen }: Props) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [closing, setClosing] = useState(false)

  // Новое уведомление на том же месте снова показывается целиком.
  useEffect(() => {
    setClosing(false)
  }, [notice])

  // Автозакрытие запускает плавное исчезновение, а не мгновенное удаление.
  useEffect(() => {
    const ms = notice.kind === 'result' ? 3000 : notice.summary ? 7000 : 6000
    const timer = setTimeout(() => setClosing(true), ms)
    return () => clearTimeout(timer)
  }, [notice])

  // После анимации исчезновения сообщаем родителю, что тост можно убирать.
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => closeRef.current(), CLOSE_ANIM_MS)
    return () => clearTimeout(timer)
  }, [closing])

  const requestClose = () => setClosing(true)

  if (notice.kind === 'result') {
    return (
      <div
        className={`review-toast${closing ? ' is-closing' : ''}`}
        role="status"
        aria-live="polite"
        onClick={requestClose}
      >
        {notice.text}
      </div>
    )
  }

  const featured = notice.items[0]
  const extraInside = Math.max(0, notice.items.length - 1)
  const extra = extraInside + (notice.moreCount || 0)
  const totalStars = (notice.items || []).reduce((sum, item) => sum + (item.stars || 0), 0)
  const eyebrow = notice.title || 'Новое достижение!'
  const subtitle = notice.subtitle || featured?.description || ''
  const tier = featured?.tier || 'common'

  return (
    <div
      className={`reward-toast ach-toast tier-${tier}${closing ? ' is-closing' : ''}`}
      role="status"
      aria-live="polite"
      onClick={requestClose}
    >
      <AchievementBadge
        tier={tier}
        icon={featured?.icon || 'star'}
        secret={!!featured?.is_secret}
        locked={!!featured?.is_secret}
        size="sm"
      />
      <div className="reward-toast__body">
        <div className="reward-toast__eyebrow">{eyebrow}</div>
        <div className="reward-toast__title">{featured?.name || 'Достижение'}</div>
        {subtitle && <div className="reward-toast__sub">{subtitle}</div>}
        {extra > 0 && (
          <div className="reward-toast__meta">
            и ещё {extra} {extra === 1 ? 'достижение' : extra < 5 ? 'достижения' : 'достижений'}
          </div>
        )}
        {onOpen && (
          <button
            type="button"
            className="ach-toast__link"
            onClick={(event) => {
              event.stopPropagation()
              onOpen()
              requestClose()
            }}
          >
            Все достижения →
          </button>
        )}
      </div>
      {totalStars > 0 && (
        <div className="reward-toast__points">
          <span className="reward-toast__points-value">+{totalStars}</span>
          <span className="reward-toast__points-label">★ к рейтингу</span>
        </div>
      )}
      <button
        type="button"
        className="reward-toast__close"
        onClick={(event) => {
          event.stopPropagation()
          requestClose()
        }}
        aria-label="Закрыть уведомление"
      >
        ×
      </button>
    </div>
  )
}
