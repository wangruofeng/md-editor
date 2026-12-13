import test from 'node:test'
import assert from 'node:assert/strict'
import { markdownDocument, readDocument } from '../src/editor/import.js'

test('整篇粘贴保留 Markdown 缩进、行尾空格和空行，统一换行符', () => {
  const pasted = '\uFEFF\r\n# 北岸 / 旧码头 ##\r\n\r\n    code  \r换行\r\n'
  assert.deepEqual(markdownDocument(pasted), {
    name: '北岸 旧码头.md',
    text: '\n# 北岸 / 旧码头 ##\n\n    code  \n换行\n',
  })
})

test('只从文档开头的标题命名，代码块和普通段落内的标题不参与', () => {
  assert.equal(markdownDocument('## 读书笔记.md').name, '读书笔记.md')
  assert.equal(markdownDocument('正文\n# 后一节').name, '未命名.md')
  assert.equal(markdownDocument('    # 代码块').name, '未命名.md')
  assert.equal(markdownDocument('# ' + '🌱'.repeat(85)).name, '🌱'.repeat(80) + '.md')
})

test('空剪贴板和二进制内容不会生成待导入的文档', () => {
  assert.throws(() => markdownDocument(' \n\t'), /没有可导入/)
  assert.throws(() => markdownDocument('a\x00b', '错误.md'), /二进制/)
})

test('打开、拖放和粘贴文件共用读取规则，保留文件名和内容', async () => {
  for (const name of ['笔记.MD', '笔记.MarkDown', '笔记.txt']) {
    const file = new File(['# 另一标题\r\n\n- [x] 已完成'], name)
    assert.deepEqual(await readDocument([file]), { name, text: '# 另一标题\n\n- [x] 已完成' })
  }
})

test('多文件、扩展名错误及文件读取失败均不覆盖现有内容', async () => {
  const file = new File(['正文'], '笔记.md')
  await assert.rejects(readDocument([file, file]), /一次导入一个/)
  await assert.rejects(readDocument([new File(['x'], '笔记.md.png')]), /仅支持/)
  await assert.rejects(
    readDocument([
      {
        name: '不可读.md',
        text: async () => {
          throw Error()
        },
      },
    ]),
    /读取失败/,
  )
})
