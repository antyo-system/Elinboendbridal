import type { ReactNode } from 'react'
import {
  parseMarkdown,
  safeMarkdownUrl,
  type MarkdownBlock,
  type MarkdownInline,
} from '../utils/articleMarkdown'

interface ArticleMarkdownProps {
  content: string
  className?: string
}

function renderInline(tokens: MarkdownInline[], keyPrefix: string): ReactNode[] {
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`

    switch (token.type) {
      case 'strong':
        return <strong key={key}>{renderInline(token.children, key)}</strong>
      case 'emphasis':
        return <em key={key}>{renderInline(token.children, key)}</em>
      case 'code':
        return (
          <code key={key} className="rounded bg-cream-100 px-1.5 py-0.5 text-[0.9em]">
            {token.text}
          </code>
        )
      case 'image': {
        const src = safeMarkdownUrl(token.url, false)
        return src ? (
          <img
            key={key}
            src={src}
            alt={token.text}
            loading="lazy"
            className="my-5 h-auto max-w-full rounded-xl"
          />
        ) : (
          <span key={key}>{token.text}</span>
        )
      }
      case 'link': {
        const href = safeMarkdownUrl(token.url)
        if (!href) return <span key={key}>{token.text}</span>

        const external = /^https?:\/\//i.test(href)
        const whatsapp = /^https?:\/\/(?:www\.)?wa\.me\//i.test(href)
        return (
          <a
            key={key}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className={
              whatsapp
                ? 'my-3 inline-flex items-center bg-primary-700 px-5 py-3 font-bold text-white transition-colors hover:bg-primary-800'
                : 'font-semibold text-primary-800 underline decoration-primary-300 underline-offset-2 hover:text-primary-900'
            }
          >
            {renderInline(token.children, key)}
          </a>
        )
      }
      default:
        return token.text
    }
  })
}

function renderBlock(block: MarkdownBlock, index: number): ReactNode {
  const key = `article-block-${index}`

  switch (block.type) {
    case 'heading': {
      const content = renderInline(block.content, key)
      if (block.level <= 2) {
        return (
          <h2 key={key} className="pt-3 font-display text-2xl font-bold text-charcoal-900">
            {content}
          </h2>
        )
      }
      if (block.level === 3) {
        return (
          <h3 key={key} className="pt-2 font-display text-xl font-bold text-charcoal-900">
            {content}
          </h3>
        )
      }
      return (
        <h4 key={key} className="pt-2 font-display text-lg font-bold text-charcoal-800">
          {content}
        </h4>
      )
    }
    case 'paragraph':
      return (
        <p key={key} className="leading-8 text-charcoal-700">
          {renderInline(block.content, key)}
        </p>
      )
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="border-l-4 border-primary-400 bg-cream-50 px-5 py-4 italic leading-7 text-charcoal-700"
        >
          {block.lines.map((line, lineIndex) => (
            <span key={`${key}-quote-${lineIndex}`}>
              {lineIndex > 0 && <br />}
              {renderInline(line, `${key}-quote-${lineIndex}`)}
            </span>
          ))}
        </blockquote>
      )
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul'
      return (
        <List
          key={key}
          className={`space-y-2 pl-6 leading-7 text-charcoal-700 ${
            block.ordered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {block.items.map((item, itemIndex) => (
            <li key={`${key}-item-${itemIndex}`}>
              {renderInline(item, `${key}-item-${itemIndex}`)}
            </li>
          ))}
        </List>
      )
    }
    case 'divider':
      return <hr key={key} className="my-8 border-cream-300" />
  }
}

export function ArticleMarkdown({ content, className = '' }: ArticleMarkdownProps) {
  return (
    <div className={`space-y-6 text-base leading-relaxed text-charcoal-800 ${className}`}>
      {parseMarkdown(content).map(renderBlock)}
    </div>
  )
}
