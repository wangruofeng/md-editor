import {
  createIcons,
  Search,
  CaseSensitive,
  ArrowUp,
  ArrowDown,
  SquarePen,
  Columns2,
  Eye,
  FolderOpen,
  Download,
  Copy,
  Bold,
  Italic,
  Strikethrough,
  TextQuote,
  List,
  ListOrdered,
  Code,
  Link,
  Image,
  Table2,
  Minus,
  Undo2,
  Redo2,
  ALargeSmall,
  Ellipsis,
  ListChecks,
  CodeXml,
  FilePlus2,
  ChevronDown,
  Moon,
  Sun,
  Check,
  CircleCheck,
  Maximize,
  Minimize,
  BookOpen,
  Keyboard,
  Pencil,
  X,
  Plus,
} from 'lucide'
import { tokenizeMarkdown } from './editor/mdSourceHighlight'
import { setupSearch } from './editor/search'
import { change, continuation, paragraph } from './editor/formatting'
import { connectScroll, preview } from './editor/preview'
import sample from './samples/sample.md?raw'
import previousSample from './samples/sample-v1.md?raw'

const $ = (selector) => document.querySelector(selector)
const all = (selector) => document.querySelectorAll(selector)
let input = $('textarea'),
  title = $('#name')
const layer = $('#layer'),
  paper = $('#paper')
const root = document.documentElement,
  body = document.body
const narrow = matchMedia('(max-width: 760px)')
const scroll = connectScroll(input, layer, $('article'), paper)
const mac = /Mac|iPhone|iPad/.test(navigator.platform)
const draftKey = 'jianmo-v1'
const sampleName = '山间手记.md'
let draft,
  prefs = {},
  toastTimer,
  activeLine,
  copyTimer
try {
  draft = JSON.parse(localStorage.getItem(draftKey))
  Object.assign(prefs, JSON.parse(localStorage.getItem('jianmo-display')))
} catch {}

function remember(name, value) {
  prefs[name] = value
  try {
    localStorage.setItem('jianmo-display', JSON.stringify(prefs))
  } catch {}
}

function notify(message) {
  clearTimeout(toastTimer)
  $('#toast').textContent = message
  $('#toast').classList.add('visible')
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 1800)
}

function saveDraft() {
  const status = $('#status')
  try {
    localStorage.setItem(draftKey, JSON.stringify({ title: title.value, text: input.value }))
    status.classList.remove('failed')
    $('#status span').textContent = '已保存到本机'
  } catch {
    status.classList.add('failed')
    $('#status span').textContent = '未保存，请下载备份'
  }
}

const formats = [
  ['bold', 'bold', '加粗', 'B'],
  ['italic', 'italic', '斜体', 'I'],
  ['strike', 'strikethrough', '删除线'],
  ['code', 'code', '行内代码', 'E'],
  null,
  ['quote', 'text-quote', '引用'],
  ['list', 'list', '无序列表'],
  ['ordered', 'list-ordered', '有序列表'],
  ['task', 'list-checks', '任务列表'],
  null,
  ['link', 'link', '链接', 'K'],
  ['image', 'image', '图片'],
  ['table', 'table-2', '表格'],
  ['fence', 'code-xml', '代码块'],
  ['rule', 'minus', '分隔线'],
]
function buildTools() {
  for (const item of formats) {
    if (!item) {
      $('#tools').insertAdjacentHTML('beforeend', '<span class="rule extra-rule"></span>')
      continue
    }
    const [action, icon, label, key] = item
    const button = document.createElement('button')
    button.dataset.action = action
    if (key) button.dataset.key = key
    button.setAttribute('aria-label', label)
    button.innerHTML = '<i data-lucide="' + icon + '"></i>'
    if (!['bold', 'italic'].includes(action)) {
      const extra = ['image', 'table', 'fence', 'rule', 'task'].includes(action)
      button.setAttribute(extra ? 'data-extra' : 'data-small', '')
      const other = button.cloneNode(true)
      other.removeAttribute('data-key')
      other.append(label)
      $('#overflow').append(other)
    }
    $('#tools').append(button)
  }
  $('#tools').insertAdjacentHTML(
    'beforeend',
    '<button id="more" aria-label="更多工具" popovertarget="overflow"><i data-lucide="ellipsis"></i></button>',
  )
  for (const [level, label] of [
    '正文',
    '一级标题',
    '二级标题',
    '三级标题',
    '四级标题',
    '五级标题',
    '六级标题',
  ].entries()) {
    const button = document.createElement('button')
    button.innerHTML = '<b>' + (level ? 'H' + level : '¶') + '</b>' + label
    button.onclick = () => format(level)
    $('#headings').append(button)
  }
  createIcons({
    icons: {
      Search,
      CaseSensitive,
      ArrowUp,
      ArrowDown,
      SquarePen,
      Columns2,
      Eye,
      FolderOpen,
      Download,
      Copy,
      Bold,
      Italic,
      Strikethrough,
      TextQuote,
      List,
      ListOrdered,
      Code,
      Link,
      Image,
      Table2,
      Minus,
      Undo2,
      Redo2,
      ALargeSmall,
      Ellipsis,
      ListChecks,
      CodeXml,
      FilePlus2,
      ChevronDown,
      Moon,
      Sun,
      Check,
      CircleCheck,
      Maximize,
      Minimize,
      BookOpen,
      Keyboard,
      Pencil,
      X,
      Plus,
    },
  })
}
buildTools()
const search = setupSearch({
  source: () => input,
  layer,
  replace,
  notify,
  showEditor() {
    if (body.dataset.view === 'read')
      view(narrow.matches || body.classList.contains('focus') ? 'edit' : 'both')
  },
})

