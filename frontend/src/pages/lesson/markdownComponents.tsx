import type { Components } from 'react-markdown'

/** Единый стиль Markdown для описаний заданий и модалки с доп. информацией. */
export const markdownComponents: Components = {
  h1: ({ children }) => <h1 style={{ color: '#58a6ff', marginTop: '20px', marginBottom: '10px', fontSize: '1.5em' }}>{children}</h1>,
  h2: ({ children }) => <h2 style={{ color: '#58a6ff', marginTop: '16px', marginBottom: '8px', fontSize: '1.3em' }}>{children}</h2>,
  h3: ({ children }) => <h3 style={{ color: '#58a6ff', marginTop: '14px', marginBottom: '6px', fontSize: '1.2em' }}>{children}</h3>,
  p: ({ children }) => <p style={{ marginBottom: '12px' }}>{children}</p>,
  ul: ({ children }) => <ul style={{ marginLeft: '20px', marginBottom: '12px' }}>{children}</ul>,
  ol: ({ children }) => <ol style={{ marginLeft: '20px', marginBottom: '12px' }}>{children}</ol>,
  li: ({ children }) => <li style={{ marginBottom: '4px' }}>{children}</li>,
  code: ({ children }) => <code style={{ backgroundColor: '#0d1117', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>{children}</code>,
  pre: ({ children }) => <pre style={{ backgroundColor: '#0d1117', padding: '12px', borderRadius: '6px', overflow: 'auto', marginBottom: '12px' }}>{children}</pre>,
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
