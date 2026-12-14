import { frontMatter } from './frontMatter.js'

const formats = /\.(md|markdown|txt)$/i

export function markdownDocument(raw, filename) {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (text.includes('\0')) throw new Error('无法导入二进制文件，请使用 UTF-8 文本')
  if (filename) return { text, name: filename }
  if (!text.trim()) throw new Error('没有可导入的文本')

  // 从文章属性或开头的标题推断文件名，不修改源码里的缩进、尾空格或换行。
  const meta = frontMatter(text)
  const heading = (meta?.body ?? text).match(/^(?:[ \t]*\n)* {0,3}#{1,6}[ \t]+([^\n]+)/)?.[1] || ''
  const field = meta?.fields.title
  const title = (typeof field === 'string' && field.trim() ? field : heading)
    .replace(/[ \t]+#+[ \t]*$/, '')
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.md$/i, '')
  return { text, name: ([...title].slice(0, 80).join('').trim() || '未命名') + '.md' }
}

export async function readDocument(files) {
  if (files.length !== 1) throw new Error('请一次导入一个文件')
  const file = files[0]
  if (!formats.test(file.name)) throw new Error('仅支持 .md、.markdown 和 .txt 文件')
  let text
  try {
    text = await file.text()
  } catch {
    throw new Error('文件读取失败，请重新选择文件')
  }
  return markdownDocument(text, file.name)
}

function hasFiles(transfer) {
  return transfer.files.length > 0 || transfer.types.includes('Files')
}

function getText(transfer) {
  return transfer.getData('text/markdown') || transfer.getData('text/plain')
}

export function setupImport({ openDocument, notify, replace }) {
  const $ = (selector) => document.querySelector(selector)
  const picker = $('input[type=file]')
  const zone = $('#drop-zone')
  const manual = $('#manual-paste')
  const field = $('#paste-text')
  const submit = manual.querySelector('.primary')
  let request = 0

  // 拖放和粘贴的数据只在当前事件里可读。读取文件期间若已切换文档，丢弃旧结果。
  async function load(read) {
    const id = ++request
    const source = $('#editor textarea')
    $(':popover-open')?.hidePopover()
    let doc
    try {
      doc = await read()
    } catch (error) {
      if (id === request) notify(error.message)
      return
    }
    if (id !== request || !source.isConnected || $('dialog[open]')) return
    if (doc) openDocument(doc.text, doc.name)
    else manual.showModal()
  }

  $('#open').onclick = $('#import').onclick = () => picker.click()
  picker.onchange = () => {
    const files = Array.from(picker.files)
    picker.value = ''
    if (files.length) load(() => readDocument(files))
  }
  $('#paste').onclick = $('#paste-menu').onclick = () =>
    load(async () => {
      let text
      try {
        text = await navigator.clipboard.readText()
      } catch {
        // 浏览器不支持或用户未授权时，仍可通过系统粘贴操作导入。
        return
      }
      if (text.trim()) return markdownDocument(text)
    })
  field.oninput = () => (submit.disabled = !field.value.trim())
  manual.onclose = () => {
    field.value = ''
    submit.disabled = true
  }
  manual.querySelector('form').onsubmit = (event) => {
    event.preventDefault()
    const text = field.value
    manual.close()
    load(() => markdownDocument(text))
  }

  function transferDocument(transfer) {
    if (hasFiles(transfer)) return readDocument(transfer.files)
    return markdownDocument(getText(transfer))
  }
  document.addEventListener('paste', (event) => {
    const data = event.clipboardData
    if (!data || event.defaultPrevented || event.target.closest?.('input, [contenteditable]')) return
    if ($('dialog[open]')) {
      if (!manual.open || field.value || !hasFiles(data)) return
      manual.close()
    }
    // 在源码中保留系统粘贴、选区替换和撤销行为，文件始终按文档打开。
    if (!hasFiles(data) && event.target.matches?.('#editor textarea')) {
      if (data.types.includes('text/plain') || !data.types.includes('text/markdown')) return
      event.preventDefault()
      const { selectionStart, selectionEnd } = event.target
      replace(selectionStart, selectionEnd, getText(data).replace(/\r\n?/g, '\n'))
      return
    }
    event.preventDefault()
    load(() => transferDocument(data))
  })

  let internal = false
  function resetDrag() {
    zone.hidden = true
    internal = false
  }
  document.addEventListener('dragstart', () => (internal = true))
  document.addEventListener('dragend', resetDrag)
  window.addEventListener('blur', resetDrag)
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) zone.hidden = true
  })
  function drag(event) {
    const data = event.dataTransfer
    if (!data) return
    const files = hasFiles(data)
    if (!files && (internal || event.target.closest?.('input, dialog, [contenteditable]'))) {
      zone.hidden = true
      return
    }
    // 即使是无效文件也阻止浏览器跳转，避免离开当前草稿。
    event.preventDefault()
    const types = data.types
    const text =
      types.includes('text/markdown') || (types.includes('text/plain') && !types.includes('text/uri-list'))
    const pasteFile = manual.open && !field.value && files
    const accept = pasteFile || (!$('dialog[open]') && (files || text))
    if (event.type === 'drop') {
      resetDrag()
      if (pasteFile) manual.close()
      if (accept) load(() => transferDocument(data))
    } else {
      data.dropEffect = accept ? 'copy' : 'none'
      zone.hidden = !accept
    }
  }
  for (const type of ['dragenter', 'dragover', 'drop']) document.addEventListener(type, drag)
}
