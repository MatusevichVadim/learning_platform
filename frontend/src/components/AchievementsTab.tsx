import { useMemo, useState } from 'react'
import type {
  AchievementItem,
  AchievementRecent,
  AchievementsBlock,
  StreakInfo,
  StreakMilestone,
} from '../api'
import { formatDate } from '../utils/date'
import { ACHIEVEMENT_TIER_LABELS, AchievementBadge } from './AchievementBadge'

type FilterKey = 'all' | 'earned' | 'progress' | 'trials' | 'secret'

const CATEGORY_NOTES: Record<string, string> = {
  volume: 'простые шаги: каждая решённая задача приближает к следующей',
  streak: 'каждая награда — один раз; ошибка обнуляет серию, но не отбирает полученное',
  accuracy: 'прогресс виден всегда — понятно, что делать дальше',
  difficulty: 'решай задачи посложнее — звёзды за них тоже идут в рейтинг',
  languages: 'первая задача на каждом языке — уже маленькое достижение',
  rhythm: 'занятия раз в неделю: серия не сгорает от пропуска, но недели подряд дают награду',
  trials: 'если ошибка уже была — эти достижения нельзя получить; они остаются как память о попытке',
  secret: 'до получения видно только «?» и тёплый намёк',
  special: 'награда за коллекцию других достижений',
  custom: 'достижения от учителя или администратора',
}

function isSecretItem(item: AchievementItem): boolean {
  return item.is_secret || item.category === 'secret'
}

function isTrialItem(item: AchievementItem): boolean {
  return item.mode === 'missable' || item.category === 'trials'
}

function matchesFilter(item: AchievementItem, filter: FilterKey): boolean {
  if (filter === 'all') return true
  if (filter === 'earned') return item.earned
  if (filter === 'trials') return isTrialItem(item)
  if (filter === 'secret') return isSecretItem(item)
  // «В процессе» — только открытые достижения, до которых ещё можно дойти.
  return !item.earned && !item.missed && !isSecretItem(item)
}

function plural(count: number, one: string, few: string, many: string): string {
  const lastDigit = count % 10
  const lastTwo = count % 100
  if (lastDigit === 1 && lastTwo !== 11) return one
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return few
  return many
}

