import { useState } from 'react'
import type { CardData, SubmissionRow } from '../api'
import CardChart from './CardChart'
import LessonProgress from './LessonProgress'
import { EarnedAchievementsStrip } from './AchievementsTab'
import { StatCard } from './StatCard'
import { formatDate, formatDateTime } from '../utils/date'

type Props = {
  data: CardData
  error?: string
  search: string
  sortBy: string
  order: 'asc' | 'desc'
  /** Подпись роли, если она не «Пользователь» (в панели учителя — «Ученик»). */
  roleFallback?: string
  onSearchChange: (value: string) => void
  onSortChange: (value: string) => void
  onToggleOrder: () => void
  /** Кнопка «Все решения» в шапке списка отправок. */
  onOpenAllSubmissions?: () => void
  onClose?: () => void
}

const thStyle = { padding: 8, textAlign: 'left' } as const
const tdStyle = { padding: 8 } as const

function roleLabel(role: string, fallback: string): string {
  if (role === 'admin') return 'Администратор'
  if (role === 'teacher') return 'Учитель'
  return fallback
}

/** Русские формы множественного числа: 1 занятие, 2 занятия, 5 занятий. */
function plural(count: number, one: string, few: string, many: string): string {
  const lastDigit = count % 10
  const lastTwo = count % 100
  if (lastDigit === 1 && lastTwo !== 11) return one
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return few
  return many
}

function resultLabel(submission: SubmissionRow): string {
  if (submission.status === 'pending') return 'Ждёт проверки'
  if (!submission.is_correct) return 'Не решено'
  return submission.first_try_correct ? 'С 1-й попытки' : 'Решено'
}

function resultColor(submission: SubmissionRow): string {
  if (submission.status === 'pending') return '#ffa500'
  if (!submission.is_correct) return '#a9b1bb'
  return submission.first_try_correct ? '#3dd179' : '#17a2b8'
}

/** Итоги последнего занятия: дата, урок и сколько задач решено. */
function LastSessionBlock({ data }: { data: CardData }) {
  const last = data.last_session
  if (!last) {
    return (
      <div style={{ backgroundColor: '#101a2a', border: '1px dashed #243049', borderRadius: 10, padding: '12px 14px', marginBottom: 14, color: '#a9b1bb', fontSize: 13 }}>
        Пока нет занятий. Реши первую задачу — здесь появится итог.
      </div>
    )
  }

  const lessonTitle =
    last.lessons_count > 1
      ? `${last.lesson_title} + ещё ${last.lessons_count - 1}`
      : last.lesson_title

  return (
    <div
      style={{
        backgroundColor: '#101a2a',
        border: '1px solid #1e2d3d',
        borderLeft: '3px solid #17a2b8',
        borderRadius: 10,
        padding: '12px 14px',
        marginBottom: 14,
      }}
    >
      <div style={{ fontSize: 12, color: '#a9b1bb', marginBottom: 4 }}>
        Последнее занятие · {formatDate(last.date)}
      </div>
      <div style={{ fontSize: 15, fontWeight: 600 }} title={last.lessons.join(', ')}>
        {lessonTitle}
      </div>
      {last.graded_tasks > 0 ? (
        <div style={{ fontSize: 13, color: '#e6e6e6', marginTop: 6 }}>
          Решено {last.solved_tasks} из {last.attempted_tasks}{' '}
          {plural(last.attempted_tasks, 'задачи', 'задач', 'задач')}
          <span style={{ color: '#a9b1bb' }}> · с первой попытки {last.first_try_rate}%</span>
        </div>
      ) : (
        <div style={{ fontSize: 13, color: '#ffa500', marginTop: 6 }}>
          {last.attempted_tasks} {plural(last.attempted_tasks, 'решение ждёт', 'решения ждут', 'решений ждут')} проверки
        </div>
      )}
    </div>
  )
}

