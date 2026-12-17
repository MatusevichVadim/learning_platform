import { DescriptionField } from './DescriptionField'
import type { TaskForm } from './types'

type Props = {
  layout: 'stacked' | 'inline'
  form: TaskForm
  onChange: (form: TaskForm) => void
  preview: boolean
  onTogglePreview: () => void
  onShowHelp: () => void
}

const KIND_OPTIONS = [
  { value: 'quiz', label: 'quiz' },
  { value: 'code', label: 'code' },
]

function RatingSelect({ value, onChange }: { value: number | undefined; onChange: (value: number) => void }) {
  return (
    <select className="select" value={Number(value) || 1} onChange={(e) => onChange(Number(e.target.value))}>
      {[1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  )
}

export function TaskFields({ layout, form, onChange, preview, onTogglePreview, onShowHelp }: Props) {
  const kindSelect = (
    <select className="select" value={form.kind} onChange={(e) => onChange({ ...form, kind: e.target.value })}>
      {KIND_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )

  const titleInput = <input className="input" value={form.title} onChange={(e) => onChange({ ...form, title: e.target.value })} />

  const ratingSelect = <RatingSelect value={form.rating} onChange={(rating) => onChange({ ...form, rating })} />

  return (
    <>
      {layout === 'stacked' ? (
        <>
          <div className="form-row full-row">
            <label>Тип</label>
            {kindSelect}
          </div>
          <div className="form-row full-row">
            <label>Заголовок</label>
            {titleInput}
          </div>
          <div className="form-row full-row">
            <label>Рейтинг задания (1–5)</label>
            {ratingSelect}
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-row" style={{ flex: '0 0 140px' }}>
            <label>Тип</label>
            {kindSelect}
          </div>
          <div className="form-row" style={{ flex: '1 1 240px' }}>
            <label>Заголовок</label>
            {titleInput}
          </div>
          <div className="form-row" style={{ flex: '0 0 160px' }}>
            <label>Рейтинг задания (1–5)</label>
            {ratingSelect}
          </div>
        </div>
      )}

      <DescriptionField
        value={form.description}
        onChange={(description) => onChange({ ...form, description })}
        preview={preview}
        onTogglePreview={onTogglePreview}
        onShowHelp={onShowHelp}
      />
    </>
  )
}
