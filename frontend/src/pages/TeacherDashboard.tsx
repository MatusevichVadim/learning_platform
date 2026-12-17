import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logout, teacherGetClasses, teacherListLanguages } from '../api'
import LeaderboardModal from '../components/LeaderboardModal'
import { LessonsTab } from './teacher/LessonsTab'
import { ManagementTab } from './teacher/ManagementTab'
import { ResultsTab } from './teacher/ResultsTab'
import { useTeacherResults } from './teacher/useTeacherResults'
import { useTeacherStudents } from './teacher/useTeacherStudents'
import type { Language } from './teacher/types'

type Tab = 'lessons' | 'results' | 'management'

function savedTab(): Tab {
  try {
    const raw = localStorage.getItem('user')
    const userId = raw ? (JSON.parse(raw)?.id != null ? String(JSON.parse(raw).id) : 'guest') : 'guest'
    const saved = localStorage.getItem(`teacherActiveTab_${userId}`)
    return (saved as Tab) || 'lessons'
  } catch {
    return 'lessons'
  }
}

const TAB_LABELS: [Tab, string][] = [
  ['lessons', 'Уроки'],
  ['results', 'Результаты'],
  ['management', 'Управление'],
]

export default function TeacherDashboard() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<Tab>(savedTab)
  const [classes, setClasses] = useState<string[]>([])
  const [languages, setLanguages] = useState<Language[]>([])
  const [message, setMessage] = useState('')
  const [reviewToast, setReviewToast] = useState('')
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Тост показывается всем вкладкам: проверка решения и правки ученика.
  function showToast(text: string) {
    setReviewToast(text)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setReviewToast(''), 3200)
  }

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  async function loadClasses() {
    try {
      setClasses(await teacherGetClasses())
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки классов')
    }
  }

  async function loadLanguages() {
    try {
      setLanguages(await teacherListLanguages())
    } catch (err: any) {
      setMessage(err.response?.data?.detail || 'Ошибка загрузки языков')
    }
  }

  useEffect(() => {
    loadClasses()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user')
      const userId = raw ? (JSON.parse(raw)?.id != null ? String(JSON.parse(raw).id) : 'guest') : 'guest'
      localStorage.setItem(`teacherActiveTab_${userId}`, activeTab)
    } catch {
      // приватный режим браузера может запрещать запись
    }
  }, [activeTab])

  useEffect(() => {
    if (activeTab === 'lessons' && languages.length === 0) loadLanguages()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  const results = useTeacherResults({ activeTab, setMessage, showToast })
  const students = useTeacherStudents({
    enabled: activeTab === 'management',
    classes,
    languages,
    setMessage,
    showToast,
    loadLanguages,
  })

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ margin: 0 }}>Панель учителя</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <span style={{ fontSize: 14, color: '#a9b1bb' }}>
            Назначенные классы: {classes.length > 0 ? classes.join(', ') : 'нет'}
          </span>
          <button
            className="btn"
            onClick={() => setShowLeaderboard(true)}
            style={{ backgroundColor: '#f39c12', color: '#000' }}
          >
            Лидерборд
          </button>
          <button className="btn" onClick={() => logout().finally(() => navigate('/'))} style={{ backgroundColor: '#dc3545' }}>
            Выйти
          </button>
        </div>
      </div>

      {showLeaderboard && <LeaderboardModal onClose={() => setShowLeaderboard(false)} />}

      <div className="tabs" style={{ justifyContent: 'flex-start', marginBottom: 16 }}>
        {TAB_LABELS.map(([tab, label]) => (
          <button
            key={tab}
            className="tab"
            onClick={() => setActiveTab(tab)}
            style={{
              backgroundColor: activeTab === tab ? '#3dd179' : '#101a2a',
              color: activeTab === tab ? '#092013' : '#e6edf3',
              fontWeight: activeTab === tab ? 'bold' : 'normal',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {reviewToast && (
        <div
          style={{
            position: 'fixed',
            top: 10,
            right: 10,
            backgroundColor: '#3dd179',
            color: 'white',
            padding: '8px 16px',
            borderRadius: 4,
            zIndex: 1000,
          }}
        >
          {reviewToast}
        </div>
      )}

      {activeTab === 'lessons' && <LessonsTab languages={languages} onError={setMessage} />}
      {activeTab === 'results' && <ResultsTab state={results} />}
      {activeTab === 'management' && (
        <ManagementTab state={students} classes={classes} languages={languages} message={message} />
      )}
    </div>
  )
}
