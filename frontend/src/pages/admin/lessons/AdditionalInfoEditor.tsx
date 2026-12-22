import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { authHeaders } from '../../../api'
import { adminMarkdownComponents } from '../markdownComponents'
import { insertMarkdownBlock, MarkdownImageButton } from '../MarkdownImageButton'

type Props = {
  lessonId: number
  onClose: () => void
  onShowMarkdownHelp: () => void
}

const helpButtonStyle = {
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  padding: '6px 12px',
  fontSize: '12px',
  cursor: 'pointer',
} as const

/** Редактор «Дополнительной информации» урока: Markdown, превью и сохранение. */
export function AdditionalInfoEditor({ lessonId, onClose, onShowMarkdownHelp }: Props) {
  const [text, setText] = useState('')
  const [preview, setPreview] = useState(false)
  const [rows, setRows] = useState(6)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let cancelled = false
    axios
      .get(`/api/admin/lessons/${lessonId}/additional-info`, { headers: authHeaders() })
      .then((response) => {
        if (!cancelled) setText(response.data.additional_info || '')
      })
      .catch((error) => {
        console.error('Failed to fetch additional info:', error)
        if (!cancelled) setText('')
      })
    return () => {
      cancelled = true
    }
  }, [lessonId])

  // Высота textarea подстраивается под количество строк, но в разумных пределах.
  useEffect(() => {
    const lines = text.split('\n').length
    setRows(Math.max(6, Math.min(20, lines + 2)))
  }, [text])

  function insertImage(markdown: string) {
    const textarea = textareaRef.current
    const start = textarea ? textarea.selectionStart : text.length
    const end = textarea ? textarea.selectionEnd : text.length
    const result = insertMarkdownBlock(text, start, end, markdown)
    setText(result.value)
    requestAnimationFrame(() => {
      if (!textareaRef.current) return
      textareaRef.current.focus()
      textareaRef.current.setSelectionRange(result.cursor, result.cursor)
    })
  }

  async function save() {
    try {
      await axios.put(
        `/api/admin/lessons/${lessonId}/additional-info`,
        { additional_info: text },
        { headers: authHeaders() }
      )
      onClose()
    } catch (error) {
      console.error('Failed to save additional info:', error)
      alert('Ошибка при сохранении')
    }
  }

  return (
    <div
      style={{
        marginTop: '20px',
        padding: '16px',
        border: '1px solid #243049',
        borderRadius: '8px',
        backgroundColor: '#111a2b',
        width: '80vw',
        maxWidth: '1200px',
        marginLeft: 'auto',
        marginRight: 'auto',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h4 style={{ margin: 0 }}>Редактирование дополнительной информации</h4>
        <div style={{ display: 'flex', gap: '8px' }}>
          <MarkdownImageButton
            onInsert={insertImage}
            style={{ ...helpButtonStyle, backgroundColor: '#6f42c1' }}
          />
          <button
            type="button"
            onClick={onShowMarkdownHelp}
            style={{ ...helpButtonStyle, backgroundColor: '#6c757d' }}
            title="Показать справку по Markdown"
          >
            ❓ Markdown
          </button>
          <button
            type="button"
            onClick={() => setPreview(!preview)}
            style={{ ...helpButtonStyle, backgroundColor: '#17a2b8' }}
          >
            {preview ? '✏️ Редактировать' : '👁️ Preview'}
          </button>
        </div>
      </div>

      {preview ? (
        <div
          style={{
            border: '1px solid #243049',
            borderRadius: '6px',
            padding: '12px',
            backgroundColor: '#0d1117',
            minHeight: '400px',
            marginBottom: '12px',
          }}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={adminMarkdownComponents}>
            {text || '*Дополнительная информация не добавлена*'}
          </ReactMarkdown>
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="япи"
          rows={rows}
          style={{ width: '100%', minWidth: '100%', maxWidth: '100%', resize: 'vertical', marginBottom: '12px', minHeight: '400px' }}
        />
      )}

      <div style={{ display: 'flex', gap: '8px' }}>
        <button className="btn" onClick={save} style={{ backgroundColor: '#28a745' }}>
          Сохранить
        </button>
        <button className="btn" onClick={onClose} style={{ backgroundColor: '#6c757d' }}>
          Отмена
        </button>
      </div>
    </div>
  )
}
