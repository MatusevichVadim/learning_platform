import { useEffect, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getMyCard, getProfileSubmissions, getProfileSubmissionDetail } from '../api'
import type { CardData } from '../api'
import CardChart from './CardChart'
import { AchievementsTab, EarnedAchievementsStrip } from './AchievementsTab'
import { formatDate, formatDateTime } from '../utils/date'
import { pageNumbers } from '../utils/pagination'

type Submission = {
  id: number
  task_id: number
  task_title: string
  lesson_title: string
  language: string
  code?: string
  answer?: string
  is_correct: boolean
  result?: string | object
  status: string
  created_at: string
}

type TabKey = 'overview' | 'achievements' | 'submissions'

const TAB_LABELS: Record<TabKey, string> = {
  overview: 'Обзор',
  achievements: 'Достижения',
  submissions: 'Решения',
}

function parseTab(value: string | null): TabKey {
  if (value === 'achievements' || value === 'submissions' || value === 'overview') return value
  return 'overview'
}

/**
 * Обзор, достижения и история решений. Одинаково для страницы и модалки.
 * На странице вкладка живёт в `?tab=`, в модалке — только в локальном состоянии,
 * чтобы не менять адрес чужой страницы.
 */
export default function ProfileContent({ syncUrl = false }: { syncUrl?: boolean }) {
  // Плитки, языки, график и достижения берутся из карточки — того же расчёта,
  // что в админке и у учителя. Иначе цифры здесь и в карточке расходились бы.
  const [searchParams, setSearchParams] = useSearchParams()
  const [localTab, setLocalTab] = useState<TabKey>('overview')
  const activeTab = syncUrl ? parseTab(searchParams.get('tab')) : localTab
  const [card, setCard] = useState<CardData | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize] = useState(20)
  const [statusFilter, setStatusFilter] = useState('')
  const [languageFilter, setLanguageFilter] = useState('')
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadCard()
  }, [])

  useEffect(() => {
    loadSubmissions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, languageFilter])

  function setTab(tab: TabKey) {
    if (!syncUrl) {
      setLocalTab(tab)
      return
    }
    const next = new URLSearchParams(searchParams)
    if (tab === 'overview') next.delete('tab')
    else next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }

  async function loadCard() {
    const data = await getMyCard()
    setCard(data)
  }

  async function loadSubmissions() {
    setLoading(true)
    try {
      const params: any = { page, page_size: pageSize }
      if (statusFilter) params.status = statusFilter
      if (languageFilter) params.language = languageFilter
      const data = await getProfileSubmissions(params)
      setSubmissions(data.data)
      setTotal(data.total)
    } finally {
      setLoading(false)
    }
  }

  async function viewSubmissionDetail(submissionId: number) {
    const data = await getProfileSubmissionDetail(submissionId)
    setSelectedSubmission(data)
  }

  function getStatusLabel(status: string, isCorrect: boolean) {
    if (status === 'pending') return 'Ожидает проверки'
    if (isCorrect) return 'Принято'
    return 'Неправильный ответ'
  }

  function getStatusColor(status: string, isCorrect: boolean) {
    if (status === 'pending') return '#ffc107'
    if (isCorrect) return '#3dd179'
    return '#dc3545'
  }

  const totalPages = Math.ceil(total / pageSize)

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Разделы профиля" style={{ marginBottom: 20 }}>
        {(Object.keys(TAB_LABELS) as TabKey[]).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            className="tab"
            onClick={() => setTab(tab)}
            style={{
              backgroundColor: activeTab === tab ? '#3dd179' : '#101a2a',
              color: activeTab === tab ? '#092013' : '#e6edf3',
              fontWeight: activeTab === tab ? 'bold' : 'normal',
            }}
          >
            {TAB_LABELS[tab]}
            {tab === 'achievements' && card
              ? ` · ${card.achievements.earned}/${card.achievements.total}`
              : ''}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <>
          {/* Last session */}
          {card?.last_session && (
            <div
              className="card"
              style={{
                marginBottom: 24,
                borderLeft: '3px solid #17a2b8',
                display: 'flex',
                gap: 16,
                flexWrap: 'wrap',
                alignItems: 'baseline',
              }}
            >
              <span style={{ color: '#a9b1bb', fontSize: 13 }}>
                {'Последнее занятие · '}
                {formatDate(card.last_session.date)}
              </span>
              <strong style={{ fontSize: 15 }}>{card.last_session.lesson_title}</strong>
              <span style={{ color: '#a9b1bb', fontSize: 13 }}>
                {`Решено ${card.last_session.solved_tasks} из ${card.last_session.attempted_tasks} задач`}
                {card.last_session.graded_tasks > 0
                  ? ` · с первой попытки ${card.last_session.first_try_rate}%`
                  : ''}
              </span>
            </div>
          )}

          {/* Statistics Cards: одна строка из 7 плиток; на узком экране — горизонтальная прокрутка */}
          {card && (() => {
            const solved = card.stats.solved_tasks
            const notFirstTry = Math.max(0, solved - card.stats.first_try_solved)
            const notFirstTryRate = solved > 0 ? Math.round((notFirstTry / solved) * 100) : 0
            const tileStyle: CSSProperties = { textAlign: 'center', padding: '12px 8px' }
            const valueStyle = (color: string): CSSProperties => ({
              fontSize: 24,
              fontWeight: 'bold',
              color,
            })
            const labelStyle: CSSProperties = { color: '#888', fontSize: 12 }
            const hintStyle: CSSProperties = { color: '#6f7b8a', fontSize: 11, marginTop: 4 }

            return (
              <div style={{ overflowX: 'auto', marginBottom: 24 }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(112px, 1fr))',
                    gap: 10,
                  }}
                >
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#f39c12')}>{card.user.rating ?? 0}</div>
                    <div style={labelStyle}>{'Рейтинг'}</div>
                    <div style={hintStyle}>
                      {card.user.rank ? `место ${card.user.rank}` : 'место появится позже'}
                    </div>
                  </div>
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#3dd179')}>{solved}</div>
                    <div style={labelStyle}>{'Решено задач'}</div>
                    <div style={hintStyle}>{`из ${card.stats.attempted_tasks} начатых`}</div>
                  </div>
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#17a2b8')}>{card.stats.first_try_rate}%</div>
                    <div style={labelStyle}>{'С первой попытки'}</div>
                    <div style={hintStyle}>
                      {`${card.stats.first_try_solved} из ${card.stats.graded_tasks} проверенных`}
                    </div>
                  </div>
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#ff8a65')}>{notFirstTryRate}%</div>
                    <div style={labelStyle}>{'Не с первой попытки'}</div>
                    <div style={hintStyle}>{`${notFirstTry} из ${solved} решённых`}</div>
                  </div>
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#007bff')}>{card.stats.solved_code_tasks}</div>
                    <div style={labelStyle}>{'Задачи с кодом'}</div>
                    <div style={hintStyle}>
                      {card.stats.attempted_code_tasks
                        ? `из ${card.stats.attempted_code_tasks} начатых`
                        : 'написал программу'}
                    </div>
                  </div>
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#f39c12')}>{card.stats.solved_quiz_tasks}</div>
                    <div style={labelStyle}>{'Задачи-тесты'}</div>
                    <div style={hintStyle}>
                      {card.stats.attempted_quiz_tasks
                        ? `из ${card.stats.attempted_quiz_tasks} начатых`
                        : 'выбрал ответ'}
                    </div>
                  </div>
                  <div className="card" style={tileStyle}>
                    <div style={valueStyle('#b06cff')}>{card.achievements.earned}</div>
                    <div style={labelStyle}>{'Достижений'}</div>
                    <div style={hintStyle}>
                      {`из ${card.achievements.total} · +${card.achievements.stars} ★`}
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Earned achievements */}
          {card && (
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="ach-block-head">
                <div>
                  <h3 style={{ margin: 0 }}>{'Полученные достижения'}</h3>
                  <div className="ach-block-sub">
                    {card.streak.current > 0
                      ? `Серия без ошибок: ${card.streak.current} · лучшая ${card.streak.best}`
                      : 'Звёзды за достижения входят в рейтинг и не отбираются'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setTab('achievements')}
                  style={{ backgroundColor: '#b06cff', color: '#fff', fontSize: 13 }}
                >
                  {'Все достижения →'}
                </button>
              </div>
              <EarnedAchievementsStrip
                items={card.achievements.recent}
                totalEarned={card.achievements.earned}
                onMore={() => setTab('achievements')}
              />
            </div>
          )}

          {/* Activity chart — right under the tiles, so a parent sees it at once */}
          {card && (
            <div className="card" style={{ marginBottom: 24 }}>
              <h3 style={{ marginBottom: 8 }}>{'График активности'}</h3>
              <CardChart
                submissions={card.submissions || []}
                lessonProgress={card.lesson_progress}
                languagesProgress={card.languages_progress}
              />
            </div>
          )}

          {/* Languages Progress */}
          {card && Object.keys(card.languages_progress).length > 0 && (
            <div className="card" style={{ marginBottom: 24 }}>
              <h3>Прогресс по языкам</h3>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
                {Object.entries(card.languages_progress).map(([lang, data]) => (
                  <div
                    key={lang}
                    style={{ backgroundColor: '#101a2a', padding: '12px 20px', borderRadius: 8 }}
                  >
                    <div style={{ fontWeight: 'bold', textTransform: 'capitalize' }}>{lang}</div>
                    <div style={{ color: '#3dd179' }}>
                      Решено: {data.solved}
                      {data.total ? ` из ${data.total}` : ''}
                    </div>
                    {data.total ? (
                      <div style={{ color: '#6f7b8a', fontSize: 12, marginTop: 4 }}>
                        {'задач в начатых уроках'}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'achievements' && (
        <>
          {card ? (
            <AchievementsTab achievements={card.achievements} streak={card.streak} />
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: 20 }}>
              {'Загрузка...'}
            </div>
          )}
        </>
      )}

      {activeTab === 'submissions' && (
        <div className="card">
          <h3>{'История решений'}</h3>

          {/* Filters */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <select
              className="input"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              style={{ width: 'auto' }}
            >
              <option value="">Все статусы</option>
              <option value="accepted">{'Принято'}</option>
              <option value="wrong_answer">{'Неправильный ответ'}</option>
              <option value="pending">{'Ожидает проверки'}</option>
            </select>
            <input
              className="input"
              value={languageFilter}
              onChange={(e) => {
                setLanguageFilter(e.target.value)
                setPage(1)
              }}
              placeholder="Язык (python, csharp)"
              style={{ width: 200 }}
            />
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 20 }}>{'Загрузка...'}</div>
          ) : (
            <>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#101a2a' }}>
                      <th style={{ padding: 10, textAlign: 'left' }}>{'Дата'}</th>
                      <th style={{ padding: 10, textAlign: 'left' }}>{'Урок'}</th>
                      <th style={{ padding: 10, textAlign: 'left' }}>{'Задача'}</th>
                      <th style={{ padding: 10, textAlign: 'left' }}>{'Язык'}</th>
                      <th style={{ padding: 10, textAlign: 'left' }}>{'Статус'}</th>
                      <th style={{ padding: 10, textAlign: 'left' }}>{'Действия'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((sub) => (
                      <tr key={sub.id} style={{ borderBottom: '1px solid #1e2d3d' }}>
                        <td style={{ padding: 10 }}>{formatDateTime(sub.created_at)}</td>
                        <td style={{ padding: 10 }}>{sub.lesson_title}</td>
                        <td style={{ padding: 10 }}>{sub.task_title}</td>
                        <td style={{ padding: 10, textTransform: 'capitalize' }}>
                          {sub.language}
                        </td>
                        <td style={{ padding: 10 }}>
                          <span
                            style={{
                              color: getStatusColor(sub.status, sub.is_correct),
                              fontWeight: 'bold',
                            }}
                          >
                            {getStatusLabel(sub.status, sub.is_correct)}
                          </span>
                        </td>
                        <td style={{ padding: 10 }}>
                          <button
                            className="btn"
                            onClick={() => viewSubmissionDetail(sub.id)}
                            style={{ padding: '4px 12px', fontSize: 12 }}
                          >
                            {'Посмотреть код'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {submissions.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ padding: 20, textAlign: 'center', color: '#888' }}>
                          {'Нет данных'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div
                  style={{
                    marginTop: 16,
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    alignItems: 'center',
                  }}
                >
                  <button
                    className="btn"
                    style={{ backgroundColor: '#3dd179', color: '#092013' }}
                    disabled={page <= 1}
                    onClick={() => setPage(Math.max(1, page - 1))}
                  >
                    пред
                  </button>
                  {pageNumbers(page, totalPages).map((p, index) =>
                    p === '…' ? (
                      <span key={`ellipsis-${index}`}>...</span>
                    ) : (
                      <button
                        key={p}
                        className="btn"
                        style={{
                          backgroundColor: p === page ? '#2eb85c' : '#3dd179',
                          color: '#092013',
                        }}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </button>
                    ),
                  )}
                  <button
                    className="btn"
                    style={{ backgroundColor: '#3dd179', color: '#092013' }}
                    disabled={page >= totalPages}
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                  >
                    след
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Submission Detail Modal */}
      {selectedSubmission && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1200,
            padding: 20,
          }}
          onClick={() => setSelectedSubmission(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: 800, maxHeight: '90vh', overflow: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <h3>
                {selectedSubmission.task_title} - {selectedSubmission.lesson_title}
              </h3>
              <button
                className="btn"
                onClick={() => setSelectedSubmission(null)}
                style={{ backgroundColor: '#6c757d' }}
              >
                {'Закрыть'}
              </button>
            </div>

            <div style={{ marginBottom: 12 }}>
              <strong>{'Статус'}:</strong>{' '}
              <span
                style={{
                  color: getStatusColor(selectedSubmission.status, selectedSubmission.is_correct),
                }}
              >
                {getStatusLabel(selectedSubmission.status, selectedSubmission.is_correct)}
              </span>
            </div>

            <div style={{ marginBottom: 12 }}>
              <strong>{'Язык'}:</strong> {selectedSubmission.language}
            </div>

            <div style={{ marginBottom: 12 }}>
              <strong>{'Дата'}:</strong> {formatDateTime(selectedSubmission.created_at)}
            </div>

            {selectedSubmission.code && (
              <div style={{ marginBottom: 12 }}>
                <strong>Код:</strong>
                <pre
                  style={{
                    backgroundColor: '#0d1117',
                    padding: 12,
                    borderRadius: 6,
                    overflow: 'auto',
                    marginTop: 8,
                    color: '#e6edf3',
                  }}
                >
                  {selectedSubmission.code}
                </pre>
              </div>
            )}

            {selectedSubmission.answer && (
              <div style={{ marginBottom: 12 }}>
                <strong>Ответ:</strong>
                <pre
                  style={{
                    backgroundColor: '#0d1117',
                    padding: 12,
                    borderRadius: 6,
                    overflow: 'auto',
                    marginTop: 8,
                    color: '#e6edf3',
                  }}
                >
                  {selectedSubmission.answer}
                </pre>
              </div>
            )}

            {selectedSubmission.result && (
              <div style={{ marginBottom: 12 }}>
                <strong>Результат:</strong>
                <pre
                  style={{
                    backgroundColor: '#0d1117',
                    padding: 12,
                    borderRadius: 6,
                    overflow: 'auto',
                    marginTop: 8,
                    color: '#e6edf3',
                  }}
                >
                  {typeof selectedSubmission.result === 'string'
                    ? selectedSubmission.result
                    : JSON.stringify(selectedSubmission.result, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
