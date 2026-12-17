import type { Language, Lesson, Task } from './types'

type Props = {
  view: 'add' | 'update'
  languages: Language[]
  filterLang: string
  onChooseLanguage: (languageId: string) => void
  lessons: Lesson[]
  selectedLessonForFilter: number | null
  onChooseLessonFilter: (lessonId: number) => void
  tasks: Task[]
  selectedId: number | null
  onSelectTask: (taskId: number) => void
  dragId: number | null
  dragOverId: number | null
  dropSide: 'before' | 'after' | null
  stickMargin: (idx: number) => number
  onStartDrag: (event: React.DragEvent, taskId: number) => void
  onContainerDragOver: (event: React.DragEvent) => void
  onContainerDragLeave: (event: React.DragEvent) => void
  onContainerDrop: (event: React.DragEvent) => void
  onContainerDragEnd: () => void
}

export function TaskPicker({
  view,
  languages,
  filterLang,
  onChooseLanguage,
  lessons,
  selectedLessonForFilter,
  onChooseLessonFilter,
  tasks,
  selectedId,
  onSelectTask,
  dragId,
  dragOverId,
  dropSide,
  stickMargin,
  onStartDrag,
  onContainerDragOver,
  onContainerDragLeave,
  onContainerDrop,
  onContainerDragEnd,
}: Props) {
  const lessonsOfLanguage = lessons
    .filter((l) => (filterLang ? l.language === filterLang : true))
    .sort((a, b) => a.order_index - b.order_index)

  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 8 }}>Выбрать язык</label>
        <div className="tabs" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
          {languages.map((lang) => (
            <button
              key={lang.id}
              className="tab"
              onClick={() => onChooseLanguage(lang.id)}
              style={{
                backgroundColor: filterLang === lang.id ? '#3dd179' : '#101a2a',
                color: filterLang === lang.id ? '#092013' : '#e6edf3',
                fontWeight: filterLang === lang.id ? 'bold' : 'normal',
              }}
            >
              {lang.name}
            </button>
          ))}
        </div>
      </div>

      {view === 'update' && (
        <div style={{ marginBottom: 12 }}>
          {filterLang && (
            <>
              <label style={{ display: 'block', marginBottom: 8 }}>Выбрать урок</label>
              <div className="tabs" style={{ justifyContent: 'flex-start', flexWrap: 'wrap', marginBottom: 12 }}>
                {lessonsOfLanguage.map((lesson) => (
                  <button
                    key={lesson.id}
                    className="tab"
                    onClick={() => onChooseLessonFilter(lesson.id)}
                    style={{
                      backgroundColor: selectedLessonForFilter === lesson.id ? '#3dd179' : '#101a2a',
                      color: selectedLessonForFilter === lesson.id ? '#092013' : '#e6edf3',
                      fontWeight: selectedLessonForFilter === lesson.id ? 'bold' : 'normal',
                    }}
                  >
                    {lesson.title}
                  </button>
                ))}
              </div>
            </>
          )}

          {selectedLessonForFilter && (
            <>
              <label style={{ display: 'block', marginBottom: 8 }}>Выбрать задание</label>
              <div
                className="tabs"
                onDragOver={onContainerDragOver}
                onDragLeave={onContainerDragLeave}
                onDrop={onContainerDrop}
                onDragEnd={onContainerDragEnd}
                style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}
              >
                {tasks
                  .filter((t) => t.lesson_id === selectedLessonForFilter)
                  .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
                  .map((task, idx) => (
                    <div
                      key={task.id}
                      data-task-id={task.id}
                      draggable
                      onDragStart={(e) => onStartDrag(e, task.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        marginRight: stickMargin(idx),
                        marginBottom: 4,
                        opacity: dragId === task.id ? 0.4 : 1,
                        // Зелёная «палочка» вставки: где окажется перетаскиваемая карточка.
                        borderLeft: dragOverId === task.id && dropSide === 'before' ? '3px solid #3dd179' : 'none',
                        borderRight: dragOverId === task.id && dropSide === 'after' ? '3px solid #3dd179' : 'none',
                        cursor: dragId ? 'grabbing' : 'grab',
                      }}
                    >
                      <button
                        className="tab"
                        onClick={() => onSelectTask(task.id)}
                        style={{
                          backgroundColor: selectedId === task.id ? '#3dd179' : '#101a2a',
                          color: selectedId === task.id ? '#092013' : '#e6edf3',
                          fontWeight: selectedId === task.id ? 'bold' : 'normal',
                        }}
                      >
                        {task.title}
                      </button>
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
