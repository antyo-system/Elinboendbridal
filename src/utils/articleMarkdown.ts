export type MarkdownInline =
  | { type: 'text' | 'code'; text: string }
  | { type: 'strong' | 'emphasis'; text: string; children: MarkdownInline[] }
  | { type: 'link'; text: string; url: string; children: MarkdownInline[] }
  | { type: 'image'; text: string; url: string }

export type MarkdownBlock =
  | { type: 'heading'; level: number; content: MarkdownInline[] }
  | { type: 'paragraph'; content: MarkdownInline[] }
  | { type: 'blockquote'; lines: MarkdownInline[][] }
  | { type: 'list'; ordered: boolean; items: MarkdownInline[][] }
  | { type: 'divider' }

export function escapeMarkdownText(value: string): string {
  return value.replace(/([\\`*_{}\[\]()#+.!|>~-])/g, '\\$1')
}

function unescapeMarkdownText(value: string): string {
  return value.replace(/\\([\\`*_{}\[\]()#+.!|>~-])/g, '$1')
}

export function safeMarkdownUrl(value: string, allowMailto = true): string | null {
  const url = value.trim()
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url
  if (allowMailto && /^mailto:[^\s]+$/i.test(url)) return url
  if (/^(?:\/(?!\/)|#)[^\s]*$/.test(url)) return url
  return null
}

const BLOCK_START =
  /^\s{0,3}(?:#{1,6}\s+|(?:-{3,}|\*{3,}|_{3,})\s*$|>\s?|(?:[-+*]\s+|\d+[.)]\s+))/

export function parseMarkdownInline(value: string): MarkdownInline[] {
  const pattern =
    /\\([\\`*_{}\[\]()#+.!|>~-])|(!?)\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|__(.+?)__|\*([^*]+)\*|_([^_]+)_|`([^`]+)`/g
  const tokens: MarkdownInline[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  const pushText = (text: string) => {
    const lastToken = tokens[tokens.length - 1]
    if (lastToken?.type === 'text') {
      lastToken.text += text
    } else {
      tokens.push({ type: 'text', text })
    }
  }

  while ((match = pattern.exec(value)) !== null) {
    if (match.index > lastIndex) {
      pushText(value.slice(lastIndex, match.index))
    }

    if (match[1] !== undefined) {
      pushText(match[1])
    } else if (match[3] !== undefined && match[4] !== undefined) {
      const text = unescapeMarkdownText(match[3])
      tokens.push(
        match[2]
          ? { type: 'image', text, url: match[4] }
          : { type: 'link', text, url: match[4], children: parseMarkdownInline(match[3]) }
      )
    } else if (match[5] !== undefined || match[6] !== undefined) {
      const rawText = match[5] ?? match[6]
      tokens.push({
        type: 'strong',
        text: unescapeMarkdownText(rawText),
        children: parseMarkdownInline(rawText),
      })
    } else if (match[7] !== undefined || match[8] !== undefined) {
      const rawText = match[7] ?? match[8]
      tokens.push({
        type: 'emphasis',
        text: unescapeMarkdownText(rawText),
        children: parseMarkdownInline(rawText),
      })
    } else if (match[9] !== undefined) {
      tokens.push({ type: 'code', text: unescapeMarkdownText(match[9]) })
    }

    lastIndex = pattern.lastIndex
  }

  if (lastIndex < value.length) {
    pushText(value.slice(lastIndex))
  }

  return tokens
}

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    const trimmed = line.trim()

    if (!trimmed) {
      index += 1
      continue
    }

    if (/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: 'divider' })
      index += 1
      continue
    }

    const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length,
        content: parseMarkdownInline(heading[2]),
      })
      index += 1
      continue
    }

    if (/^ {0,3}>\s?/.test(line)) {
      const quoteLines: MarkdownInline[][] = []
      while (index < lines.length && /^ {0,3}>\s?/.test(lines[index])) {
        quoteLines.push(parseMarkdownInline(lines[index].replace(/^ {0,3}>\s?/, '')))
        index += 1
      }
      blocks.push({ type: 'blockquote', lines: quoteLines })
      continue
    }

    const firstListItem = line.match(/^ {0,3}([-+*])\s+(.*)|^ {0,3}(\d+)[.)]\s+(.*)$/)
    if (firstListItem) {
      const ordered = firstListItem[3] !== undefined
      const items: MarkdownInline[][] = []
      while (index < lines.length) {
        const item = lines[index].match(/^ {0,3}([-+*])\s+(.*)|^ {0,3}(\d+)[.)]\s+(.*)$/)
        if (!item || (item[3] !== undefined) !== ordered) break
        items.push(parseMarkdownInline(item[2] ?? item[4]))
        index += 1
      }
      blocks.push({ type: 'list', ordered, items })
      continue
    }

    const paragraphLines = [line]
    index += 1
    while (
      index < lines.length &&
      lines[index].trim() &&
      !BLOCK_START.test(lines[index])
    ) {
      paragraphLines.push(lines[index])
      index += 1
    }
    blocks.push({
      type: 'paragraph',
      content: parseMarkdownInline(paragraphLines.join(' ')),
    })
  }

  return blocks
}
