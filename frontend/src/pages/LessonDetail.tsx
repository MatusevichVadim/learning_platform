import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import CodeInterpreter from '../components/CodeInterpreter'
import ProfileLinkButton from '../components/ProfileLinkButton'
import { ReviewToast } from '../components/ReviewToast'
import { AdditionalInfoModal } from './lesson/AdditionalInfoModal'
import { QuizChoices } from './lesson/QuizChoices'
import { TaskResultFeedback } from './lesson/TaskResultFeedback'
import { markdownComponents } from './lesson/markdownComponents'
import { useLessonProgress } from './lesson/useLessonProgress'

const MAX_QUIZ_ATTEMPTS = 3

function parseQuizSpec(testSpec: string | undefined): { options: string[]; correctLetters: string[] } | null {
  if (!testSpec) return { options: [], correctLetters: [] }
  try {
    const spec = JSON.parse(testSpec)
    const options: string[] = spec.options || []
    const correctLetters: string[] = Array.isArray(spec.correct) ? spec.correct : spec.correct ? [spec.correct] : []
    return { options, correctLetters }
  } catch {
    return null
  }
}

export default function LessonDetail() {
  const { language, lessonId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const lesson = useLessonProgress(lessonId)
  const [showInfoModal, setShowInfoModal] = useState(false)

  const fromAdmin = Boolean((location.state as { fromAdmin?: boolean } | null)?.fromAdmin)

  const isTeacher = (() => {
    try {
      const raw = localStorage.getItem('user')
      return raw ? JSON.parse(raw).role === 'teacher' : false
    } catch {
      return false
    }
  })()

  return (
    <div className="container">
      <div className="btn-row" style={{ marginBottom: '20px', justifyContent: 'space-between' }}>
        <button
          className="btn"
          onClick={() => {
            if (fromAdmin) navigate('/admin', { state: { tab: 'learn' } })
            else if (isTeacher) navigate('/teacher')
            else navigate(`/lessons/${language}`)
          }}
          style={{ backgroundColor: '#6c757d' }}
        >
          {fromAdmin ? '← Назад в админку' : '← Назад к урокам'}
        </button>
        <div className="btn-row">
          <ProfileLinkButton showProfile={false} />
          <button className="btn" onClick={() => setShowInfoModal(true)}>
            Дополнительная информация
          </button>
        </div>
      </div>

      <div className="card">
        <h1 className="title">{lesson.lessonInfo?.title || 'Название урока'}</h1>

        <div className="tabs">
          {lesson.tasks.map((task, idx) => {
            const status = lesson.status[task.id]
            const isActive = idx === lesson.activeIdx
            const attempts = lesson.quizAttempts[task.id] || 0
            const isDisabled = task.kind === 'quiz' && attempts >= MAX_QUIZ_ATTEMPTS && status !== true
            const cls = status === true ? 'tab ok' : status === false ? 'tab fail' : 'tab'
            return (
              <button
                key={task.id}
                onClick={() => !isDisabled && lesson.setActiveTaskIndex(idx)}
                className={cls}
                disabled={isDisabled}
                style={{
                  backgroundColor: isActive ? '#3dd179' : isDisabled ? '#6c757d' : undefined,
                  color: isActive ? '#092013' : isDisabled ? '#a9b1bb' : undefined,
                  fontWeight: isActive ? 'bold' : undefined,
                  border: isActive ? '2px solid #2a8f5c' : undefined,
                  cursor: isDisabled ? 'not-allowed' : 'pointer',
                }}
              >
                {idx + 1}
              </button>
            )
          })}
        </div>

        {lesson.tasks.map((task, idx) => {
          const status = lesson.status[task.id]
          const attempts = lesson.quizAttempts[task.id] || 0
          const detail = lesson.submissionDetails[task.id]
          const quizSpec = task.kind === 'quiz' ? parseQuizSpec(task.test_spec) : null

          return (
            <div key={task.id} style={{ display: idx === lesson.activeIdx ? 'block' : 'none' }}>
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {task.title}
                <span style={{ fontSize: 16, color: '#f1c40f' }}>{'★'.repeat(task.rating ?? 1)}</span>
              </h3>

              <div style={{ color: '#e6edf3', lineHeight: '1.6', marginBottom: '16px' }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {task.description || 'Описание задания не добавлено.'}
                </ReactMarkdown>
              </div>

              {quizSpec && (
                <QuizChoices
                  displayOptions={lesson.shuffledOpts[task.id] || quizSpec.options}
                  originalOptions={quizSpec.options}
                  correctLetters={quizSpec.correctLetters}
                  selectedLetter={lesson.answers[task.id] || ''}
                  isCorrect={status === true}
                  attempts={attempts}
                  maxAttempts={MAX_QUIZ_ATTEMPTS}
                  onSelect={(letter) => {
                    lesson.setAnswer(task.id, letter)
                    lesson.onSubmit(task, letter)
                  }}
                />
              )}

              {task.kind === 'code' && (
                <CodeInterpreter
                  value={lesson.answers[task.id] || ''}
                  onChange={(value) => lesson.setAnswer(task.id, value)}
                  language={language || 'python'}
                  readOnly={lesson.isCodeReadOnly(task)}
                />
              )}

              <div className="row" style={{ marginTop: 8, justifyContent: 'space-between' }}>
                {task.kind === 'code' && (
                  <button
                    className="btn"
                    onClick={() => lesson.onSubmit(task)}
                    disabled={lesson.isCodeSubmitDisabled(task)}
                    style={{
                      opacity: lesson.isCodeSubmitDisabled(task) ? 0.5 : 1,
                      cursor: lesson.isCodeSubmitDisabled(task) ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Отправить
                  </button>
                )}

                <TaskResultFeedback
                  status={status}
                  pending={detail?.status === 'pending'}
                  detailedResults={lesson.detailedResults[task.id]}
                  teacherComment={
                    task.kind === 'code' && detail?.status === 'completed' ? detail?.result : undefined
                  }
                />
              </div>
            </div>
          )
        })}
      </div>

      {showInfoModal && (
        <AdditionalInfoModal text={lesson.additionalInfo} onClose={() => setShowInfoModal(false)} />
      )}

      {lesson.rewardNotice && (
        <ReviewToast
          notice={lesson.rewardNotice}
          onClose={lesson.dismissRewardNotice}
          onOpen={() => navigate('/profile?tab=achievements')}
        />
      )}
    </div>
  )
}