function historyState() {
  if (document.activeElement !== input) return
  for (const command of ['undo', 'redo']) {
    $('#' + command).disabled = !document.queryCommandEnabled(command)
  }
}

function selection() {
  const { value, selectionStart: start, selectionEnd: end } = input
  const pos = input.selectionDirection === 'backward' ? start : end
  const before = value.slice(0, pos)
  const line = before.split('\n').length
  const column = [...before.slice(before.lastIndexOf('\n') + 1)].length + 1
  activeLine?.classList.remove('current')
  activeLine = layer.children[line - 1]
  activeLine?.classList.add('current')
  $('#cursor').textContent = '行 ' + line + '，列 ' + column
  $('#selection').textContent = end > start ? '已选 ' + [...value.slice(start, end)].length + ' 字符' : ''
  const level = paragraph(value, pos)
  $('#heading span').textContent = level ? 'H' + level : '正文'
  Array.from($('#headings').children).forEach((el, i) => el.classList.toggle('active', level === i))
  historyState()
}

// 只替换发生变化的连续区间，保留未改动的图片、代码块和表格的滚动位置。
const previous = new WeakMap()
function updateBlocks(element, blocks) {
  const old = previous.get(element) || []
  if (element.childNodes.length !== old.length) {
    element.innerHTML = blocks.join('')
    previous.set(element, blocks)
    return
  }
  let first = 0,
    last = old.length,
    end = blocks.length
  while (first < last && old[first] === blocks[first]) first++
  while (last > first && end > first && old[last - 1] === blocks[end - 1]) {
    last--
    end--
  }
  if (first === last && first === end) return
  const range = document.createRange()
  range.setStart(element, first)
  range.setEnd(element, last)
  range.deleteContents()
  if (first < end) range.insertNode(range.createContextualFragment(blocks.slice(first, end).join('')))
  previous.set(element, blocks)
}

function render() {
  const text = input.value
  const lines = tokenizeMarkdown(text).split('\n')
  updateBlocks(
    layer,
    lines.map((line) => '<div class="line">' + line + '</div>'),
  )
  updateBlocks(paper, preview(text))
  $('#count').textContent = lines.length + ' 行　' + [...text.replace(/\s/g, '')].length + ' 字符'
  selection()
  scroll.refresh()
  search.refresh()
  saveDraft()
}
// 优先使用浏览器原生撤销栈。工具栏操作结束后焦点回到源码。
function replace(start, end, text, from = text.length, to = from) {
  input.focus({ preventScroll: true })
  if (input.value.slice(start, end) === text) {
    input.setSelectionRange(start + from, start + to)
    return
  }
  input.setSelectionRange(start, end)
  if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) {
    input.setRangeText(text, start, end, 'end')
    render()
  }
  input.setSelectionRange(start + from, start + to)
  selection()
}