/** Содержимое личной карточки. Одно для ученика, учителя и админа. */
export function UserCardContent({
  data,
  error,
  search,
  sortBy,
  order,
  roleFallback = 'Пользователь',
  onSearchChange,
  onSortChange,
  onToggleOrder,
  onOpenAllSubmissions,
  onClose,
}: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const stats = data.stats

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {data.user.full_name || data.user.username}
            <span style={{ fontSize: 14, fontWeight: 600, color: '#f39c12' }}>
              Рейтинг: {data.user.rating ?? 0}
            </span>
            {typeof data.user.rank === 'number' && (
              <span style={{ fontSize: 14, fontWeight: 600, color: '#17a2b8' }}>Место: {data.user.rank}</span>
            )}
          </h3>
          <div style={{ color: '#a9b1bb', fontSize: 13, marginTop: 4 }}>
            {data.user.username} · {roleLabel(data.user.role, roleFallback)} ·{' '}
            {data.user.user_class && <span style={{ color: '#f39c12' }}>Класс: {data.user.user_class} · </span>}
            <span style={{ color: data.user.is_active ? '#3dd179' : '#dc3545' }}>
              {data.user.is_active ? 'Активен' : 'Заблокирован'}
            </span>
          </div>
          <div style={{ color: '#888', fontSize: 12, marginTop: 2 }}>
            Регистрация: {formatDateTime(data.user.created_at)}
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#a9b1bb', fontSize: 22, cursor: 'pointer' }}
          >
            ×
          </button>
        )}
      </div>

      {error && <div style={{ color: '#dc3545', marginBottom: 12 }}>{error}</div>}

      <LastSessionBlock data={data} />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <StatCard
          label="Решено задач"
          value={stats.solved_tasks}
          hint={`из ${stats.attempted_tasks} начатых`}
          color="#3dd179"
        />
        <StatCard
          label="С первой попытки"
          value={`${stats.first_try_rate}%`}
          hint={`${stats.first_try_solved} из ${stats.graded_tasks} проверенных`}
          color="#17a2b8"
        />
        <StatCard
          label="Задачи с кодом"
          value={stats.solved_code_tasks}
          hint={
            stats.attempted_code_tasks
              ? `из ${stats.attempted_code_tasks} начатых`
              : 'написал программу'
          }
          color="#007bff"
        />
        <StatCard
          label="Задачи-тесты"
          value={stats.solved_quiz_tasks}
          hint={
            stats.attempted_quiz_tasks
              ? `из ${stats.attempted_quiz_tasks} начатых`
              : 'выбрал ответ'
          }
          color="#f39c12"
        />
      </div>

      {data.achievements && (
        <div
          style={{
            backgroundColor: '#101a2a',
            border: '1px solid #1e2d3d',
            borderRadius: 10,
            padding: '12px 14px',
            marginBottom: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 10,
              flexWrap: 'wrap',
              marginBottom: 10,
            }}
          >
            <h4 style={{ margin: 0 }}>Достижения</h4>
            <span style={{ fontSize: 12, color: '#a9b1bb' }}>
              {data.achievements.earned} из {data.achievements.total} · +
              {data.achievements.stars} ★
              {data.streak
                ? ` · серия ${data.streak.current} (лучшая ${data.streak.best})`
                : ''}
            </span>
          </div>
          <EarnedAchievementsStrip
            items={(data.achievements.recent || []).slice(0, 6)}
            totalEarned={data.achievements.earned}
          />
        </div>
      )}

      {stats.pending_submissions > 0 && (
        <div
          style={{
            backgroundColor: 'rgba(255, 165, 0, 0.1)',
            border: '1px solid rgba(255, 165, 0, 0.35)',
            color: '#ffa500',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          {stats.pending_submissions}{' '}
          {plural(stats.pending_submissions, 'решение ждёт', 'решения ждут', 'решений ждут')} проверки учителя
        </div>
      )}

      <div style={{ marginBottom: 14 }}>
        <h4 style={{ margin: '0 0 4px' }}>График активности</h4>
        <CardChart
          submissions={data.submissions}
          lessonProgress={data.lesson_progress}
          languagesProgress={data.languages_progress}
        />
      </div>

      <details style={{ marginBottom: 14, fontSize: 12, color: '#a9b1bb' }}>
        <summary style={{ cursor: 'pointer' }}>Как это считается</summary>
        <ul style={{ margin: '8px 0 0 18px', padding: 0, lineHeight: 1.7 }}>
          <li>«Решено задач» — разные задачи, где ты дал правильный ответ хотя бы раз.</li>
          <li>«С первой попытки» — задачи, где первый же проверенный ответ был верным.</li>
          <li>«Задачи с кодом» — задачи, где нужно написать программу.</li>
          <li>«Задачи-тесты» — задачи, где нужно выбрать или ввести ответ.</li>
          <li>«Занятие» — неделя, в которую ты присылал решения. У тебя одно занятие в неделю.</li>
          <li>На графике высота столбика — все задачи урока. Зелёным — решённые задачи с кодом, синим — решённые тесты, серым — то, что ещё впереди.</li>
        </ul>
      </details>

      <button
        className="btn"
        onClick={() => setDetailsOpen((value) => !value)}
        style={{
          backgroundColor: '#101a2a',
          color: '#e6e6e6',
          border: '1px solid #243049',
          fontSize: 13,
          marginBottom: detailsOpen ? 16 : 0,
        }}
      >
        {detailsOpen ? 'Свернуть' : 'Подробнее'}
      </button>

      {detailsOpen && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
            <h4 style={{ margin: 0 }}>Прогресс по урокам</h4>
            <span style={{ fontSize: 12, color: '#a9b1bb' }}>
              Начато уроков: {stats.lessons_started} из {stats.lessons_total}
            </span>
          </div>
          <LessonProgress items={data.lesson_progress || []} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
            <h4 style={{ margin: 0 }}>Решения</h4>
            {onOpenAllSubmissions && (
              <button
                className="btn"
                onClick={onOpenAllSubmissions}
                style={{ backgroundColor: '#007bff', color: '#fff', fontSize: 12, padding: '4px 10px' }}
              >
                Все решения
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="input"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Поиск по уроку, заданию или языку"
              style={{ flex: 1, minWidth: 180, fontSize: 12 }}
            />
            <select
              className="input"
              value={sortBy}
              onChange={(event) => onSortChange(event.target.value)}
              style={{ width: 160, fontSize: 12 }}
            >
              <option value="created_at">Дата</option>
              <option value="lesson_title">Урок</option>
              <option value="task_title">Задание</option>
              <option value="language">Язык</option>
              <option value="status">Статус</option>
            </select>
            <button
              className="btn"
              onClick={onToggleOrder}
              style={{ backgroundColor: '#17a2b8', color: '#fff', fontSize: 12, whiteSpace: 'nowrap' }}
            >
              {order === 'asc' ? '↑ По возрастанию' : '↓ По убыванию'}
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ backgroundColor: '#101a2a' }}>
                  <th style={thStyle}>Язык</th>
                  <th style={thStyle}>Урок</th>
                  <th style={thStyle}>Задание</th>
                  <th style={thStyle}>Попытки</th>
                  <th style={thStyle}>Результат</th>
                  <th style={thStyle}>Дата</th>
                </tr>
              </thead>
              <tbody>
                {data.submissions.map((submission) => (
                  <tr key={submission.id} style={{ borderBottom: '1px solid #1e2d3d' }}>
                    <td style={tdStyle}>{submission.language || '-'}</td>
                    <td style={tdStyle}>{submission.lesson_title}</td>
                    <td style={tdStyle}>{submission.task_title}</td>
                    <td style={{ ...tdStyle, color: '#a9b1bb' }}>{submission.attempts ?? 1}</td>
                    <td style={{ ...tdStyle, color: resultColor(submission) }}>
                      {resultLabel(submission)}
                    </td>
                    <td style={tdStyle}>{formatDateTime(submission.created_at)}</td>
                  </tr>
                ))}
                {data.submissions.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: 16, textAlign: 'center', color: '#888' }}>
                      Нет решений
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
