type Props = {
  /** Варианты в порядке показа (могут быть перемешаны после неверного ответа). */
  displayOptions: string[]
  /** Исходные варианты: по ним вычисляется буква ответа. */
  originalOptions: string[]
  correctLetters: string[]
  selectedLetter: string
  isCorrect: boolean
  attempts: number
  maxAttempts: number
  onSelect: (letter: string, option: string) => void
}

export function QuizChoices({
  displayOptions,
  originalOptions,
  correctLetters,
  selectedLetter,
  isCorrect,
  attempts,
  maxAttempts,
  onSelect,
}: Props) {
  const isDisabled = attempts >= maxAttempts && !isCorrect
  const shuffledIndices = displayOptions.map((option) => originalOptions.indexOf(option))

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: 8 }}>
      {displayOptions.map((option, displayIdx) => {
        const originalIdx = shuffledIndices[displayIdx]
        const letter = String.fromCharCode(65 + originalIdx)
        const isSelected = isCorrect ? correctLetters.includes(letter) : selectedLetter.includes(letter)

        return (
          <button
            key={displayIdx}
            onClick={() => {
              if (!isCorrect && !isDisabled) onSelect(letter, option)
            }}
            disabled={isCorrect || isDisabled}
            style={{
              backgroundColor: isCorrect
                ? correctLetters.includes(letter)
                  ? 'rgba(61, 209, 121, 0.15)'
                  : 'rgba(61, 209, 121, 0.05)'
                : '#1a1a2e',
              border: isCorrect
                ? correctLetters.includes(letter)
                  ? '2px solid #3dd179'
                  : '1px solid #243049'
                : isSelected
                  ? '2px solid #3dd179'
                  : '1px solid #243049',
              borderRadius: '12px',
              padding: '20px 24px',
              cursor: isCorrect || isDisabled ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              fontSize: '18px',
              color: '#e6edf3',
              minHeight: '70px',
              fontWeight: '500',
              lineHeight: '1.3',
            }}
            onMouseEnter={(e) => {
              if (!isCorrect && !isDisabled) {
                e.currentTarget.style.transform = 'translateY(-3px)'
                e.currentTarget.style.borderColor = '#3dd179'
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(61, 209, 121, 0.15)'
              }
            }}
            onMouseLeave={(e) => {
              if (!isCorrect && !isDisabled) {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.borderColor = isSelected ? '#3dd179' : '#243049'
                e.currentTarget.style.boxShadow = 'none'
              }
            }}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}
