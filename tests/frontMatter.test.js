import test from 'node:test'
import assert from 'node:assert/strict'
import { preview } from '../src/editor/preview.js'
import { markdownDocument } from '../src/editor/import.js'

test('属性与正文分离，保留任务行号和日期格式', () => {
  const [meta, body] = preview('\uFEFF---\r\ndate: 2026-01-01\r\ntags: [山, 水]\r\n---\r\n- [ ] 出发')
  assert.match(meta, /2026-01-01/)
  assert.match(meta, /山<\/span><span>水/)
  assert.match(body, /data-line="4"/)
})
test('嵌套属性和键名按文本显示', () => {
  const [meta] = preview('---\n<img>: {name: "<script>"}\n---')
  assert.match(meta, /&lt;img&gt;/)
  assert.match(meta, /&lt;script&gt;/)
})
test('普通分隔线、无效或未闭合属性不会吞掉正文', () => {
  for (const text of ['正文\n---\na: b\n---', '---\n正文\n---', '---\na: [\n---', '---\na: b']) {
    assert.doesNotMatch(preview(text).join(''), /<details/)
  }
})
test('导入优先使用文件名、属性标题、正文标题，保留源码', () => {
  const text = '---\ntitle: 山间\n---\n# 正文'
  assert.deepEqual(markdownDocument(text), { text, name: '山间.md' })
  assert.equal(markdownDocument(text, '原文.md').name, '原文.md')
  assert.equal(markdownDocument(text.replace('title', 'author')).name, '正文.md')
})
