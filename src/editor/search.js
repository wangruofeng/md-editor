// 匹配区间和 textarea 选区都使用 UTF-16 下标。用户输入按字面量处理。
export function findMatches(text, query, sensitive = false) {
  if (!query) return []
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(literal, sensitive ? 'gu' : 'giu')
  return Array.from(text.matchAll(pattern), (m) => m.index)
}

// 仅重写从首个匹配到末个匹配的区间，交给编辑器一次性写入。
export function batchEdit(text, hits, length, replacement) {
  const start = hits[0]
  const end = hits.at(-1) + length
  const parts = []
  let pos = start
  for (const hit of hits) {
    parts.push(text.slice(pos, hit), replacement)
    pos = hit + length
  }
  return [start, end, parts.join(''), replacement.length]
}

// 语法高亮会把同一行拆成若干文本节点。用 Range 跨节点标记，不改变源码或换行。
function matchRanges(layer, hits, length) {
  const ranges = []
  let offset = 0
  for (const row of layer.children) {
    if (ranges.length === hits.length) break
    const end = offset + row.textContent.length
    if (hits[ranges.length] < end) {
      const nodes = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
      let node = nodes.nextNode()
      function locate(index) {
        while (index > offset + node.length) {
          offset += node.length
          node = nodes.nextNode()
        }
        return [node, index - offset]
      }
      while (hits[ranges.length] < end) {
        const start = hits[ranges.length]
        const range = document.createRange()
        range.setStart(...locate(start))
        range.setEnd(...locate(start + length))
        ranges.push(range)
      }
    }
    offset = end + 1
  }
  return ranges
}

export function setupSearch({ source, layer, replace, notify, showEditor }) {
  const $ = (id) => document.getElementById(id)
  const panel = $('search'),
    query = $('query'),
    substitute = $('substitute')
  const matchCase = $('match-case')
  let hits = [],
    ranges = [],
    current = -1,
    origin = 0
  const highlights = window.CSS?.highlights

  function activate(index, reveal) {
    current = index
    const range = ranges[index]
    $('matches').textContent = range ? index + 1 + ' / ' + hits.length : query.value ? '无匹配' : ''
    for (const id of ['prev-match', 'next-match', 'replace-one', 'replace-all']) {
      $(id).disabled = !range
    }
    highlights?.delete('current-match')
    if (!range) {
      if (reveal && query.value) source().setSelectionRange(origin, origin)
      return
    }
    highlights?.set('current-match', new Highlight(range))
    if (!reveal) return
    const editor = source()
    editor.setSelectionRange(hits[index], hits[index] + query.value.length)
    const rect = range.getBoundingClientRect()
    const area = layer.getBoundingClientRect()
    if (rect.top < area.top + 8 || rect.bottom > area.bottom - 8) {
      editor.scrollTop = layer.scrollTop + rect.top - area.top - area.height / 3
      layer.scrollTop = editor.scrollTop
    }
  }

  function refresh(reveal = false) {
    if (panel.hidden) return
    const editor = source()
    hits = findMatches(editor.value, query.value, matchCase.getAttribute('aria-pressed') === 'true')
    ranges = matchRanges(layer, hits, query.value.length)
    if (highlights) {
      const marks = new Highlight()
      for (const range of ranges) marks.add(range)
      highlights.set('search-match', marks)
    }
    // 修改查找词时从最初的光标位置重新找，避免上一次自动选中跳过首个匹配。
    if (!reveal) origin = editor.selectionStart
    const next = hits.findIndex((pos) => pos >= origin)
    activate(hits.length ? Math.max(0, next) : -1, reveal)
  }

  function move(step) {
    if (!hits.length) return
    activate((current + step + hits.length) % hits.length, true)
    origin = hits[current]
  }

  function apply(all) {
    if (current < 0) return
    const editor = source()
    const count = hits.length
    const text = substitute.value
    const start = hits[current]
    const focus = document.activeElement
    const top = editor.scrollTop
    if (all) {
      replace(...batchEdit(editor.value, hits, query.value.length, text))
      editor.scrollTop = top
      notify('已替换 ' + count + ' 处')
    } else {
      replace(start, start + query.value.length, text)
    }
    // 原生写入触发 input 后已重算匹配。即使替换文本包含查找词，也跳过刚写入的部分。
    const next = hits.findIndex((pos) => pos >= start + text.length)
    if (hits.length) activate(Math.max(0, next), !all)
    origin = editor.selectionStart
    if (!all && hits.length) focus.focus({ preventScroll: true })
  }

  function open(forReplace = false) {
    const editor = source()
    origin = editor.selectionStart
    const selected = editor.value.slice(origin, editor.selectionEnd)
    if ((panel.hidden || document.activeElement === editor) && selected && !selected.includes('\n')) {
      query.value = selected
    }
    showEditor()
    panel.hidden = false
    $('find').setAttribute('aria-expanded', 'true')
    refresh(true)
    const target = forReplace && query.value ? substitute : query
    target.focus()
    target.select()
  }
  function close(reset = false) {
    panel.hidden = true
    $('find').setAttribute('aria-expanded', 'false')
    highlights?.delete('search-match')
    highlights?.delete('current-match')
    ranges = []
    hits = []
    current = -1
    if (reset) {
      query.value = substitute.value = ''
      matchCase.setAttribute('aria-pressed', 'false')
    }
  }

  $('find').onclick = () => (panel.hidden ? open() : close())
  $('close-search').onclick = () => {
    close()
    source().focus({ preventScroll: true })
  }
  query.oninput = () => refresh(true)
  matchCase.onclick = () => {
    matchCase.setAttribute('aria-pressed', matchCase.getAttribute('aria-pressed') !== 'true')
    refresh(true)
  }
  $('prev-match').onclick = () => move(-1)
  $('next-match').onclick = () => move(1)
  $('replace-one').onclick = () => apply(false)
  $('replace-all').onclick = () => apply(true)
  panel.onkeydown = (event) => {
    if (event.isComposing || event.key !== 'Enter') return
    if (event.target === query) move(event.shiftKey ? -1 : 1)
    else if (event.target === substitute) apply(false)
    else return
    event.preventDefault()
  }
  return { open, close, refresh }
}
