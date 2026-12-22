import { useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties } from 'react'
import { adminUploadMarkdownImage } from '../../api'

type Props = {
  onInsert: (markdown: string) => void
  style?: CSSProperties
}

const defaultStyle: CSSProperties = {
  color: 'white',
  border: 'none',
  borderRadius: '4px',
  padding: '4px 8px',
  fontSize: '12px',
  cursor: 'pointer',
  backgroundColor: '#6f42c1',
}

/** Кнопка «Картинка»: загружает файл на сервер и вставляет Markdown в редактор. */
export function MarkdownImageButton({ onInsert, style }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploading(true)
    try {
      const { url } = await adminUploadMarkdownImage(file)
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[\[\]\r\n]/g, '').trim().slice(0, 60) || 'картинка'
      onInsert(`![${alt}](${url} "align=center")`)
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Не удалось загрузить картинку')
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        style={{ display: 'none' }}
        onChange={handleFile}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        style={{ ...defaultStyle, ...style, opacity: uploading ? 0.7 : 1, cursor: uploading ? 'wait' : 'pointer' }}
        title="Загрузить картинку с компьютера"
      >
        {uploading ? '⏳ Загрузка...' : '🖼️ Картинка'}
      </button>
    </>
  )
}

/** Вставляет Markdown-блок в позицию курсора отдельным абзацем. */
export function insertMarkdownBlock(value: string, start: number, end: number, snippet: string) {
  const before = value.slice(0, start)
  const after = value.slice(end)
  const prefix = before.length === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  const suffix = after.length === 0 ? '' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
  const inserted = `${prefix}${snippet}${suffix}`
  return {
    value: `${before}${inserted}${after}`,
    cursor: before.length + inserted.length,
  }
}
