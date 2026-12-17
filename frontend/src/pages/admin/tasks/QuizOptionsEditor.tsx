import type { QuizOption } from './types'

type Props = {
  options: QuizOption[]
  onChange: (updater: (prev: QuizOption[]) => QuizOption[]) => void
}

export function QuizOptionsEditor({ options, onChange }: Props) {
  return (
    <div className="full-row">
      <button
        className="btn"
        style={{ width: '100%', marginBottom: 8 }}
        onClick={() => onChange((q) => [...q, { text: '', correct: q.length === 0 }])}
      >
        + Добавить вариант
      </button>
      <div className="stack">
        {options.map((opt, idx) => (
          <div key={idx} className="row" style={{ alignItems: 'flex-start' }}>
            <input
              className="input"
              value={opt.text}
              onChange={(e) => onChange((q) => q.map((o, i) => (i === idx ? { ...o, text: e.target.value } : o)))}
              placeholder={`Вариант ${idx + 1}`}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={opt.correct}
                onChange={() => onChange((q) => q.map((o, i) => (i === idx ? { ...o, correct: !o.correct } : o)))}
              />{' '}
              Правильный
            </label>
          </div>
        ))}
      </div>
    </div>
  )
}
