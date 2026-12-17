import { useNavigate } from 'react-router-dom'
import { ResetPasswordModal } from '../../components/ResetPasswordModal'
import { UserCardModal } from '../../components/UserCardModal'
import { DeleteUserModal, UserLanguagesModal } from './users/UserDialogs'
import { UserFormModal } from './users/UserFormModal'
import { UsersTable } from './users/UsersTable'
import { useUsersAdmin } from './users/useUsersAdmin'
import { MIN_PASSWORD_LENGTH } from './users/types'

export default function UsersTab() {
  const navigate = useNavigate()
  const state = useUsersAdmin()

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Пользователи</h2>
        <button className="btn" onClick={state.openAddModal} style={{ backgroundColor: '#3dd179', color: '#092013' }}>
          Добавить пользователя
        </button>
      </div>

      {state.message && (
        <div
          style={{
            marginBottom: 12,
            color: state.message === 'Успешно' || state.message === 'Языки ученика обновлены' ? '#3dd179' : '#dc3545',
          }}
        >
          {state.message}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          className="input"
          value={state.search}
          onChange={(e) => state.setSearch(e.target.value)}
          placeholder="Поиск по логину или ФИО"
          style={{ flex: 1, minWidth: 220 }}
        />
        <select className="input" value={state.sortBy} onChange={(e) => state.setSortBy(e.target.value)} style={{ width: 180 }}>
          <option value="created_at">Дата создания</option>
          <option value="id">ID</option>
          <option value="username">Логин</option>
          <option value="full_name">ФИО</option>
          <option value="role">Роль</option>
          <option value="is_active">Статус</option>
          <option value="rating">Рейтинг</option>
          <option value="user_class">Класс</option>
        </select>
        <button
          className="btn"
          onClick={() => state.setOrder(state.order === 'asc' ? 'desc' : 'asc')}
          style={{ backgroundColor: '#17a2b8', color: '#fff', whiteSpace: 'nowrap' }}
        >
          {state.order === 'asc' ? '↑ По возрастанию' : '↓ По убыванию'}
        </button>
      </div>

      <UsersTable state={state} onOpenCard={state.openCard} onOpenLanguageModal={state.openLanguageModal} />

      {state.showModal && (
        <UserFormModal
          editingUser={state.editingUser}
          form={state.form}
          loading={state.loading}
          onChange={state.setForm}
          onClose={() => state.setShowModal(false)}
          onSubmit={state.submit}
        />
      )}

      {state.resetPasswordId !== null && (
        <ResetPasswordModal
          password={state.newPassword}
          loading={state.loading}
          minLength={MIN_PASSWORD_LENGTH}
          onPasswordChange={state.setNewPassword}
          onClose={() => {
            state.setResetPasswordId(null)
            state.setNewPassword('')
          }}
          onSubmit={state.resetPassword}
        />
      )}

      {state.deleteUserId !== null && (
        <DeleteUserModal
          loading={state.loading}
          onCancel={() => state.setDeleteUserId(null)}
          onConfirm={state.removeUser}
        />
      )}

      {state.languageModalUser && (
        <UserLanguagesModal
          student={state.languageModalUser}
          languages={state.languages}
          assignedIds={state.selectedLanguageIds}
          selectedId={state.selectedLanguageId}
          saving={state.languageSaveLoading}
          onSelect={state.setSelectedLanguageId}
          onAdd={state.addLanguage}
          onRemove={state.removeLanguage}
          onClose={state.closeLanguageModal}
        />
      )}

      {state.showCard && state.cardLoading && (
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
            zIndex: 1000,
          }}
        >
          <div className="card" style={{ width: 420, textAlign: 'center' }}>
            <p style={{ color: '#a9b1bb' }}>Загрузка карточки...</p>
          </div>
        </div>
      )}

      {state.showCard && !state.cardLoading && state.cardData && (
        <UserCardModal
          data={state.cardData}
          error={state.cardError}
          search={state.cardSearch}
          sortBy={state.cardSortBy}
          order={state.cardOrder}
          onSearchChange={state.setCardSearch}
          onSortChange={state.changeCardSort}
          onToggleOrder={state.toggleCardOrder}
          onOpenAllSubmissions={() => {
            const username = state.cardData?.user.username
            state.closeCard()
            if (username) navigate(`/admin/user/${encodeURIComponent(username)}/submissions`)
          }}
          onClose={state.closeCard}
        />
      )}

      {state.toast && (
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
          {state.toast}
        </div>
      )}
    </div>
  )
}
