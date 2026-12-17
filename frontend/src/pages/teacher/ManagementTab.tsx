import { ResetPasswordModal } from '../../components/ResetPasswordModal'
import { UserCardModal } from '../../components/UserCardModal'
import { AddStudentModal, EditStudentModal, StudentLanguagesModal } from './StudentFormModals'
import type { TeacherStudentsState } from './useTeacherStudents'
import { MIN_PASSWORD_LENGTH, type Language } from './types'

type Props = {
  state: TeacherStudentsState
  classes: string[]
  languages: Language[]
  message: string
}

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0,0,0,0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
} as const

const cellStyle = { padding: 10 } as const

export function ManagementTab({ state: s, classes, languages, message }: Props) {
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ margin: 0 }}>Управление учениками</h2>
        <button className="btn" onClick={s.openAddStudent} style={{ backgroundColor: '#3dd179', color: '#092013' }}>
          Добавить ученика
        </button>
      </div>

      {classes.length > 0 && (
        <div style={{ marginBottom: 12, fontSize: 14, color: '#a9b1bb' }}>Назначенные классы: {classes.join(', ')}</div>
      )}

      {message && (
        <div style={{ marginBottom: 12, color: message.includes('Ошибка') || message.includes('должен') ? '#dc3545' : '#3dd179' }}>
          {message}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          className="input"
          value={s.mgmtSearch}
          onChange={(e) => s.setMgmtSearch(e.target.value)}
          placeholder="Поиск по логину или ФИО"
          style={{ flex: 1, minWidth: 220, fontSize: 14 }}
        />
        <select
          className="input"
          value={s.mgmtSortBy}
          onChange={(e) => s.setMgmtSortBy(e.target.value)}
          style={{ width: 180, fontSize: 14 }}
        >
          <option value="username">Логин</option>
          <option value="full_name">ФИО</option>
          <option value="user_class">Класс</option>
          <option value="id">ID</option>
          <option value="rating">Рейтинг</option>
        </select>
        <button
          className="btn"
          onClick={() => s.setMgmtOrder(s.mgmtOrder === 'asc' ? 'desc' : 'asc')}
          style={{ backgroundColor: '#17a2b8', color: '#fff', whiteSpace: 'nowrap', fontSize: 13 }}
        >
          {s.mgmtOrder === 'asc' ? '↑ По возрастанию' : '↓ По убыванию'}
        </button>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ backgroundColor: '#101a2a' }}>
              <th style={{ ...cellStyle, textAlign: 'left' }}>ID</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>Логин</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>ФИО</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>Класс</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>Рейтинг</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>Активен</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>Языки</th>
              <th style={{ ...cellStyle, textAlign: 'left' }}>Действия</th>
            </tr>
          </thead>
          <tbody>
            {s.students.map((student) => (
              <tr key={student.id} style={{ borderBottom: '1px solid #1e2d3d' }}>
                <td style={cellStyle}>{student.id}</td>
                <td style={cellStyle}>{student.username}</td>
                <td style={cellStyle}>{student.full_name || '-'}</td>
                <td style={cellStyle}>{student.user_class || '-'}</td>
                <td style={cellStyle}>
                  <span style={{ fontWeight: 700, color: '#f39c12' }}>
                    {(student.rating ?? 0) + (student.rating_bonus ?? 0)}
                  </span>
                </td>
                <td style={cellStyle}>
                  <span style={{ color: student.is_active ? '#3dd179' : '#dc3545' }}>
                    {student.is_active ? 'Активен' : 'Заблокирован'}
                  </span>
                </td>
                <td style={{ ...cellStyle, minWidth: 150 }}>
                  <button
                    className="btn"
                    onClick={() => s.openLanguageModal(student)}
                    style={{ padding: '4px 8px', fontSize: 12, backgroundColor: '#6f42c1', color: '#fff' }}
                  >
                    Назначить языки
                  </button>
                </td>
                <td style={cellStyle}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button
                      className="btn"
                      onClick={() => s.openCard(student)}
                      style={{ padding: '4px 8px', fontSize: 12, backgroundColor: '#17a2b8', color: '#fff' }}
                    >
                      Карточка
                    </button>
                    <button
                      className="btn"
                      onClick={() => s.openEditStudent(student)}
                      style={{ padding: '4px 8px', fontSize: 12, backgroundColor: '#ffc107', color: '#000' }}
                    >
                      Редактировать
                    </button>
                    <button
                      className="btn"
                      onClick={() => s.setResetPasswordId(student.id)}
                      style={{ padding: '4px 8px', fontSize: 12, backgroundColor: '#ffc107', color: '#000' }}
                    >
                      Сбросить пароль
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {s.students.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: 20, textAlign: 'center', color: '#888' }}>
                  Нет учеников
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {s.showAddStudent && (
        <AddStudentModal
          classes={classes}
          form={s.newStudentForm}
          loading={s.loading}
          onChange={s.setNewStudentForm}
          onClose={() => s.setShowAddStudent(false)}
          onSubmit={s.addStudent}
        />
      )}

      {s.editStudent && (
        <EditStudentModal
          student={s.editStudent}
          form={s.editForm}
          loading={s.loading}
          onChange={s.setEditForm}
          onClose={() => s.setEditStudent(null)}
          onSubmit={s.editStudentSubmit}
        />
      )}

      {s.resetPasswordId !== null && (
        <ResetPasswordModal
          password={s.newPassword}
          loading={s.loading}
          minLength={MIN_PASSWORD_LENGTH}
          onPasswordChange={s.setNewPassword}
          onClose={() => {
            s.setResetPasswordId(null)
            s.setNewPassword('')
          }}
          onSubmit={s.resetPassword}
        />
      )}

      {s.languageModalStudent && (
        <StudentLanguagesModal
          student={s.languageModalStudent}
          languages={languages}
          selectedIds={s.selectedStudentLanguageIds}
          saving={s.languageSaveLoading}
          onToggle={(languageId) =>
            s.setSelectedStudentLanguageIds((ids) =>
              ids.includes(languageId) ? ids.filter((id) => id !== languageId) : [...ids, languageId]
            )
          }
          onClose={s.closeLanguageModal}
          onSave={s.saveLanguageModal}
        />
      )}

      {s.showCard && s.cardLoading && (
        <div style={overlayStyle}>
          <div className="card" style={{ width: 420, textAlign: 'center' }}>
            <p style={{ color: '#a9b1bb' }}>Загрузка карточки...</p>
          </div>
        </div>
      )}

      {s.showCard && !s.cardLoading && s.cardData && (
        <UserCardModal
          data={s.cardData}
          error={s.cardError}
          roleFallback="Ученик"
          search={s.cardSearch}
          sortBy={s.cardSortBy}
          order={s.cardOrder}
          onSearchChange={s.setCardSearch}
          onSortChange={(value) => {
            s.setCardSortBy(value)
            s.reloadCard(undefined, value, s.cardOrder)
          }}
          onToggleOrder={() => {
            const next = s.cardOrder === 'asc' ? 'desc' : 'asc'
            s.setCardOrder(next)
            s.reloadCard(undefined, s.cardSortBy, next)
          }}
          onClose={s.closeCard}
        />
      )}
    </div>
  )
}
