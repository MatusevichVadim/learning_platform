import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { Components } from 'react-markdown'
import { markdownImageStyle, parseMarkdownImageOptions } from '../../components/markdownImage'

// Внутри <pre> react-markdown кладёт <code> с текстом блока. Отдельный стиль
// для inline-кода (отступы/фон) не должен применяться к блоку кода, иначе
// внутри блока появляются лишние поля. Контекст позволяет отличить эти случаи.
const InPreContext = createContext(false)

const inlineCodeStyle = {
  backgroundColor: '#0d1117',
  padding: '2px 6px',
  borderRadius: '4px',
  fontFamily: 'monospace',
} as const

const blockCodeStyle = {
  fontFamily: 'monospace',
  whiteSpace: 'pre',
} as const

function MarkdownCode({ children, className }: { children?: ReactNode; className?: string }) {
  const inPre = useContext(InPreContext)
  if (inPre) {
    // Markdown-парсер оставляет завершающий перевод строки у fenced code block;
    // в <pre> он превращается в лишнюю пустую строку внизу блока.
    return (
      <code className={className} style={blockCodeStyle}>
        {String(children ?? '').replace(/\n$/, '')}
      </code>
    )
  }
  return <code style={inlineCodeStyle}>{children}</code>
}

/** Единый стиль Markdown для описаний заданий и модалки с доп. информацией. */
export const markdownComponents: Components = {
  h1: ({ children }) => <h1 style={{ color: '#58a6ff', marginTop: '20px', marginBottom: '10px', fontSize: '1.5em' }}>{children}</h1>,
  h2: ({ children }) => <h2 style={{ color: '#58a6ff', marginTop: '16px', marginBottom: '8px', fontSize: '1.3em' }}>{children}</h2>,
  h3: ({ children }) => <h3 style={{ color: '#58a6ff', marginTop: '14px', marginBottom: '6px', fontSize: '1.2em' }}>{children}</h3>,
  p: ({ children }) => <p style={{ marginBottom: '12px' }}>{children}</p>,
  ul: ({ children }) => <ul style={{ marginLeft: '20px', marginBottom: '12px' }}>{children}</ul>,
  ol: ({ children }) => <ol style={{ marginLeft: '20px', marginBottom: '12px' }}>{children}</ol>,
  li: ({ children }) => <li style={{ marginBottom: '4px' }}>{children}</li>,
  img: ({ src, alt, title }) => {
    const options = parseMarkdownImageOptions(title)
    return (
      <img
        src={src}
        alt={alt || ''}
        title={options.title}
        style={markdownImageStyle(options)}
        loading="lazy"
      />
    )
  },
  code: MarkdownCode,
  pre: ({ children }) => (
    <InPreContext.Provider value={true}>
      <pre style={{ backgroundColor: '#0d1117', padding: '12px', borderRadius: '6px', overflow: 'auto', marginBottom: '12px' }}>
        {children}
      </pre>
    </InPreContext.Provider>
  ),
  blockquote: ({ children }) => (
    <blockquote style={{ borderLeft: '4px solid #58a6ff', paddingLeft: '12px', marginBottom: '12px', color: '#a9b1bb' }}>{children}</blockquote>
  ),
  strong: ({ children }) => <strong style={{ color: '#f85149' }}>{children}</strong>,
  em: ({ children }) => <em style={{ color: '#d29922' }}>{children}</em>,
  table: ({ children }) => <table style={{ borderCollapse: 'collapse', width: '100%', marginBottom: '12px' }}>{children}</table>,
  th: ({ children }) => <th style={{ border: '1px solid #243049', padding: '8px', backgroundColor: '#0d1117', textAlign: 'left' }}>{children}</th>,
  td: ({ children }) => <td style={{ border: '1px solid #243049', padding: '8px' }}>{children}</td>,
  tr: ({ children }) => <tr>{children}</tr>,
}
