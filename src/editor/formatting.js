// 所有操作返回一个局部替换和相对选区，DOM 写入统一走浏览器的编辑历史。
const wrap = { bold: '**', italic: '*', strike: '~~', code: '`' }
const prefix = { quote: '> ', list: '- ', ordered: '1. ', task: '- [ ] ' }
const marker = /^(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/
const heading = /^#{1,6}(?:[ \t]+|$)/
const blocks = {
  table: '| 列一 | 列二 |\n| --- | --- |\n| 内容 | 内容 |',
  fence: '```\n代码\n```',
  rule: '---',
}

export function paragraph(value, position) {
  const start = position ? value.lastIndexOf('\n', position - 1) + 1 : 0
  const first = value.slice(start).split('\n', 1)[0]
  return first.match(heading)?.[0].trim().length || 0
}

export function change(value, start, end, action) {
  const selected = value.slice(start, end)
  const tag = wrap[action]
  if (tag) {
    const inside = value.slice(0, start).endsWith(tag) && value.slice(end).startsWith(tag)
    const isBold =
      action === 'italic' && value.slice(0, start).endsWith('**') && !value.slice(0, start).endsWith('***')
    if (inside && !isBold) {
      return [start - tag.length, end + tag.length, selected, 0, selected.length]
    }
    if (
      selected.length > tag.length * 2 &&
      selected.startsWith(tag) &&
      selected.endsWith(tag) &&
      !(action === 'italic' && selected.startsWith('**'))
    ) {
      const plain = selected.slice(tag.length, -tag.length)
      return [start, end, plain, 0, plain.length]
    }
    const text = selected || '文字'
    return [start, end, tag + text + tag, tag.length, tag.length + text.length]
  }

  if (blocks[action]) {
    const before = value.slice(0, start)
    const after = value.slice(end)
    const left = before ? '\n'.repeat(2 - before.match(/\n{0,2}$/)[0].length) : ''
    const right = after ? '\n'.repeat(2 - after.match(/^\n{0,2}/)[0].length) : '\n'
    const text = action === 'fence' && selected ? '```\n' + selected + '\n```' : blocks[action]
    const result = left + text + right
    if (action === 'rule') return [start, end, result]
    const offset = left.length + (action === 'fence' ? 4 : 2)
    return [start, end, result, offset, offset + (action === 'fence' && selected ? selected.length : 2)]
  }

  const begin = start ? value.lastIndexOf('\n', start - 1) + 1 : 0
  const next = value.indexOf('\n', selected.endsWith('\n') ? end - 1 : end)
  const finish = next < 0 ? value.length : next
  const lines = value.slice(begin, finish).split('\n')
  const isHeading = typeof action === 'number'
  const symbol = isHeading ? (action ? '#'.repeat(action) + ' ' : '') : prefix[action]
  const pattern = isHeading ? heading : action === 'quote' ? /^> ?/ : marker
  const remove =
    !isHeading &&
    lines.some((line) => line.trim()) &&
    lines.every((line) => {
      if (!line.trim()) return true
      const mark = line.match(pattern)?.[0]
      return action === 'ordered' ? /^\d/.test(mark) : mark === symbol
    })
  const changed = lines.map((line, index) => {
    if (lines.length > 1 && !line.trim()) return line
    const lead = action === 'ordered' ? index + 1 + '. ' : symbol
    return (remove ? '' : lead) + line.replace(pattern, '')
  })
  const result = changed.join('\n')
  if (start !== end) return [begin, finish, result, 0, result.length]
  const caret = Math.max(remove ? 0 : symbol.length, start - begin + result.length - lines[0].length)
  return [begin, finish, result, caret, caret]
}

export function continuation(value, caret) {
  const before = value.slice(0, caret)
  const line = before.slice(before.lastIndexOf('\n') + 1)
  const match = line.match(/^(\s*)([-+*]|(\d+)\.|>)(\s+)(\[[ xX]\]\s+)?(.*)$/)
  if (!match || (before.match(/^ *(?:```|~~~)/gm) || []).length % 2) return
  if (!match[6] && (caret === value.length || value[caret] === '\n')) return [caret - line.length, caret, '']
  const mark = match[3] ? Number(match[3]) + 1 + '.' : match[2]
  return [caret, caret, '\n' + match[1] + mark + ' ' + (match[5] ? '[ ] ' : '')]
}
