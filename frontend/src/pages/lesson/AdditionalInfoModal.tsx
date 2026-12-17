import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { markdownComponents } from './markdownComponents'

type Props = {
  text: string
  onClose: () => void
}

export function AdditionalInfoModal({ text, onClose }: Props) {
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
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#151c2c',
          border: '1px solid #243049',
          borderRadius: '14px',
          padding: '30px',
          maxWidth: '900px',
          width: '85vw',
          maxHeight: '85vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, color: '#e6edf3' }}>Дополнительная информация</h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#a9b1bb', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
          >
            ×
          </button>
        </div>
        <div style={{ color: '#e6edf3', lineHeight: '1.6' }}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
            {text || 'Дополнительная информация для этого урока пока не добавлена.'}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  )
}
