import { useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { adminMarkdownComponents } from '../markdownComponents'
import { insertMarkdownBlock, MarkdownImageButton } from '../MarkdownImageButton'

type Props = {
  value: string
  onChange: (value: string) => void
  preview: boolean
  onTogglePreview: () => void
  onShowHelp: () => void
}

const smallButton = {
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  padding: '4px 8px',
  fontSize: '12px',
  cursor: 'pointer',
} as const

/** Описание задания: plain textarea или Markdown-превью с одинаковым тулбаром. */
export function DescriptionField({ value, onChange, preview, onTogglePreview, onShowHelp }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  function insertImage(markdown: string) {
    const textarea = textareaRef.current
    const start = textarea ? textarea.selectionStart : value.length
    const end = textarea ? textarea.selectionEnd : value.length
    const result = insertMarkdownBlock(value, start, end, markdown)
    onChange(result.value)
    requestAnimationFrame(() => {
      if (!textareaRef.current) return
      textareaRef.current.focus()
      textareaRef.current.setSelectionRange(result.cursor, result.cursor)
    })
  }

  return (
    <div className="form-row full-row">
      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        Описание
        <div style={{ display: 'flex', gap: '8px' }}>
          <MarkdownImageButton
            onInsert={insertImage}
            style={{ ...smallButton, backgroundColor: '#6f42c1' }}
          />
          <button
            type="button"
            onClick={onShowHelp}
            style={{ ...smallButton, backgroundColor: '#6c757d' }}
            title="Показать справку по Markdown"
          >
            ❓ Markdown
          </button>
          <button type="button" onClick={onTogglePreview} style={{ ...smallButton, backgroundColor: '#17a2b8' }}>
            {preview ? '✏️ Редактировать' : '👁️ Preview'}
          </button>
        </div>
      </label>

      {preview ? (
        <div style={{ border: '1px solid #243049', borderRadius: '6px', padding: '12px', backgroundColor: '#0d1117', minHeight: '120px' }}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={adminMarkdownComponents}>
            {value || '*Описание не добавлено*'}
          </ReactMarkdown>
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          className="textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  )
}
