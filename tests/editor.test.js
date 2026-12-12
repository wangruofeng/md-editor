import { findMatches, batchEdit } from '../src/editor/search.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { change, continuation, paragraph } from '../src/editor/formatting.js'
import { preview } from '../src/editor/preview.js'

function apply(text, [start, end, inserted]) {
  return text.slice(0, start) + inserted + text.slice(end)
}

test('重复加粗恢复原文并保持选区', () => {
  const text = '看日出'
  const edit = change(text, 1, 3, 'bold')
  const result = apply(text, edit)
  assert.equal(result, '看**日出**')
  const [start, , , from, to] = edit
  assert.equal(apply(result, change(result, start + from, start + to, 'bold')), text)
})

test('切换标题只影响当前行，正文移除标记', () => {
  const text = '# 春\n## 夏'
  assert.equal(paragraph(text, 5), 2)
  assert.equal(paragraph('\n# 秋', 0), 0)
  assert.equal(apply(text, change(text, 6, 6, 3)), '# 春\n### 夏')
  assert.equal(apply(text, change(text, 6, 6, 0)), '# 春\n夏')
})

test('多行列表切换保留后续段落与空行', () => {
  const text = '雨\n雾\n溪水'
  const result = apply(text, change(text, 0, 4, 'ordered'))
  assert.equal(result, '1. 雨\n2. 雾\n溪水')
  assert.equal(apply(result, change(result, 0, 9, 'ordered')), text)
  assert.equal(apply('雨\n\n雾', change('雨\n\n雾', 0, 4, 'quote')), '> 雨\n\n> 雾')
})

test('回车续写有序项和未勾选的任务，空项退出，代码块内不续写', () => {
  for (const [input, expected] of [
    ['9. 春', '9. 春\n10. '],
    ['- [x] 茶', '- [x] 茶\n- [ ] '],
    ['- ', ''],
    ['> 引用', '> 引用\n> '],
  ])
    assert.equal(apply(input, continuation(input, input.length)), expected)
  const code = '```md\n- 示例'
  assert.equal(continuation(code, code.length), undefined)
})

test('选中的代码单独成块，保留上下文', () => {
  assert.equal(apply('上下文', change('上下文', 1, 2, 'fence')), '上\n\n```\n下\n```\n\n文')
})

test('预览按顶层块分隔，保留任务行号、表格和跨段引用链接', () => {
  const html = preview(
    '# 标题\n\n- [x] 一\n- [ ] 二\n\n|a|b|\n|---|---|\n|1|2|\n\n[山][a]\n\n[a]: https://example.org',
  )
  assert.equal(html.length, 4)
  assert.match(html[0], /<h1 data-line="0">/)
  assert.match(html[1], /data-line="2" class="task"><input .* checked>/)
  assert.match(html[1], /data-line="3" class="task">/)
  assert.match(html[2], /^<div class="table-wrap"><table/)
  assert.match(html[3], /href="https:\/\/example.org"/)
})

test('原始 HTML 和围栏中的标记均按文本展示', () => {
  const html = preview('<em>文字</em>\n\n```md\n- [x] 示例\n```').join('')
  assert.match(html, /&lt;em&gt;/)
  assert.doesNotMatch(html, /<em>|<input/)
})

test('字面查找支持中文、表情和 Markdown 特殊符号', () => {
  assert.deepEqual(findMatches('山😀山山', '山'), [0, 3, 4])
  assert.deepEqual(findMatches('**a** [a](b)', '**'), [0, 3])
  assert.deepEqual(findMatches('a+b.*', '+b.*'), [1])
  assert.deepEqual(findMatches('不匹配', ''), [])
  assert.deepEqual(findMatches('aaa', 'aa'), [0])
})

test('大小写切换不偏移 Unicode 选区', () => {
  assert.deepEqual(findMatches('İaA', 'a'), [1, 2])
  assert.deepEqual(findMatches('İaA', 'a', true), [1])
})

test('批量替换只处理原文匹配，支持删除与美元符号', () => {
  const text = '甲山\n**山山**乙'
  const hits = findMatches(text, '山')
  assert.equal(apply(text, batchEdit(text, hits, 1, '')), '甲\n****乙')
  assert.equal(apply(text, batchEdit(text, hits, 1, '山$&')), '甲山$&\n**山$&山$&**乙')
})
