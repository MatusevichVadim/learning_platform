type Props = {
  loading: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteSubmissionDialog({ loading, onCancel, onConfirm }: Props) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
      }}
      onClick={onCancel}
    >
      <div
        style={{
          backgroundColor: '#151c2c',
          border: '1px solid #243049',
          borderRadius: '14px',
          padding: '20px',
          maxWidth: '400px',
          width: '90%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 12px', color: '#e6edf3' }}>Удалить решение?</h3>
        <p style={{ color: '#a9b1bb', marginBottom: '20px' }}>Это действие нельзя отменить.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button className="btn" onClick={onCancel} disabled={loading} style={{ backgroundColor: '#3dd179', color: '#092013' }}>
            Отмена
          </button>
          <button className="btn" onClick={onConfirm} disabled={loading} style={{ backgroundColor: '#dc3545' }}>
            Удалить
          </button>
        </div>
      </div>
    </div>
  )
}
