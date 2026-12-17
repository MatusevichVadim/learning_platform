import type { UsersAdminState } from './useUsersAdmin'
import type { AdminUser } from './types'
import { formatDateTime } from '../../../utils/date'

type Props = {
  state: UsersAdminState
  onOpenCard: (user: AdminUser) => void
  onOpenLanguageModal: (user: AdminUser) => void
}

const thStyle = { padding: 10, textAlign: 'left' } as const
const tdStyle = { padding: 10 } as const

const actionStyle = { padding: '4px 8px', fontSize: 12 } as const
const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 4,
  width: '100%',
} as const

export function UsersTable({ state: s, onOpenCard, onOpenLanguageModal }: Props) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ backgroundColor: '#101a2a' }}>
            <th style={thStyle}>ID</th>
            <th style={thStyle}>Логин</th>
            <th style={thStyle}>ФИО</th>
            <th style={thStyle}>Роль</th>
            <th style={thStyle}>Класс</th>
            <th style={thStyle}>Активен</th>
            <th style={thStyle}>Рейтинг</th>
            <th style={thStyle}>Дата создания</th>
            <th style={thStyle}>Действия</th>
          </tr>
        </thead>
        <tbody>
          {s.users.map((user) => (
            <tr key={user.id} style={{ borderBottom: '1px solid #1e2d3d' }}>
              <td style={tdStyle}>{user.id}</td>
              <td style={tdStyle}>{user.username}</td>
              <td style={tdStyle}>{user.full_name || '-'}</td>
              <td style={tdStyle}>
                {user.role === 'admin' ? 'Администратор' : user.role === 'teacher' ? 'Учитель' : 'Пользователь'}
              </td>
              <td style={tdStyle}>{user.user_class || '-'}</td>
              <td style={tdStyle}>
                <span style={{ color: user.is_active ? '#3dd179' : '#dc3545' }}>
                  {user.is_active ? 'Активен' : 'Заблокирован'}
                </span>
              </td>
              <td style={tdStyle}>
                <span style={{ fontWeight: 700, color: '#f39c12' }}>
                  {(user.rating ?? 0) + (user.rating_bonus ?? 0)}
                </span>
              </td>
              <td style={tdStyle}>{formatDateTime(user.created_at)}</td>
              <td style={tdStyle}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={gridStyle}>
                    <button
                      className="btn"
                      onClick={() => onOpenCard(user)}
                      style={{ ...actionStyle, backgroundColor: '#17a2b8', color: '#fff' }}
                    >
                      Личная карточка
                    </button>
                    {user.role === 'user' && (
                      <button
                        className="btn"
                        onClick={() => onOpenLanguageModal(user)}
                        style={{ ...actionStyle, backgroundColor: '#6f42c1', color: '#fff' }}
                      >
                        Назначить языки
                      </button>
                    )}
                  </div>
                  <div style={gridStyle}>
                    <button className="btn" onClick={() => s.openEditModal(user)} style={actionStyle}>
                      Редактировать
                    </button>
                    <button
                      className="btn"
                      onClick={() => s.setResetPasswordId(user.id)}
                      style={{ ...actionStyle, backgroundColor: '#ffc107', color: '#000' }}
                    >
                      Сбросить пароль
                    </button>
                  </div>
                  <div style={gridStyle}>
                    <button
                      className="btn"
                      onClick={() => s.toggleStatus(user.id)}
                      style={{
                        ...actionStyle,
                        backgroundColor: user.is_active ? '#dc3545' : '#3dd179',
                        color: user.is_active ? '#fff' : '#092013',
                      }}
                    >
                      {user.is_active ? 'Заблокировать' : 'Разблокировать'}
                    </button>
                    <button
                      className="btn"
                      onClick={() => s.setDeleteUserId(user.id)}
                      style={{ ...actionStyle, backgroundColor: '#dc3545', color: '#fff' }}
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </td>
            </tr>
          ))}
          {s.users.length === 0 && (
            <tr>
              <td colSpan={8} style={{ padding: 20, textAlign: 'center', color: '#888' }}>
                Нет данных
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
