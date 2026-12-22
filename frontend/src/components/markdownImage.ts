import type { CSSProperties } from 'react'

export type MarkdownImageAlign = 'left' | 'center' | 'right'

export type MarkdownImageOptions = {
  width?: string
  height?: string
  align?: MarkdownImageAlign
  /** Оставшаяся часть title, если в ней не только параметры размера/выравнивания. */
  title?: string
}

/**
 * Разбирает параметры картинки из Markdown title:
 * `![alt](url "width=400 height=200 align=center")`.
 * Поддерживаются width (px или %), height (px) и align (left|center|right).
 */
export function parseMarkdownImageOptions(title?: string | null): MarkdownImageOptions {
  const options: MarkdownImageOptions = {}
  if (!title) return options

  const rest: string[] = []
  for (const token of title.trim().split(/\s+/)) {
    if (!token) continue

    const widthMatch = /^width=(\d+)(px|%)?$/i.exec(token)
    if (widthMatch) {
      const value = Number(widthMatch[1])
      if (value > 0) {
        const unit = (widthMatch[2] || 'px').toLowerCase()
        options.width = unit === '%' ? `${Math.min(100, value)}%` : `${Math.min(2000, value)}px`
        continue
      }
    }

    const heightMatch = /^height=(\d+)(px)?$/i.exec(token)
    if (heightMatch) {
      const value = Number(heightMatch[1])
      if (value > 0) {
        options.height = `${Math.min(2000, value)}px`
        continue
      }
    }

    const alignMatch = /^align=(left|center|right)$/i.exec(token)
    if (alignMatch) {
      options.align = alignMatch[1].toLowerCase() as MarkdownImageAlign
      continue
    }

    rest.push(token)
  }

  if (rest.length) options.title = rest.join(' ')
  return options
}

export function markdownImageStyle(options: MarkdownImageOptions): CSSProperties {
  const style: CSSProperties = {
    maxWidth: '100%',
    height: options.height ?? 'auto',
  }
  if (options.width) style.width = options.width

  if (options.align) {
    style.display = 'block'
    style.marginBottom = '12px'
    if (options.align === 'center') {
      style.marginLeft = 'auto'
      style.marginRight = 'auto'
    } else if (options.align === 'right') {
      style.marginLeft = 'auto'
      style.marginRight = '0'
    } else {
      style.marginLeft = '0'
      style.marginRight = 'auto'
    }
  }

  return style
}
