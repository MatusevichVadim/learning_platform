import { BulkImportDialog, DeleteTaskDialog, SuccessToast, Toast } from './tasks/TaskDialogs'
import { CodeTestsEditor } from './tasks/CodeTestsEditor'
import { MarkdownHelpModal } from './tasks/MarkdownHelpModal'
import { QuizOptionsEditor } from './tasks/QuizOptionsEditor'
import { TaskFields } from './tasks/TaskFields'
import { TaskPicker } from './tasks/TaskPicker'
import { useTaskEditor } from './tasks/useTaskEditor'

export default function TasksTab({
  view,
  initialSelectedLessonId,
}: {
  view: 'add' | 'update'
  initialSelectedLessonId?: number | null
}) {
  const s = useTaskEditor(view, initialSelectedLessonId)
  const isCreating = view === 'add' && Boolean(s.selectedLessonId)
  const isEditing = Boolean(s.selectedId)

  return (
    <div>
      {s.showMarkdownHelp && <MarkdownHelpModal onClose={() => s.setShowMarkdownHelp(false)} />}

      <TaskPicker
        view={view}
        languages={s.languages}
        filterLang={s.filterLang}
        onChooseLanguage={s.chooseLanguage}
        lessons={s.lessons}
        selectedLessonForFilter={s.selectedLessonForFilter}
        onChooseLessonFilter={s.chooseLessonFilter}
        tasks={s.tasks}
        selectedId={s.selectedId}
        onSelectTask={s.onSelect}
        dragId={s.dragId}
        dragOverId={s.dragOverId}
        dropSide={s.dropSide}
        stickMargin={s.stickMargin}
        onStartDrag={s.startDrag}
        onContainerDragOver={s.onContainerDragOver}
        onContainerDragLeave={s.onContainerDragLeave}
        onContainerDrop={s.onContainerDrop}
        onContainerDragEnd={s.onContainerDragEnd}
      />

      {s.showSuccess && <SuccessToast text="Задание успешно обновлено" />}

      {s.showDeleteConfirm && (
        <DeleteTaskDialog onCancel={() => s.setShowDeleteConfirm(false)} onConfirm={s.confirmDeleteTask} />
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '100%' }}>
        {view === 'add' && s.filterLang && (
          <div className="form-row" style={{ justifyContent: 'flex-start' }}>
            <label style={{ display: 'block', marginBottom: 8 }}>К какому уроку</label>
            <div className="tabs" style={{ justifyContent: 'flex-start', flexWrap: 'wrap', marginBottom: 12 }}>
              {s.lessons
                .filter((l) => (s.filterLang ? l.language === s.filterLang : true))
                .sort((a, b) => a.order_index - b.order_index)
                .map((lesson) => (
                  <button
                    key={lesson.id}
                    className="tab"
                    onClick={() => s.chooseLessonForCreate(lesson.id)}
                    style={{
                      backgroundColor: s.selectedLessonId === lesson.id ? '#3dd179' : '#101a2a',
                      color: s.selectedLessonId === lesson.id ? '#092013' : '#e6edf3',
                      fontWeight: s.selectedLessonId === lesson.id ? 'bold' : 'normal',
                    }}
                  >
                    {lesson.title}
                  </button>
                ))}
            </div>
          </div>
        )}

        {isEditing ? (
          <TaskFields
            layout="stacked"
            form={s.form}
            onChange={s.setForm}
            preview={s.showDescriptionPreview}
            onTogglePreview={() => s.setShowDescriptionPreview(!s.showDescriptionPreview)}
            onShowHelp={() => s.setShowMarkdownHelp(true)}
          />
        ) : isCreating ? (
          <TaskFields
            layout="inline"
            form={s.form}
            onChange={s.setForm}
            preview={s.showDescriptionPreview}
            onTogglePreview={() => s.setShowDescriptionPreview(!s.showDescriptionPreview)}
            onShowHelp={() => s.setShowMarkdownHelp(true)}
          />
        ) : null}

        {(isCreating || isEditing) && s.form.kind === 'quiz' && (
          <QuizOptionsEditor options={s.quizOptions} onChange={s.setQuizOptions} />
        )}

        {(isCreating || isEditing) && s.form.kind === 'code' && (
          <CodeTestsEditor tests={s.codeTests} onChange={s.setCodeTests} />
        )}

        {(isCreating || isEditing) && s.form.kind !== 'quiz' && s.form.kind !== 'code' && (
          <div className="form-row full-row">
            <label>test_spec</label>
            <textarea
              className="textarea"
              placeholder='{"function":"add","tests":[[1,2,3]]}'
              value={s.form.test_spec || ''}
              onChange={(e) => s.setForm({ ...s.form, test_spec: e.target.value })}
            />
          </div>
        )}
      </div>

      <div className="row" style={{ marginTop: 12, gap: 8 }}>
        {isCreating ? (
          <>
            <button className="btn" onClick={s.createTask}>
              Создать
            </button>
            <button className="btn" onClick={() => s.setShowBulk(true)}>
              Добавить много (JSON)
            </button>
          </>
        ) : isEditing ? (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn" onClick={s.updateTask}>
              Сохранить изменения
            </button>
            <button className="btn" onClick={s.requestDeleteTask} style={{ backgroundColor: '#dc3545' }}>
              Удалить
            </button>
          </div>
        ) : null}
      </div>

      {s.bulkMsg && <Toast text={s.bulkMsg} onClose={s.dismissBulkMsg} />}

      {s.showBulk && (
        <BulkImportDialog
          value={s.bulkJson}
          onChange={s.setBulkJson}
          onCancel={() => s.setShowBulk(false)}
          onSubmit={s.bulkCreate}
        />
      )}
    </div>
  )
}
