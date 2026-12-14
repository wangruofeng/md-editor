import { frontMatter } from './frontMatter.js'

import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({ html: false, linkify: true })
md.core.ruler.push('line-map', ({ tokens }) => {
  tokens.forEach((token, i) => {
    if (token.map && token.block && token.nesting === 1 && !token.hidden) {
      token.attrSet('data-line', token.map[0])
    }
    if (token.type !== 'list_item_open') return
    const inline = tokens[i + 2]
    const first = inline?.children?.[0]
    if (first?.type !== 'text' || !/^\[[ xX]\] /.test(inline.content)) return
    token.attrSet('class', 'task')
    const checked = first.content[1] !== ' '
    first.content = first.content.slice(4)
    inline.children.unshift({ type: 'task', checked })
  })
})
md.renderer.rules.task = (tokens, i) =>
  '<input type="checkbox" aria-label="完成任务"' + (tokens[i].checked ? ' checked' : '') + '>'
md.renderer.rules.table_open = (tokens, i, options, env, self) =>
  '<div class="table-wrap">' + self.renderToken(tokens, i, options)
md.renderer.rules.table_close = () => '</table></div>'
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  tokens[i].attrSet('target', '_blank')
  tokens[i].attrSet('rel', 'noopener noreferrer')
  return self.renderToken(tokens, i, options)
}

function properties(fields) {
  const escape = md.utils.escapeHtml
  const rows = Object.entries(fields).map(([key, value]) => {
    const values = Array.isArray(value) && value.length ? value : [value]
    const items = values.map((item) => {
      const label = item == null || item === '' ? '—' : typeof item === 'string' ? item : JSON.stringify(item)
      return '<span>' + escape(label) + '</span>'
    })
    return '<div class="property"><span>' + escape(key) + '</span><div>' + items.join('') + '</div></div>'
  })
  return (
    '<details class="properties" open><summary>文章属性 · ' +
    rows.length +
    '</summary>' +
    rows.join('') +
    '</details>'
  )
}

export function preview(text) {
  // 每个数组项对应一个顶层 DOM 节点，块内部仍由 markdown-it 处理。
  const env = {}
  const meta = frontMatter(text)
  const tokens = md.parse(meta?.body ?? text, env)
  const blocks = meta ? [properties(meta.fields)] : []
  let first = 0
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].level !== 0 || tokens[i].nesting === 1) continue
    const html = md.renderer.render(tokens.slice(first, i + 1), md.options, env).trim()
    if (html) blocks.push(html)
    first = i + 1
  }
  return blocks
}

// 从实际换行后的源码行和渲染块建立锚点，在相邻锚点之间线性插值。
export function connectScroll(source, layer, article, paper) {
  let anchors,
    enabled = true
  const pending = new WeakMap()
  const limit = (el) => Math.max(0, el.scrollHeight - el.clientHeight)

  function measure() {
    const maxSource = limit(source),
      maxArticle = limit(article)
    const points = [[0, 0]]
    const top = paper.getBoundingClientRect().top + parseFloat(getComputedStyle(paper).paddingTop)
    const first = layer.firstElementChild.offsetTop
    for (const block of paper.querySelectorAll('[data-line]')) {
      const row = layer.children[block.dataset.line]
      if (!row) continue
      const x = row.offsetTop - first
      const y = block.getBoundingClientRect().top - top
      const last = points.at(-1)
      if (x > last[0] && y > last[1] && x < maxSource && y < maxArticle) points.push([x, y])
    }
    points.push([maxSource, maxArticle])
    return points
  }

  function sync(from, force = false) {
    if (!force && (!enabled || document.body.dataset.view !== 'both')) return
    if (!limit(source) || !limit(article)) return
    anchors ??= measure()
    const i = from === source ? 0 : 1
    const to = i ? source : article
    const position = from.scrollTop
    const next = anchors.findIndex((p, n) => n && p[i] >= position)
    if (next < 1) return
    const a = anchors[next - 1],
      b = anchors[next]
    const fraction = (position - a[i]) / (b[i] - a[i])
    to.scrollTop = a[1 - i] + fraction * (b[1 - i] - a[1 - i])
    pending.set(to, to.scrollTop)
    layer.scrollTop = source.scrollTop
  }

  function onScroll({ currentTarget: el }) {
    if (el === source) layer.scrollTop = source.scrollTop
    const expected = pending.get(el)
    pending.delete(el)
    if (expected !== el.scrollTop) sync(el)
  }
  article.onscroll = source.onscroll = onScroll
  function refresh() {
    anchors = null
    layer.scrollTop = source.scrollTop
    sync(source)
  }
  const observer = new ResizeObserver(refresh)
  for (const el of [paper, source, article]) observer.observe(el)
  return {
    refresh,
    replaceSource(next) {
      observer.unobserve(source)
      source.onscroll = null
      source = next
      source.onscroll = onScroll
      observer.observe(source)
    },
    setEnabled(value) {
      enabled = value
      refresh()
    },
    switchView(next) {
      const old = document.body.dataset.view
      if (next === old) return
      const from = old === 'read' ? article : source
      const fraction = from.scrollTop / Math.max(1, limit(from))
      // 暂时保留两栏的尺寸，跨单栏切换时也能定位到原来的段落。
      document.body.dataset.view = 'both'
      anchors = null
      from.scrollTop = fraction * limit(from)
      sync(from, true)
      const target = next === 'read' ? article : source
      const targetFraction = target.scrollTop / Math.max(1, limit(target))
      document.body.dataset.view = next
      target.scrollTop = targetFraction * limit(target)
      refresh()
    },
  }
}