function format(action) {
  const { value, selectionStart: start, selectionEnd: end } = input
  if (action === 'link' || action === 'image') {
    const image = action === 'image'
    $('#insert-title').textContent = image ? '插入图片' : '插入链接'
    $('#label').textContent = image ? '图片说明' : '链接文字'
    $('#caption').value = value.slice(start, end)
    $('#url').value = ''
    $('#url').setCustomValidity('')
    $('#insert').showModal()
    $(start === end ? '#caption' : '#url').focus()
    $('#insert form').onsubmit = (event) => {
      event.preventDefault()
      const url = $('#url').value.trim().replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')
      if (!url || !/^(https?:\/\/|\/|\.\/|\.\.\/|#|mailto:)/i.test(url)) {
        $('#url').setCustomValidity('请输入完整网址或相对路径')
        $('#url').reportValidity()
        return
      }
      const caption = ($('#caption').value || (image ? '' : url)).replace(/[\[\]]/g, '\\$&')
      $('#insert').close()
      replace(start, end, (image ? '!' : '') + '[' + caption + '](' + url + ')')
    }
    return
  }
  replace(...change(value, start, end, action))
}
$('#url').oninput = () => $('#url').setCustomValidity('')
all('[data-action]').forEach((btn) => (btn.onclick = () => format(btn.dataset.action)))
$('#tools').onmousedown = (e) => {
  if (e.target.closest('button')) e.preventDefault()
}
for (const cmd of ['undo', 'redo']) {
  $('#' + cmd).disabled = true
  $('#' + cmd).onclick = () => {
    input.focus()
    document.execCommand(cmd)
    historyState()
  }
}
function continueList(e) {
  if (
    e.key !== 'Enter' ||
    e.isComposing ||
    e.shiftKey ||
    e.ctrlKey ||
    e.metaKey ||
    input.selectionStart !== input.selectionEnd
  )
    return
  const edit = continuation(input.value, input.selectionStart)
  if (edit) {
    e.preventDefault()
    replace(...edit)
  }
}
paper.onchange = (event) => {
  if (event.target.type !== 'checkbox') return
  const index = Number(event.target.closest('li').dataset.line)
  const lines = input.value.split('\n')
  const offset = lines[index].search(/\[[ xX]\] /)
  if (offset < 0) return
  const start = lines.slice(0, index).join('\n').length + (index ? 1 : 0) + offset + 1
  const { selectionStart, selectionEnd, scrollTop } = input
  const mark = event.target.checked ? 'x' : ' '
  if (body.dataset.view === 'read') {
    input.setRangeText(mark, start, start + 1)
    render()
  } else {
    replace(start, start + 1, mark)
    input.setSelectionRange(selectionStart, selectionEnd)
    input.scrollTop = scrollTop
  }
}

function view(next) {
  if (next === 'read') search.close()
  scroll.switchView(next)
  all('[data-mode]').forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.mode === next))
}
all('[data-mode]').forEach(
  (btn) =>
    (btn.onclick = () => {
      view(btn.dataset.mode)
      if (!narrow.matches) remember('view', btn.dataset.mode)
    }),
)
function defaultView() {
  view(narrow.matches ? 'edit' : prefs.view || 'both')
}
narrow.onchange = defaultView

function split(percent) {
  const width = Math.min(68, Math.max(32, Math.round(percent)))
  root.style.setProperty('--split', width + '%')
  $('#divider').setAttribute('aria-valuenow', width)
  return width
}
const divider = $('#divider')
divider.onpointerdown = (event) => {
  divider.setPointerCapture(event.pointerId)
  divider.classList.add('drag')
}
divider.onpointermove = (event) => {
  if (divider.hasPointerCapture(event.pointerId)) split((event.clientX / innerWidth) * 100)
}
divider.onlostpointercapture = () => {
  divider.classList.remove('drag')
  remember('split', Number(divider.getAttribute('aria-valuenow')))
}
divider.ondblclick = () => remember('split', split(50))
divider.onkeydown = (event) => {
  const step = { ArrowLeft: -2, ArrowRight: 2 }[event.key]
  if (step) remember('split', split(Number(divider.getAttribute('aria-valuenow')) + step))
  if (event.key === 'Home') divider.ondblclick()
}

