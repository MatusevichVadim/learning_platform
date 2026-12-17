import type { CodeTest } from './types'

type Props = {
  tests: CodeTest[]
  onChange: (updater: (prev: CodeTest[]) => CodeTest[]) => void
}

export function CodeTestsEditor({ tests, onChange }: Props) {
  return (
    <div className="full-row">
      <div>
        {tests.map((test, idx) => (
          <div key={idx} style={{ marginBottom: 12 }}>
            <label>
              Тест №{idx + 1}{' '}
              <button onClick={() => onChange((prev) => prev.filter((_, i) => i !== idx))} style={{ marginLeft: 8 }}>
                ×
              </button>
            </label>
            <textarea
              className="textarea"
              placeholder="Ввод"
              value={test.input}
              onChange={(e) => onChange((prev) => prev.map((t, i) => (i === idx ? { ...t, input: e.target.value } : t)))}
              rows={3}
              style={{ width: '100%', marginBottom: 4 }}
            />
            <textarea
              className="textarea"
              placeholder="Вывод"
              value={test.output}
              onChange={(e) => onChange((prev) => prev.map((t, i) => (i === idx ? { ...t, output: e.target.value } : t)))}
              rows={3}
              style={{ width: '100%' }}
            />
          </div>
        ))}
        <button className="btn" onClick={() => onChange((prev) => [...prev, { input: '', output: '' }])}>
          + Добавить тест
        </button>
      </div>
    </div>
  )
}
