import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { adminSubmissions, adminUsers, logout } from '../../api'
import { useState as useS } from 'react'
import axios from 'axios'
import LearnTab from './LearnTab'
import TasksTab from './TasksTab'
import LessonsTab from './LessonsTab'
import LanguagesTab from './LanguagesTab'
import SubmissionsTab from './SubmissionsTab'
import UsersTab from './UsersTab'
import TeachersTab from './TeachersTab'
import AdminAchievementsTab from './AchievementsTab'
import LeaderboardModal from '../../components/LeaderboardModal'

type AdminTab = 'learn' | 'tables' | 'manage'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const [users, setUsers] = useState<any[]>([])
  const [subs, setSubs] = useState<any[]>([])
  const [lessonForm, setLessonForm] = useS({ language: 'python', title: '', order_index: 1 })
  const [taskForm, setTaskForm] = useS({ lesson_id: 1, title: '', description: '', kind: 'quiz', test_spec: '' })
  const [creator, setCreator] = useS<{ language: 'python'|'csharp'; lessonId?: number; type?: 'quiz'|'code'; title: string; description: string; options: string[]; correct?: string; tests: string }>({ language: 'python', title: '', description: '', options: ['', '', '', ''], tests: '' })
  const [updateTaskForm, setUpdateTaskForm] = useS({ id: 1, title: '', description: '', kind: 'quiz', test_spec: '' })
  const [view, setView] = useS<'add' | 'update'>('add')
  const [section, setSection] = useS<'tasks' | 'lessons' | 'languages' | 'users' | 'teachers' | 'achievements'>('languages')
  // При входе в админку всегда открываем «Результаты»; вкладку можно передать
  // состоянием при возврате из просмотра урока.
  const requestedTab = (location.state as { tab?: AdminTab } | null)?.tab
  const [adminTab, setAdminTab] = useS<AdminTab>(requestedTab === 'learn' ? 'learn' : 'tables')
  const [showLeaderboard, setShowLeaderboard] = useState(false)

  // Pagination and filtering state
  const [currentPage, setCurrentPage] = useState(1)
  const [filteredUser, setFilteredUser] = useState<string | null>(null)
  const recordsPerPage = 50

  useEffect(() => {
    adminUsers().then(setUsers)
    adminSubmissions().then(res => setSubs(res.data))
  }, [])

  // Filter submissions by user if filteredUser is set
  const filteredSubs = filteredUser ? subs.filter(s => s.user_name === filteredUser) : subs

  // Pagination calculations
  const totalPages = Math.ceil(filteredSubs.length / recordsPerPage)
  const paginatedSubs = filteredSubs.slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage)

  // Handle username click to filter
  function onUserClick(userName: string) {
    setFilteredUser(userName)
    setCurrentPage(1)
  }

  // Clear user filter
  function clearFilter() {
    setFilteredUser(null)
    setCurrentPage(1)
  }

  // Logout function
  function handleLogout() {
    logout().finally(() => navigate('/'))
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1>Админ панель</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setShowLeaderboard(true)} style={{ backgroundColor: '#f39c12', color: '#000' }}>
            Лидерборд
          </button>
          <button className="btn" onClick={handleLogout} style={{ backgroundColor: '#dc3545' }}>
            Выйти
          </button>
        </div>
      </div>
      <div className="tabs" style={{ justifyContent: 'flex-start' }}>
        <button
          className="tab"
          onClick={() => setAdminTab('learn')}
          style={{
            backgroundColor: adminTab === 'learn' ? '#3dd179' : '#101a2a',
            color: adminTab === 'learn' ? '#092013' : '#e6edf3',
            fontWeight: adminTab === 'learn' ? 'bold' : 'normal'
          }}
        >
          Уроки
        </button>
        <button
          className="tab"
          onClick={() => setAdminTab('tables')}
          style={{
            backgroundColor: adminTab === 'tables' ? '#3dd179' : '#101a2a',
            color: adminTab === 'tables' ? '#092013' : '#e6edf3',
            fontWeight: adminTab === 'tables' ? 'bold' : 'normal'
          }}
        >
          Результаты
        </button>
        <button
          className="tab"
          onClick={() => setAdminTab('manage')}
          style={{
            backgroundColor: adminTab === 'manage' ? '#3dd179' : '#101a2a',
            color: adminTab === 'manage' ? '#092013' : '#e6edf3',
            fontWeight: adminTab === 'manage' ? 'bold' : 'normal'
          }}
        >
          Управление
        </button>
      </div>

      {adminTab === 'learn' && <LearnTab />}

      {adminTab === 'tables' && (
        <div className="card">
          <SubmissionsTab />
        </div>
      )}

      {adminTab === 'manage' && (
        <div className="card" style={{ marginTop: 24 }}>
        <div className="tabs" style={{ justifyContent: 'flex-start' }}>
          <button
            className="tab"
            onClick={() => setSection('languages')}
            style={{
              backgroundColor: section === 'languages' ? '#3dd179' : '#101a2a',
              color: section === 'languages' ? '#092013' : '#e6edf3',
              fontWeight: section === 'languages' ? 'bold' : 'normal'
            }}
          >
            Языки
          </button>
          <button
            className="tab"
            onClick={() => setSection('lessons')}
            style={{
              backgroundColor: section === 'lessons' ? '#3dd179' : '#101a2a',
              color: section === 'lessons' ? '#092013' : '#e6edf3',
              fontWeight: section === 'lessons' ? 'bold' : 'normal'
            }}
          >
            Уроки
          </button>
          <button
            className="tab"
            onClick={() => setSection('tasks')}
            style={{
              backgroundColor: section === 'tasks' ? '#3dd179' : '#101a2a',
              color: section === 'tasks' ? '#092013' : '#e6edf3',
              fontWeight: section === 'tasks' ? 'bold' : 'normal'
            }}
          >
            Задания
          </button>
          <button
            className="tab"
            onClick={() => setSection('users')}
            style={{
              backgroundColor: section === 'users' ? '#3dd179' : '#101a2a',
              color: section === 'users' ? '#092013' : '#e6edf3',
              fontWeight: section === 'users' ? 'bold' : 'normal'
            }}
          >
            Пользователи
          </button>
          <button
            className="tab"
            onClick={() => setSection('teachers')}
            style={{
              backgroundColor: section === 'teachers' ? '#3dd179' : '#101a2a',
              color: section === 'teachers' ? '#092013' : '#e6edf3',
              fontWeight: section === 'teachers' ? 'bold' : 'normal'
            }}
          >
            Учителя
          </button>
          <button
            className="tab"
            onClick={() => setSection('achievements')}
            style={{
              backgroundColor: section === 'achievements' ? '#3dd179' : '#101a2a',
              color: section === 'achievements' ? '#092013' : '#e6edf3',
              fontWeight: section === 'achievements' ? 'bold' : 'normal'
            }}
          >
            Достижения
          </button>
        </div>
        {section === 'languages' && (
          <LanguagesTab />
        )}
        {section === 'tasks' && (
          <div>
            <h2>Задания</h2>
            <div className="tabs">
              <button
                className="tab"
                onClick={() => setView('add')}
                style={{
                  backgroundColor: view === 'add' ? '#3dd179' : '#101a2a',
                  color: view === 'add' ? '#092013' : '#e6edf3',
                  fontWeight: view === 'add' ? 'bold' : 'normal'
                }}
              >
                Добавить
              </button>
              <button
                className="tab"
                onClick={() => setView('update')}
                style={{
                  backgroundColor: view === 'update' ? '#3dd179' : '#101a2a',
                  color: view === 'update' ? '#092013' : '#e6edf3',
                  fontWeight: view === 'update' ? 'bold' : 'normal'
                }}
              >
                Изменить
              </button>
            </div>
            <TasksTab view={view} />
          </div>
        )}
        {section === 'lessons' && (
          <div>
            <h2>Уроки</h2>
            <LessonsTab onSelectLesson={(id: number) => { setSection('tasks') }} />
          </div>
        )}
        {section === 'users' && (
          <UsersTab />
        )}
        {section === 'teachers' && (
          <TeachersTab />
        )}
        {section === 'achievements' && (
          <AdminAchievementsTab />
        )}
        </div>
      )}

      {showLeaderboard && <LeaderboardModal onClose={() => setShowLeaderboard(false)} />}
    </div>
  )
}