/** Шкала серии: текущая, лучшая и рубежи-награды. */
export function StreakPanel({ streak }: { streak: StreakInfo }) {
  const milestones = streak.milestones || []
  const nextCode = streak.next?.code
  return (
    <div className="card ach-streak-panel">
      <div className="ach-streak-top">
        <div className="ach-streak-current">{streak.current}</div>
        <div>
          <div className="ach-streak-title">
            {streak.current > 0 ? 'подряд без ошибок' : 'Серия пока пустая'}
          </div>
          <div className="ach-streak-sub">
            Лучшая серия: {streak.best}
            {streak.next
              ? ` · до награды «${streak.next.name}» осталось ${streak.next.remaining} ${plural(streak.next.remaining, 'шаг', 'шага', 'шагов')}`
              : ' · все рубежи серии уже открыты'}
          </div>
        </div>
      </div>

      {milestones.length > 0 && (
        <div className="ach-streak-track">
          {milestones.map((m: StreakMilestone) => {
            const done = m.earned
            const next = m.code === nextCode
            return (
              <div
                key={m.code}
                className={`ach-ms${done ? ' done' : ''}${next ? ' next' : ''}`}
                title={m.name}
              >
                <div className="ach-ms-dot">{done ? '✓' : m.streak}</div>
                <div className="ach-ms-lbl">
                  {done ? `${m.streak} подряд` : next ? `цель: ${m.streak}` : m.streak}
                </div>
                <div className="ach-ms-stars">+{m.stars} ★</div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

type CardProps = {
  item: AchievementItem
  categoryLabel?: string
  isNextStreak?: boolean
}

function AchievementCard({ item, categoryLabel, isNextStreak }: CardProps) {
  const secret = isSecretItem(item)
  const secretLocked = secret && !item.earned
  const missed = item.missed && !item.earned
  const badgeLocked = secretLocked || (!item.earned && !missed)
  const cls = ['ach-card']
  if (!item.earned) cls.push('locked')
  if (missed) cls.push('missed')
  if (secretLocked) cls.push('secret')

  const pct =
    item.target > 0 ? Math.max(0, Math.min(100, Math.round((item.current / item.target) * 100))) : 0
  const tierCls = item.tier === 'common' ? '' : ` ${item.tier}`

  let footer: React.ReactNode
  if (item.earned) {
    footer = (
      <div className="ach-card__foot earned">
        ✓ Получено {item.earned_at ? formatDate(item.earned_at) : ''}
      </div>
    )
  } else if (missed) {
    footer = (
      <div className="ach-card__foot">
        ✕ Упущено: в истории решений уже была ошибка
      </div>
    )
  } else if (secretLocked) {
    footer = <div className="ach-card__foot">Секретное достижение</div>
  } else if (item.target > 1) {
    footer = (
      <div className="ach-prog-row">
        <div className={`ach-progress${tierCls}`}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className="ach-prog-nums">
          {item.current} / {item.target}
        </span>
      </div>
    )
  } else {
    footer = <div className="ach-card__foot">Пока не выполнено</div>
  }

  const tags: Array<{ text: string; cls?: string }> = []
  if (item.earned) tags.push({ text: 'получено', cls: 'earned' })
  if (missed) tags.push({ text: 'упущено', cls: 'missed' })
  if (!item.earned && !missed && isTrialItem(item)) {
    tags.push({ text: 'без права на ошибку', cls: 'trial' })
  }
  if (isNextStreak && !item.earned) tags.push({ text: 'следующая цель', cls: 'trial' })

  const metaParts: string[] = []
  if (!secretLocked) {
    metaParts.push(ACHIEVEMENT_TIER_LABELS[item.tier] || 'обычное')
    if (categoryLabel) metaParts.push(categoryLabel.split(' — ')[0].toLowerCase())
  }

  return (
    <article className={cls.join(' ')}>
      <div className="ach-card__top">
        <AchievementBadge
          tier={item.tier}
          icon={item.icon}
          locked={badgeLocked}
          secret={secretLocked}
          size="lg"
        />
        <div className="ach-card__title-wrap">
          <h4>{secretLocked ? 'Секрет' : item.name}</h4>
          <div className="ach-card__meta">
            {metaParts.join(' · ')}
            {tags.map((tag) => (
              <span key={tag.text} className={`ach-tag${tag.cls ? ` ${tag.cls}` : ''}`}>
                {tag.text}
              </span>
            ))}
          </div>
        </div>
        {!secretLocked && (
          <span className={`ach-card__stars${item.tier === 'legend' ? ' legend' : ''}`}>
            +{item.stars} ★
          </span>
        )}
      </div>
      <div className="ach-card__desc">{item.description}</div>
      {footer}
    </article>
  )
}

/** Полная вкладка «Достижения» в профиле. */
export function AchievementsTab({
  achievements,
  streak,
}: {
  achievements: AchievementsBlock
  streak: StreakInfo
}) {
  const [filter, setFilter] = useState<FilterKey>('all')

  const counts = useMemo(() => {
    const items = achievements.items || []
    return {
      all: items.length,
      earned: items.filter((item) => matchesFilter(item, 'earned')).length,
      progress: items.filter((item) => matchesFilter(item, 'progress')).length,
      trials: items.filter((item) => matchesFilter(item, 'trials')).length,
      secret: items.filter((item) => matchesFilter(item, 'secret')).length,
    }
  }, [achievements.items])

  const groups = useMemo(() => {
    const items = (achievements.items || []).filter((item) => matchesFilter(item, filter))
    const order = (achievements.categories || []).map((cat) => cat.code)
    const labels: Record<string, string> = {}
    for (const cat of achievements.categories || []) labels[cat.code] = cat.label
    const buckets: Record<string, AchievementItem[]> = {}
    for (const item of items) {
      if (!buckets[item.category]) buckets[item.category] = []
      buckets[item.category].push(item)
    }
    const ordered = [...order, ...Object.keys(buckets).filter((code) => !order.includes(code))]
    return ordered
      .filter((code) => (buckets[code] || []).length > 0)
      .map((code) => ({
        code,
        label: labels[code] || code,
        note: CATEGORY_NOTES[code] || '',
        items: buckets[code],
      }))
  }, [achievements.items, achievements.categories, filter])

  const total = achievements.total || 0
  const earned = achievements.earned || 0
  const pct = total > 0 ? Math.round((earned / total) * 100) : 0
  const filters: Array<[FilterKey, string]> = [
    ['all', 'Все'],
    ['earned', 'Полученные'],
    ['progress', 'В процессе'],
    ['trials', 'Испытания'],
    ['secret', 'Секретные'],
  ]

  return (
    <div className="ach-scope">
      <div className="ach-summary-bar">
        <div className="ach-summary-stats">
          <span className="big">
            {earned} <small>из {total}</small>
          </span>
          <span className="ach-summary-stars">+{achievements.stars || 0} ★</span>
        </div>
        <div className="ach-summary-bar-line">
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className="ach-summary-muted">
          Звёзды за достижения входят в рейтинг и не отбираются
        </span>
      </div>

      <StreakPanel streak={streak} />

      <div className="ach-filters" role="tablist" aria-label="Фильтр достижений">
        {filters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`ach-filter${filter === key ? ' active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
            <span className="ach-filter-n">{counts[key]}</span>
          </button>
        ))}
      </div>

      {groups.length === 0 && (
        <div className="card ach-empty">
          {filter === 'earned'
            ? 'Пока нет полученных достижений. Первая решённая задача уже откроет первое!'
            : 'В этом разделе пока пусто — загляни в другие фильтры.'}
        </div>
      )}

      {groups.map((group) => (
        <section key={group.code} className="ach-group">
          <div className="ach-group-head">
            <h3>{group.label}</h3>
            {group.note && <span className="ach-group-note">{group.note}</span>}
          </div>
          <div className="ach-cards">
            {group.items.map((item) => (
              <AchievementCard
                key={item.code}
                item={item}
                categoryLabel={group.label}
                isNextStreak={streak.next?.code === item.code}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

type EarnedStripProps = {
  items: Array<AchievementRecent | AchievementItem>
  totalEarned?: number
  onMore?: () => void
}

/** Короткая лента полученных достижений для обзора профиля и карточки ученика. */
export function EarnedAchievementsStrip({ items, totalEarned, onMore }: EarnedStripProps) {
  if (!items || items.length === 0) {
    return (
      <div className="ach-strip-empty">
        Пока нет достижений. Реши первую задачу — и здесь появится первый значок.
      </div>
    )
  }
  const total = totalEarned ?? items.length
  const more = Math.max(0, total - items.length)
  return (
    <div className="ach-strip">
      {items.map((item) => (
        <div key={item.code} className="ach-strip-item">
          <AchievementBadge tier={item.tier} icon={item.icon} size="lg" />
          <div className="ach-strip-name" title={item.name}>
            {item.name}
          </div>
          {'earned_at' in item && item.earned_at && (
            <div className="ach-strip-date">{formatDate(item.earned_at)}</div>
          )}
        </div>
      ))}
      {more > 0 &&
        (onMore ? (
          <button type="button" className="ach-strip-more" onClick={onMore}>
            +{more}
            <br />
            ещё
          </button>
        ) : (
          <div className="ach-strip-more static">
            +{more}
            <br />
            ещё
          </div>
        ))}
    </div>
  )
}
