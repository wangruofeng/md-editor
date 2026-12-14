import { parseDocument, isMap } from 'yaml'

export function frontMatter(text) {
  if (!/^\uFEFF?---[ \t]*\r?\n/.test(text)) return null
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)(?<=\n)(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(text)
  if (!match) return null
  try {
    const doc = parseDocument(match[1], { schema: 'failsafe', logLevel: 'silent' })
    if (doc.errors.length || doc.warnings.length || !isMap(doc.contents)) return null
    const fields = doc.toJS({ maxAliasCount: 0 })
    // 留空行以保留正文滚动锚点和任务列表行号。
    const lines = match[0].split('\n').length - 1
    return { fields, body: '\n'.repeat(lines) + text.slice(match[0].length) }
  } catch {
    return null
  }
}
