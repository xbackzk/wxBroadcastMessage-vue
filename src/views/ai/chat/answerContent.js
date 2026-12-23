/** AI 对话正文解析：主答案完整展示，仅折叠明确标记的补充说明 */
export function parseAnswerContent(content, streaming = false, hasStructuredTable = false) {
  const text = String(content || '').replace(/\r\n?/g, '\n')
  const sourceLines = text.split('\n')
  const lines = hasStructuredTable ? removeMarkdownTables(sourceLines) : sourceLines
  // 标题可能跨多个流式片段到达，换行前不展示尚未完成的标题
  if (streaming && !text.endsWith('\n') && /^\s*#{1,6}(?:\s|$)/.test(lines[lines.length - 1])) {
    lines.pop()
  }
  const boundary = lines.findIndex((line) => {
    const heading = /^\s*#{1,6}\s+(.+?)(?:\s+#+)?\s*$/.exec(line)
    // 兼容“二、工作原理补充说明”等标题，明确的操作必需内容保持展开
    return (
      heading &&
      /补充说明\s*[:：]?$/.test(heading[1]) &&
      !/(步骤|参数|注意|风险|条件|要求)/.test(heading[1])
    )
  })
  return {
    main: parseBlocks(boundary < 0 ? lines : lines.slice(0, boundary)),
    supplement: parseBlocks(boundary < 0 ? [] : lines.slice(boundary + 1))
  }
}

function removeMarkdownTables(lines) {
  if (!lines.some(isMarkdownTableSeparator)) {
    return lines
  }
  return lines.filter((line) => !line.includes('|'))
}

function isMarkdownTableSeparator(line) {
  const text = line.trim()
  if (!text.includes('|')) {
    return false
  }
  const cells = text.replace(/^\|/, '').replace(/\|$/, '').split('|')
  return cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
}

function parseBlocks(lines) {
  const blocks = []
  for (const raw of lines) {
    const text = raw.trim()
    if (!text) continue
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(text)) {
      blocks.push({ type: 'divider' })
      continue
    }
    const heading = /^#{1,6}\s+(.+?)(?:\s+#+)?$/.exec(text)
    if (heading) {
      blocks.push({ type: 'heading', text: heading[1] })
      continue
    }
    const ordered = /^(\d+)(?:\.\s+|[、)）]\s*)(.+)$/.exec(text)
    const bullet = /^[-*•]\s+(.+)$/.exec(text)
    if (ordered || bullet) {
      const type = ordered ? 'ordered' : 'bullet'
      let block = blocks[blocks.length - 1]
      if (!block || block.type !== type) {
        block = { type, items: [] }
        blocks.push(block)
      }
      block.items.push({
        text: ordered ? ordered[2] : bullet[1],
        number: ordered ? Number(ordered[1]) : undefined
      })
    } else {
      blocks.push({ type: 'paragraph', text })
    }
  }
  return blocks
}

/** 用文本节点和加粗节点渲染正文，不执行模型输出中的 HTML */
export function formatAnswerInline(text) {
  const segments = []
  const regex = /\*\*([^*]+)\*\*/g
  let lastIndex = 0
  let match = regex.exec(text)
  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), bold: false })
    }
    segments.push({ text: match[1], bold: true })
    lastIndex = regex.lastIndex
    match = regex.exec(text)
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false })
  }
  return segments
}
