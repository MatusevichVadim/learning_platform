import { useEffect, useMemo, useRef, useState } from 'react'
import type { LanguageProgress, LessonProgress } from '../api/types'
import { DISPLAY_TIME_OFFSET_MS } from '../utils/date'

export type CardChartSubmission = {
  id: number
  user_name?: string
  lesson_id?: number
  lesson_title: string
  language?: string
  task_id?: number
  task_title: string
  /** Тип задачи: `code` — написать программу, `quiz` — выбрать/ввести ответ. */
  kind?: string
  is_correct: boolean
  /** Задача решена без ошибок с первого раза (если известно). */
  first_try_correct?: boolean
  result?: string | object
  status: string
  code?: string
  created_at: string
}

// По чему строятся столбики. «Уроки» — по умолчанию: только там видно все
// задачи урока, а не только открытые.
type GroupKey = 'lesson_title' | 'week' | 'language'

const GROUP_LABELS: Record<GroupKey, string> = {
  lesson_title: 'Уроки',
  week: 'Занятия',
  language: 'Языки',
}

type Bucket = {
  key: string
  label: string
  /** Язык урока — нужен, чтобы различить одноимённые уроки разных языков. */
  language?: string
  /** Все задачи группы (для занятия — задачи, которые ученик открывал). */
  total: number
  codeTotal: number
  quizTotal: number
  solvedCode: number
  solvedQuiz: number
  firstTry: number
  graded: number
  pending: number
  order: number
}

const COLORS = {
  code: '#3dd179',
  quiz: '#17a2b8',
  left: '#37414f',
}

const LEGEND: Array<{ color: string; text: string; title: string }> = [
  { color: COLORS.code, text: 'решено: код', title: 'Задачи, где нужно написать программу' },
  { color: COLORS.quiz, text: 'решено: тесты', title: 'Задачи, где нужно выбрать или ввести ответ' },
  { color: COLORS.left, text: 'ещё не решено', title: 'Задачи, которые ещё впереди или ждут проверки' },
]

const two = (value: number) => String(value).padStart(2, '0')

function localDate(value: string | Date): Date {
  return new Date(new Date(value).getTime() + DISPLAY_TIME_OFFSET_MS)
}

function dayMonth(date: Date): string {
  return `${two(date.getDate())}.${two(date.getMonth() + 1)}`
}

/** Неделя занятия: понедельник–воскресенье, как в статистике на бэкенде. */
function weekBucket(value: string | Date): { key: string; label: string } {
  const d = localDate(value)
  const mondayOffset = (d.getDay() + 6) % 7
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - mondayOffset)
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  const key = `${monday.getFullYear()}-${two(monday.getMonth() + 1)}-${two(monday.getDate())}`
  const label =
    monday.getMonth() === sunday.getMonth()
      ? `${two(monday.getDate())}–${two(sunday.getDate())}.${two(sunday.getMonth() + 1)}`
      : `${dayMonth(monday)}–${dayMonth(sunday)}`
  return { key, label }
}

const isCode = (kind?: string) => kind === 'code'

function bucketTitle(group: GroupKey, label: string): string {
  if (group === 'week') return `Занятие ${label}`
  if (group === 'language') return `Язык: ${label}`
  return `Урок: ${label}`
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}

type Props = {
  submissions: CardChartSubmission[]
  lessonProgress?: LessonProgress[]
  languagesProgress?: Record<string, LanguageProgress>
}

