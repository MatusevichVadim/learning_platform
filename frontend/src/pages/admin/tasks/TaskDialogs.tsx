type DeleteProps = { onCancel: () => void; onConfirm: () => void }

export function DeleteTaskDialog({ onCancel, onConfirm }: DeleteProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
      }}
    >
      <div
        style={{
          backgroundColor: '#151c2c',
          color: '#e6edf3',
          padding: 24,
          borderRadius: 10,
          maxWidth: 400,
          width: '90%',
          border: '1px solid #243049',
        }}
      >
        <p style={{ marginBottom: 16 }}>Вы уверены, что хотите удалить это задание?</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button
            onClick={onCancel}
            style={{ padding: '6px 12px', background: 'transparent', color: '#e6edf3', border: '1px solid #243049', borderRadius: 8, cursor: 'pointer' }}
          >
            Отмена
          </button>
          <button
            onClick={onConfirm}
            style={{ padding: '6px 12px', backgroundColor: '#3dd179', color: '#092013', border: 'none', borderRadius: 8, cursor: 'pointer' }}
          >
            Удалить
          </button>
        </div>
      </div>
    </div>
  )
}

type BulkProps = {
  value: string
  onChange: (value: string) => void
  onCancel: () => void
  onSubmit: () => void
}

export function BulkImportDialog({ value, onChange, onCancel, onSubmit }: BulkProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div style={{ background: '#1e1e1e', padding: 20, borderRadius: 8, width: '80%', maxWidth: 700 }}>
        <h3>Добавить много заданий (JSON)</h3>
        <p style={{ fontSize: 12, color: '#aaa' }}>
          {'Формат: массив объектов [{"title":"...","description":"...","kind":"quiz|code|text","test_spec":{...},"rating":1}]'}
        </p>
        <textarea className="textarea" rows={12} value={value} onChange={(e) => onChange(e.target.value)} />
        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
          <button className="btn" onClick={onSubmit}>
            Добавить
          </button>
          <button className="btn" onClick={onCancel}>
            Отмена
          </button>
        </div>
      </div>
    </div>
  )
}

export function Toast({ text, onClose }: { text: string; onClose?: () => void }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 20,
        right: 20,
        background: '#28a745',
        color: '#fff',
        padding: '10px 16px',
        borderRadius: 6,
        zIndex: 1100,
      }}
    >
      {text}
    </div>
  )
}

export function SuccessToast({ text }: { text: string }) {
  return (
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
      {text}
    </div>
  )
}
