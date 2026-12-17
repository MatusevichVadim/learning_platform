import type { Components } from 'react-markdown'

/** Компактный Markdown для админских форм: превью описаний и доп. информации. */
export const adminMarkdownComponents: Components = {
  h1: ({ children }) => <h1 style={{ color: '#58a6ff', marginTop: '0', marginBottom: '10px', fontSize: '1.3em' }}>{children}</h1>,
  h2: ({ children }) => <h2 style={{ color: '#58a6ff', marginTop: '16px', marginBottom: '8px', fontSize: '1.1em' }}>{children}</h2>,
  h3: ({ children }) => <h3 style={{ color: '#58a6ff', marginTop: '14px', marginBottom: '6px', fontSize: '1em' }}>{children}</h3>,
  p: ({ children }) => <p style={{ marginBottom: '8px' }}>{children}</p>,
  ul: ({ children }) => <ul style={{ marginLeft: '16px', marginBottom: '8px' }}>{children}</ul>,
  ol: ({ children }) => <ol style={{ marginLeft: '16px', marginBottom: '8px' }}>{children}</ol>,
  li: ({ children }) => <li style={{ marginBottom: '2px' }}>{children}</li>,
  code: ({ children }) => (
    <code style={{ backgroundColor: '#161b22', padding: '2px 4px', borderRadius: '3px', fontFamily: 'monospace' }}>{children}</code>
  ),
  pre: ({ children }) => (
    <pre style={{ backgroundColor: '#161b22', padding: '8px', borderRadius: '4px', overflow: 'auto', marginBottom: '8px' }}>{children}</pre>
  ),
  blockquote: ({ children }) => (
    <blockquote style={{ borderLeft: '3px solid #58a6ff', paddingLeft: '8px', marginBottom: '8px', color: '#a9b1bb' }}>{children}</blockquote>
  ),
  strong: ({ children }) => <strong style={{ color: '#f85149' }}>{children}</strong>,
  em: ({ children }) => <em style={{ color: '#d29922' }}>{children}</em>,
  table: ({ children }) => <table style={{ borderCollapse: 'collapse', width: '100%', marginBottom: '8px' }}>{children}</table>,
  th: ({ children }) => (
    <th style={{ border: '1px solid #243049', padding: '6px', backgroundColor: '#161b22', textAlign: 'left' }}>{children}</th>
  ),
  td: ({ children }) => <td style={{ border: '1px solid #243049', padding: '6px' }}>{children}</td>,
  tr: ({ children }) => <tr>{children}</tr>,
}
