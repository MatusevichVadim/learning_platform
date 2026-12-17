import { useState } from 'react'
import { MarkdownHelpModal } from './tasks/MarkdownHelpModal'
import { AdditionalInfoEditor } from './lessons/AdditionalInfoEditor'
import { LessonsTable } from './lessons/LessonsTable'
import { useLessonsEditor } from './lessons/useLessonsEditor'

export default function LessonsTab({ onSelectLesson }: { onSelectLesson?: (id: number) => void }) {
  const state = useLessonsEditor(onSelectLesson)
  const [showMarkdownHelp, setShowMarkdownHelp] = useState(false)
  const [additionalInfoLessonId, setAdditionalInfoLessonId] = useState<number | null>(null)

  return (
    <div>
      {showMarkdownHelp && <MarkdownHelpModal onClose={() => setShowMarkdownHelp(false)} />}

      <h3>Создать урок</h3>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="select"
          value={state.form.language}
          onChange={(e) => state.setForm({ ...state.form, language: e.target.value })}
          style={{ flex: '1 1 150px', minWidth: '140px' }}
        >
          {state.languages.map((language) => (
            <option key={language.id} value={language.id}>
              {language.name}
            </option>
          ))}
        </select>
        <input
          className="input"
          value={state.form.title}
          onChange={(e) => state.setForm({ ...state.form, title: e.target.value })}
          placeholder="Название урока"
          style={{ flex: '2 1 250px', minWidth: '200px' }}
        />
        <button className="btn" onClick={state.create} style={{ flexShrink: 0 }}>
          Создать
        </button>
      </div>

      <h3 style={{ marginTop: 16 }}>Список уроков ({state.form.language})</h3>
      <LessonsTable
        state={state}
        onSelectLesson={onSelectLesson}
        onEditAdditionalInfo={setAdditionalInfoLessonId}
      />

      {additionalInfoLessonId !== null && (
        <AdditionalInfoEditor
          lessonId={additionalInfoLessonId}
          onClose={() => setAdditionalInfoLessonId(null)}
          onShowMarkdownHelp={() => setShowMarkdownHelp(true)}
        />
      )}
    </div>
  )
}