function applyPrefs() {
  const size = prefs.size || 16
  root.style.setProperty('--size', size + 'px')
  $('#display span').textContent = $('#reset-size').textContent = size + ' px'
  $('#larger').disabled = size >= 22
  $('#smaller').disabled = size <= 14
  body.classList.toggle('no-numbers', prefs.numbers === false)
  body.classList.toggle('serif', !!prefs.serif)
  for (const id of ['sync', 'numbers', 'serif']) {
    $('#' + id).setAttribute('aria-checked', prefs[id] ?? id !== 'serif')
  }
  scroll.setEnabled(prefs.sync !== false)
}
for (const id of ['sync', 'numbers', 'serif']) {
  const button = $('#' + id)
  button.onclick = () => {
    remember(id, button.getAttribute('aria-checked') !== 'true')
    applyPrefs()
  }
}
for (const [id, delta] of [
  ['smaller', -1],
  ['larger', 1],
  ['reset-size', 0],
]) {
  $('#' + id).onclick = () => {
    remember('size', delta ? (prefs.size || 16) + delta : 16)
    applyPrefs()
  }
}
function updateThemeButton() {
  $('#theme').setAttribute('aria-label', root.dataset.theme === 'dark' ? '切换浅色模式' : '切换深色模式')
}
$('#theme').onclick = $('#night').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem('jianmo-theme', root.dataset.theme)
  } catch {}
  updateThemeButton()
}
let previousView
$('#focus').onclick = $('#exit').onclick = () => {
  const focus = body.classList.toggle('focus')
  if (focus) previousView = body.dataset.view
  view(
    focus
      ? previousView === 'read'
        ? 'read'
        : 'edit'
      : narrow.matches && previousView === 'both'
        ? 'edit'
        : previousView,
  )
  $('#exit').hidden = !focus
  if (body.dataset.view !== 'read') input.focus({ preventScroll: true })
}