export default function CardChart({ submissions, lessonProgress, languagesProgress }: Props) {
  const [group, setGroup] = useState<GroupKey>('lesson_title')
  const [activeKey, setActiveKey] = useState<string | null>(null)

  // Ширина карточки: график тянется по ней, а не живёт в узкой колонке.
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      setContainerWidth(entries[0]?.contentRect.width ?? 0)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const buckets = useMemo<Bucket[]>(() => {
    const map = new Map<string, Bucket>()
    const ensure = (key: string, label: string, order: number): Bucket => {
      let bucket = map.get(key)
      if (!bucket) {
        bucket = {
          key,
          label,
          total: 0,
          codeTotal: 0,
          quizTotal: 0,
          solvedCode: 0,
          solvedQuiz: 0,
          firstTry: 0,
          graded: 0,
          pending: 0,
          order,
        }
        map.set(key, bucket)
      }
      return bucket
    }

    // Решённое и «ждёт проверки» считаем по строкам карточки: одна задача —
    // одна строка, поэтому повторные попытки не раздувают числа.
    for (const s of submissions) {
      let key: string
      let label: string
      if (group === 'week') {
        const week = weekBucket(s.created_at)
        key = week.key
        label = week.label
      } else if (group === 'language') {
        label = s.language || '—'
        key = label
      } else {
        label = s.lesson_title || '—'
        key = String(s.lesson_id ?? label)
      }
      const bucket = ensure(key, label, 0)
      if (s.language) bucket.language = s.language
      bucket.total += 1
      if (isCode(s.kind)) {
        bucket.codeTotal += 1
        if (s.is_correct) bucket.solvedCode += 1
      } else if (s.kind) {
        bucket.quizTotal += 1
        if (s.is_correct) bucket.solvedQuiz += 1
      }
      if (s.first_try_correct) bucket.firstTry += 1
      if (s.status === 'pending') bucket.pending += 1
      else bucket.graded += 1
    }

    // Знаменатель «все задачи» берём из прогресса: там считаются и те задачи,
    // которые ученик ещё не открывал. Если прогресса нет (страница «Результаты
    // пользователя»), остаются числа по открытым задачам.
    if (group === 'lesson_title') {
      for (const item of lessonProgress ?? []) {
        const bucket = ensure(String(item.lesson_id), item.lesson_title, item.order_index ?? 0)
        bucket.language = item.language
        bucket.order = item.order_index ?? 0
        bucket.total = item.total_tasks
        bucket.codeTotal = item.total_code_tasks ?? bucket.codeTotal
        bucket.quizTotal = item.total_quiz_tasks ?? bucket.quizTotal
      }
    } else if (group === 'language') {
      for (const [name, item] of Object.entries(languagesProgress ?? {})) {
        const bucket = ensure(name, name, 0)
        bucket.total = item.total ?? bucket.total
        bucket.codeTotal = item.total_code ?? bucket.codeTotal
        bucket.quizTotal = item.total_quiz ?? bucket.quizTotal
      }
    }

    const arr = Array.from(map.values())
    if (group === 'week') {
      arr.sort((a, b) => a.key.localeCompare(b.key))
    } else if (group === 'lesson_title') {
      // Одноимённые уроки разных языков (например, «Условный оператор»)
      // подписываем языком, иначе на графике две одинаковые подписи.
      const titles = new Map<string, number>()
      for (const b of arr) titles.set(b.label, (titles.get(b.label) ?? 0) + 1)
      const SHORT_LANGUAGE: Record<string, string> = {
        JavaScript: 'JS',
        Python: 'Py',
      }
      for (const b of arr) {
        if ((titles.get(b.label) ?? 0) > 1 && b.language) {
          b.label = `${b.label} · ${SHORT_LANGUAGE[b.language] ?? b.language}`
        }
      }
      arr.sort(
        (a, b) =>
          (a.language ?? '').localeCompare(b.language ?? '') ||
          a.order - b.order ||
          a.label.localeCompare(b.label)
      )
    } else {
      arr.sort((a, b) => a.label.localeCompare(b.label))
    }
    return arr
  }, [submissions, group, lessonProgress, languagesProgress])

  // Геометрия
  const padLeft = 56
  const padRight = 12
  const padTop = 22
  const padBottom = 96
  const plotHeight = 210
  const innerWidth = Math.max(320, (containerWidth || 460) - padLeft - padRight)
  const slot = buckets.length > 0 ? Math.min(110, Math.max(44, innerWidth / buckets.length)) : 52
  const plotWidth = buckets.length > 0 ? slot * buckets.length : innerWidth
  const totalWidth = padLeft + plotWidth + padRight
  const totalHeight = padTop + plotHeight + padBottom
  const barWidth = Math.min(56, Math.max(20, slot * 0.62))

  // Ось Y с «круглыми» делениями: 0, 10, 20… вместо 0, 9, 18…
  const maxTotal = Math.max(1, ...buckets.map((b) => b.total))
  const niceSteps = [1, 2, 5, 10, 15, 20, 25, 50, 100, 150, 200, 300, 500]
  const step = niceSteps.find((s) => maxTotal / s <= 5) ?? Math.ceil(maxTotal / 5)
  const yMax = Math.ceil(maxTotal / step) * step
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step)

  const baseY = padTop + plotHeight
  const heightOf = (value: number) => (value / yMax) * plotHeight
  const cx = (i: number) => padLeft + i * slot + slot / 2
  const yOf = (value: number) => baseY - heightOf(value)

  // Подробности выбранного столбика. По умолчанию — последний: самое свежее
  // обычно и интересует родителей.
  const activeBucket = buckets.find((b) => b.key === activeKey) ?? buckets[buckets.length - 1] ?? null

  return (
    <div ref={containerRef} style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: '#a9b1bb' }}>{'Смотреть по:'}</span>
        <select
          className="input"
          value={group}
          onChange={(event) => {
            setGroup(event.target.value as GroupKey)
            setActiveKey(null)
          }}
          style={{ width: 140, fontSize: 12 }}
        >
          {(Object.keys(GROUP_LABELS) as GroupKey[]).map((key) => (
            <option key={key} value={key}>
              {GROUP_LABELS[key]}
            </option>
          ))}
        </select>
        <span style={{ fontSize: 12, color: '#a9b1bb' }}>
          {`Столбик — ${group === 'week' ? 'задачи, которые ты открывал' : group === 'language' ? 'все задачи языка' : 'все задачи урока'}`}
        </span>
      </div>

      {buckets.length > 0 && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 11, color: '#a9b1bb' }}>
          <span style={{ color: '#e6e6e6' }}>{'Внутри столбика:'}</span>
          {LEGEND.map((item) => (
            <span key={item.text} title={item.title} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: item.color }} />
              {item.text}
            </span>
          ))}
        </div>
      )}

      {buckets.length === 0 ? (
        <div style={{ color: '#888', fontSize: 13 }}>
          {'Пока нет решений — график появится после первого занятия.'}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <svg width={totalWidth} height={totalHeight} style={{ display: 'block', margin: '0 auto' }}>
            {/* Сетка и подписи оси Y */}
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={padLeft + plotWidth}
                  y1={yOf(tick)}
                  y2={yOf(tick)}
                  stroke="#1e2d3d"
                  strokeWidth={1}
                />
                <text x={padLeft - 6} y={yOf(tick)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="#a9b1bb">
                  {tick}
                </text>
              </g>
            ))}

            {/* Столбцы: снизу вверх — решённый код, решённые тесты, остальное */}
            {buckets.map((b, i) => {
              const labelY = baseY + 12
              const solvedCodeH = heightOf(b.solvedCode)
              const solvedQuizH = heightOf(b.solvedQuiz)
              const leftH = heightOf(Math.max(0, b.total - b.solvedCode - b.solvedQuiz))
              const lines = [
                bucketTitle(group, b.label),
                `Всего задач: ${b.total} (код ${b.codeTotal}, тесты ${b.quizTotal})`,
                `Решено: код ${b.solvedCode}, тесты ${b.solvedQuiz}`,
                `Осталось: ${Math.max(0, b.total - b.solvedCode - b.solvedQuiz)}`,
                `С первой попытки: ${b.firstTry} из ${b.graded}`,
              ]
              if (b.pending > 0) lines.push(`Ждут проверки: ${b.pending}`)
              return (
                <g key={b.key} onClick={() => setActiveKey(b.key)} style={{ cursor: 'pointer' }}>
                  <title>{lines.join('\n')}</title>
                  {leftH > 0 && (
                    <rect
                      x={cx(i) - barWidth / 2}
                      y={yOf(b.total)}
                      width={barWidth}
                      height={leftH}
                      fill={COLORS.left}
                    />
                  )}
                  {solvedQuizH > 0 && (
                    <rect
                      x={cx(i) - barWidth / 2}
                      y={baseY - solvedCodeH - solvedQuizH}
                      width={barWidth}
                      height={solvedQuizH}
                      fill={COLORS.quiz}
                    />
                  )}
                  {solvedCodeH > 0 && (
                    <rect
                      x={cx(i) - barWidth / 2}
                      y={baseY - solvedCodeH}
                      width={barWidth}
                      height={solvedCodeH}
                      fill={COLORS.code}
                    />
                  )}
                  {b.total > 0 && (
                    <text x={cx(i)} y={yOf(b.total) - 5} textAnchor="middle" fontSize="10" fill="#e6e6e6">
                      {b.total}
                    </text>
                  )}
                  <text
                    x={cx(i)}
                    y={labelY}
                    textAnchor="end"
                    fontSize="10"
                    fill={b.key === activeBucket?.key ? '#e6e6e6' : '#a9b1bb'}
                    transform={`rotate(-40, ${cx(i)}, ${labelY})`}
                  >
                    {truncate(b.label, 24)}
                  </text>
                </g>
              )
            })}

            {/* Ось X */}
            <line
              x1={padLeft}
              x2={padLeft + plotWidth}
              y1={baseY}
              y2={baseY}
              stroke="#243049"
              strokeWidth={1}
            />
          </svg>
        </div>
      )}

      {activeBucket && (
        <div
          style={{
            backgroundColor: '#101a2a',
            border: '1px solid #1e2d3d',
            borderRadius: 8,
            padding: '8px 12px',
            marginTop: 6,
            fontSize: 12,
          }}
        >
          <strong>{bucketTitle(group, activeBucket.label)}</strong>
          <span style={{ color: '#a9b1bb' }}>
            {' · задач: '}
            {activeBucket.total}
            {' · код: '}
            {activeBucket.codeTotal}
            {' · тесты: '}
            {activeBucket.quizTotal}
            {' · решено код: '}
            {activeBucket.solvedCode}
            {' · решено тестов: '}
            {activeBucket.solvedQuiz}
            {' · осталось: '}
            {Math.max(0, activeBucket.total - activeBucket.solvedCode - activeBucket.solvedQuiz)}
            {activeBucket.graded > 0 ? (
              <>
                {' · с первой попытки: '}
                {activeBucket.firstTry} из {activeBucket.graded}
              </>
            ) : null}
            {activeBucket.pending > 0 ? (
              <>
                {' · ждут проверки: '}
                {activeBucket.pending}
              </>
            ) : null}
          </span>
        </div>
      )}

      {buckets.length > 0 && (
        <div style={{ fontSize: 11, color: '#6f7b8a', marginTop: 4 }}>
          {'Зелёным — решённые задачи с кодом, синим — решённые тесты, серым — то, что ещё впереди' +
            (group === 'language' ? ' (задачи считаются по начатым урокам).' : '.') +
            ' Нажми на столбик, чтобы посмотреть числа.'}
        </div>
      )}
    </div>
  )
}
