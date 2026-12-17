import type { CardData } from '../api'
import { UserCardContent } from './UserCardContent'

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
  onClose: () => void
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

/** Карточка пользователя (админ и учитель): профиль, итоги занятия и «Подробнее». */
export function UserCardModal({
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
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div
        className="card"
        style={{ width: 760, maxWidth: '95vw', maxHeight: '90vh', overflow: 'auto' }}
        onClick={(event) => event.stopPropagation()}
      >
        <UserCardContent
          data={data}
          error={error}
          search={search}
          sortBy={sortBy}
          order={order}
          roleFallback={roleFallback}
          onSearchChange={onSearchChange}
          onSortChange={onSortChange}
          onToggleOrder={onToggleOrder}
          onOpenAllSubmissions={onOpenAllSubmissions}
          onClose={onClose}
        />
      </div>
    </div>
  )
}
