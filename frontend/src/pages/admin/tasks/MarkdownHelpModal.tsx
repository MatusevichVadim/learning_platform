type Props = { onClose: () => void }

const h4Style = { color: '#58a6ff', marginTop: '20px', marginBottom: '10px' } as const
const boxStyle = { backgroundColor: '#0d1117', padding: '12px', borderRadius: '6px', marginBottom: '16px' } as const
const codeStyle = { color: '#a9b1bb' } as const

export function MarkdownHelpModal({ onClose }: Props) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#151c2c',
          border: '1px solid #243049',
          borderRadius: '14px',
          padding: '20px',
          maxWidth: '700px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, color: '#e6edf3' }}>Справка по Markdown</h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#a9b1bb', fontSize: '20px', cursor: 'pointer', padding: '4px' }}
          >
            ×
          </button>
        </div>

        <div style={{ color: '#e6edf3', lineHeight: '1.6' }}>
          <h4 style={h4Style}>Заголовки</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}># Заголовок 1</code> →{' '}
              <h1 style={{ color: '#58a6ff', margin: '0', fontSize: '1.2em' }}>Заголовок 1</h1>
            </div>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>## Заголовок 2</code> →{' '}
              <h2 style={{ color: '#58a6ff', margin: '0', fontSize: '1.1em' }}>Заголовок 2</h2>
            </div>
            <div>
              <code style={codeStyle}>### Заголовок 3</code> →{' '}
              <h3 style={{ color: '#58a6ff', margin: '0', fontSize: '1em' }}>Заголовок 3</h3>
            </div>
          </div>

          <h4 style={h4Style}>Форматирование текста</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>**жирный текст**</code> → <strong style={{ color: '#f85149' }}>жирный текст</strong>
            </div>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>*курсив*</code> → <em style={{ color: '#d29922' }}>курсив</em>
            </div>
            <div>
              <code style={codeStyle}>***жирный курсив***</code> →{' '}
              <strong style={{ color: '#f85149' }}>
                <em style={{ color: '#d29922' }}>жирный курсив</em>
              </strong>
            </div>
          </div>

          <h4 style={h4Style}>Код</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>`код`</code> →{' '}
              <code style={{ backgroundColor: '#161b22', padding: '2px 4px', borderRadius: '3px' }}>код</code>
            </div>
            <div>
              <code style={codeStyle}>
                ```<br />
                блок кода
                <br />
                ```
              </code>{' '}
              →
              <pre style={{ backgroundColor: '#161b22', padding: '8px', borderRadius: '4px', marginTop: '4px', fontSize: '12px' }}>
                блок кода
              </pre>
            </div>
          </div>

          <h4 style={h4Style}>Списки</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '12px' }}>
              <div style={{ marginBottom: '4px' }}>
                <code style={codeStyle}>- элемент списка</code>
              </div>
              <div style={{ marginBottom: '4px' }}>
                <code style={codeStyle}>- другой элемент</code>
              </div>
              <div style={{ marginLeft: '20px', marginBottom: '8px' }}>→</div>
              <ul style={{ marginLeft: '20px', marginBottom: '0' }}>
                <li style={{ marginBottom: '2px' }}>элемент списка</li>
                <li>другой элемент</li>
              </ul>
            </div>
            <div>
              <div style={{ marginBottom: '4px' }}>
                <code style={codeStyle}>1. нумерованный</code>
              </div>
              <div style={{ marginBottom: '4px' }}>
                <code style={codeStyle}>2. список</code>
              </div>
              <div style={{ marginLeft: '20px', marginBottom: '8px' }}>→</div>
              <ol style={{ marginLeft: '20px', marginBottom: '0' }}>
                <li style={{ marginBottom: '2px' }}>нумерованный</li>
                <li>список</li>
              </ol>
            </div>
          </div>

          <h4 style={h4Style}>Цитаты</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>{'>'} Это цитата</code>
            </div>
            <div style={{ marginLeft: '20px' }}>→</div>
            <blockquote style={{ borderLeft: '4px solid #58a6ff', paddingLeft: '12px', marginBottom: '0', color: '#a9b1bb' }}>
              Это цитата
            </blockquote>
          </div>

          <h4 style={h4Style}>Ссылки</h4>
          <div style={boxStyle}>
            <div>
              <code style={codeStyle}>[текст ссылки](url)</code> →{' '}
              <a href="#" style={{ color: '#58a6ff' }}>
                текст ссылки
              </a>
            </div>
          </div>

          <h4 style={h4Style}>Картинки</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '8px' }}>
              Проще всего нажать кнопку <strong style={{ color: '#e6edf3' }}>🖼️ Картинка</strong> в тулбаре —
              файл загрузится на сервер, а в текст добавится готовая разметка.
            </div>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>![подпись](url картинки)</code> — картинка обычного размера.
            </div>
            <div style={{ marginBottom: '8px' }}>
              <code style={codeStyle}>![схема](/uploads/image.png "width=400 align=center")</code>
            </div>
            <div style={{ color: '#a9b1bb', fontSize: '12px', lineHeight: 1.6 }}>
              В кавычках после адреса можно задать размер и выравнивание:
              <br />
              <code style={codeStyle}>width=400</code> или <code style={codeStyle}>width=50%</code> — ширина
              (пиксели или проценты);
              <br />
              <code style={codeStyle}>height=200</code> — высота в пикселях;
              <br />
              <code style={codeStyle}>align=left|center|right</code> — выравнивание (слева, по центру, справа).
            </div>
          </div>

          <h4 style={h4Style}>Таблицы</h4>
          <div style={boxStyle}>
            <div style={{ marginBottom: '8px', fontSize: '12px', color: '#a9b1bb', fontFamily: 'monospace' }}>
              | Заголовок 1 | Заголовок 2 |<br />
              |------------|-----------|<br />
              | Ячейка 1 | Ячейка 2 |<br />
              | Ячейка 3 | Ячейка 4 |
            </div>
            <div style={{ marginLeft: '20px', marginBottom: '8px' }}>→</div>
            <table style={{ borderCollapse: 'collapse', width: '100%', marginBottom: '0' }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid #243049', padding: '6px', backgroundColor: '#161b22', textAlign: 'left' }}>
                    Заголовок 1
                  </th>
                  <th style={{ border: '1px solid #243049', padding: '6px', backgroundColor: '#161b22', textAlign: 'left' }}>
                    Заголовок 2
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ border: '1px solid #243049', padding: '6px' }}>Ячейка 1</td>
                  <td style={{ border: '1px solid #243049', padding: '6px' }}>Ячейка 2</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #243049', padding: '6px' }}>Ячейка 3</td>
                  <td style={{ border: '1px solid #243049', padding: '6px' }}>Ячейка 4</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
