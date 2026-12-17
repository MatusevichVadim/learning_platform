import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { teacherListLessons } from '../../api'
import type { Language, Lesson } from './types'

type Props = {
  languages: Language[]
  onError: (message: string) => void
}

const cardStyle = {
  backgroundColor: '#1a1a2e',
  border: '1px solid #243049',
  borderRadius: '12px',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
} as const

export function LessonsTab({ languages, onError }: Props) {
  const navigate = useNavigate()
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])

  async function loadLessons(lang: string) {
    try {
      const data = await teacherListLessons(lang)
      setLessons(data)
      setSelectedLanguage(lang)
    } catch (err: any) {
      onError(err.response?.data?.detail || 'Ошибка загрузки уроков')
    }
  }

  if (selectedLanguage) {
    return (
      <div>
        <div style={{ marginBottom: '20px' }}>
          <button
            className="btn"
            onClick={() => {
              setSelectedLanguage(null)
              setLessons([])
            }}
            style={{ backgroundColor: '#6c757d' }}
          >
            ← Назад к языкам
          </button>
        </div>
        <div className="card">
          <h1 className="title" style={{ textAlign: 'left', marginBottom: 16 }}>
            Уроки: {languages.find((l) => l.id === selectedLanguage)?.name || selectedLanguage}
          </h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '16px' }}>
            {lessons.map((lesson, index) => (
              <div
                key={lesson.id}
                onClick={() => navigate(`/lesson/${selectedLanguage}/${lesson.id}`)}
                style={{ ...cardStyle, padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.borderColor = '#3dd179'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(61, 209, 121, 0.15)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.borderColor = '#243049'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                <div style={{ fontSize: 20, color: '#3dd179', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Урок {index + 1}
                </div>
                <div style={{ fontSize: 16, fontWeight: 500, color: '#e6edf3' }}>{lesson.title}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="card">
      <h1 className="title" style={{ textAlign: 'left', marginBottom: 16 }}>
        Выберите язык
      </h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '30px', marginBottom: '24px' }}>
        {languages.map((language) => (
          <div
            key={language.id}
            onClick={() => loadLessons(language.id)}
            style={{
              ...cardStyle,
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
              minHeight: '140px',
              justifyContent: 'center',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)'
              e.currentTarget.style.borderColor = '#3dd179'
              e.currentTarget.style.boxShadow = '0 8px 24px rgba(61, 209, 121, 0.15)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.borderColor = '#243049'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            {language.image_url ? (
              <img
                src={language.image_url}
                alt={language.name}
                style={{ width: '100px', height: '100px', objectFit: 'contain', borderRadius: '8px' }}
              />
            ) : (
              <div
                style={{
                  width: '100px',
                  height: '100px',
                  borderRadius: '8px',
                  backgroundColor: '#243049',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '32px',
                  color: '#3dd179',
                }}
              >
                {'</>'}
              </div>
            )}
            <span style={{ fontSize: '18px', fontWeight: '600', color: '#e6edf3', textAlign: 'center' }}>{language.name}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