$('#copy').onclick = $('#copy-menu').onclick = async () => {
  try {
    await navigator.clipboard.writeText(input.value)
    $('#copy').classList.add('done')
    $('#copy span').textContent = '已复制'
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      $('#copy').classList.remove('done')
      $('#copy span').textContent = '复制源码'
    }, 1600)
    if (narrow.matches || body.dataset.view === 'read') notify('源码已复制')
  } catch {
    notify('复制失败，请手动复制')
  }
}
$('#save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([input.value], { type: 'text/markdown' }))
  a.download = (title.value.trim().replace(/\.(md|markdown|txt)$/i, '') || '未命名') + '.md'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function bindFields() {
  input.onkeydown = continueList
  input.oninput = render
  input.onfocus = selection
  input.onselectionchange = selection
  title.oninput = saveDraft
  title.onkeydown = (e) => {
    if (e.key === 'Enter') title.blur()
  }
  title.onfocus = () => title.select()
}
bindFields()

function load(text, name) {
  input.value = text
  $('#undo').disabled = $('#redo').disabled = true
  title.value = name
  input.setSelectionRange(0, 0)
  input.scrollTop = $('article').scrollTop = 0
  render()
}
function openDocument(text, name) {
  function proceed() {
    search.close(true)
    if (body.dataset.view === 'read') view(narrow.matches ? 'edit' : 'both')
    // 切换文档时使用新的输入控件，避免撤销跨越文档边界。
    const freshInput = input.cloneNode()
    const freshTitle = title.cloneNode()
    input.replaceWith(freshInput)
    title.replaceWith(freshTitle)
    input = freshInput
    title = freshTitle
    bindFields()
    scroll.replaceSource(input)
    load(text, name)
    if (!text || !narrow.matches) input.focus()
  }
  if (!input.value || (input.value === sample && title.value === sampleName)) return proceed()
  const confirm = $('#replace')
  confirm.returnValue = 'cancel'
  confirm.onclose = () => {
    if (confirm.returnValue === 'cancel') return
    if (confirm.returnValue === 'backup') $('#save').click()
    proceed()
  }
  confirm.showModal()
}
const file = $('[type=file]')
$('#open').onclick = $('#import').onclick = () => file.click()
$('#rename').onclick = () => title.focus()
$('#new').onclick = () => openDocument('', '未命名.md')
$('#load-sample').onclick = $('#example').onclick = () => openDocument(sample, sampleName)
file.onchange = async () => {
  const item = file.files[0]
  file.value = ''
  if (!item) return
  try {
    openDocument(await item.text(), item.name)
  } catch {
    notify('文件读取失败')
  }
}

function place(el, anchor) {
  const rect = anchor.getBoundingClientRect()
  const x = Math.min(rect.left, innerWidth - el.offsetWidth - 10)
  const y =
    rect.bottom + el.offsetHeight + 10 > innerHeight ? rect.top - el.offsetHeight - 7 : rect.bottom + 7
  el.style.left = Math.max(x, 10) + 'px'
  el.style.top = Math.max(y, 8) + 'px'
}
all('[popover]').forEach((panel) => {
  panel.ontoggle = (event) => {
    if (event.newState === 'open') place(panel, $('[popovertarget="' + panel.id + '"]'))
  }
  if (panel.id !== 'type-panel')
    panel.addEventListener(
      'click',
      (e) => {
        if (e.target.closest('button')) panel.hidePopover()
      },
      true,
    )
})
window.addEventListener('resize', () => $(':popover-open')?.hidePopover())
all('[data-close]').forEach((btn) => (btn.onclick = () => btn.closest('dialog').close()))
$('#keyboard').onclick = () => $('#shortcuts').showModal()

const shortcuts = new Map()
const tip = $('#tip')
let tipTimer
function hideTip() {
  clearTimeout(tipTimer)
  tip.hidden = true
}
all('button[aria-label]').forEach((btn) => {
  if (btn.closest('dialog,[popover]')) return
  const key = btn.dataset.key
  const keys = key ? [mac ? '⌘' : 'Ctrl', ...key.split('+')] : []
  if (key) {
    shortcuts.set(key, btn)
    const row = document.createElement('div')
    row.innerHTML =
      '<dt>' +
      btn.getAttribute('aria-label') +
      '</dt><dd>' +
      keys.map((k) => '<kbd>' + k + '</kbd>').join('') +
      '</dd>'
    $('#shortcuts dl').append(row)
  }
  btn.onpointerenter = (e) => {
    if (e.pointerType !== 'mouse' || btn.disabled || $(':popover-open')) return
    hideTip()
    tipTimer = setTimeout(() => {
      tip.textContent = btn.getAttribute('aria-label')
      if (key) {
        const hint = document.createElement('span')
        hint.textContent = keys.join(' ')
        tip.append(hint)
      }
      tip.hidden = false
      place(tip, btn)
    }, 450)
  }
  btn.onpointerleave = btn.onpointerdown = hideTip
})
document.addEventListener('keydown', (e) => {
  hideTip()
  if (e.isComposing || $('dialog[open]')) return
  if (e.key === 'Escape' && !$('#search').hidden && !$(':popover-open')) {
    e.preventDefault()
    search.close()
    input.focus({ preventScroll: true })
    return
  }
  const findKey = e.key.toLowerCase() === 'f' || e.code === 'KeyF'
  const replaceKey = (e.ctrlKey && e.key.toLowerCase() === 'h') || (e.metaKey && e.altKey && findKey)
  if (!e.shiftKey && (replaceKey || ((e.ctrlKey || e.metaKey) && findKey && !e.altKey))) {
    e.preventDefault()
    $(':popover-open')?.hidePopover()
    search.open(replaceKey)
    return
  }
  if (e.key === 'Escape' && body.classList.contains('focus') && !$(':popover-open')) $('#exit').click()
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return
  const key = (e.shiftKey ? 'Shift+' : '') + e.key.toUpperCase()
  const btn = shortcuts.get(key)
  if (!btn || btn === $('#undo') || btn === $('#redo')) return
  if (btn.dataset.action && e.target !== input) return
  e.preventDefault()
  btn.click()
})

updateThemeButton()
split(prefs.split || 50)
applyPrefs()
const untouched = draft?.title === sampleName && draft.text === previousSample
load(untouched ? sample : (draft?.text ?? sample), draft?.title ?? sampleName)
defaultView()
