/**
 * Markdown 源码语法高亮（用于编辑器 textarea 的叠加高亮层）。
 *
 * 设计要点：
 * - 纯函数，输入 Markdown 源码字符串，输出带 `<span class="md-tok-xxx">` 的 HTML 串。
 * - 每个原始字符在输出中恰好出现一次（经 HTML 转义或被 span 包裹），
 *   span 不跨越换行，因此配合 `white-space: pre-wrap` 可与 textarea 像素级对齐。
 * - 采用「行扫描 + 行内正则匹配 + 重叠区间贪心去重」的轻量方案，不引入新依赖。
 */

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

interface InlineMatch {
  start: number;
  end: number; // exclusive
  cls: string;
}

/** 收集一行内的所有行内标记匹配（可能重叠，后续贪心去重）。 */
function collectInlineMatches(text: string): InlineMatch[] {
  const matches: InlineMatch[] = [];
  let m: RegExpExecArray | null;

  // 行内代码（反引号），内部不再解析
  const codeRe = /(`+)([\s\S]+?)(\1)/g;
  while ((m = codeRe.exec(text)) !== null) {
    matches.push({ start: m.index, end: m.index + m[0].length, cls: 'md-tok-code' });
  }
  // 图片 ![alt](url)
  const imgRe = /(!\[)([^\]]*)\]\(([^)\s]*)(?:\s+"[^"]*")?\)/g;
  while ((m = imgRe.exec(text)) !== null) {
    matches.push({ start: m.index, end: m.index + m[0].length, cls: 'md-tok-image' });
  }
  // 链接 [text](url) —— 要求 [ 前非 !，避免与图片重复
  const linkRe = /(?<!!)(\[)([^\]]*)\]\(([^)\s]*)(?:\s+"[^"]*")?\)/g;
  while ((m = linkRe.exec(text)) !== null) {
    matches.push({ start: m.index, end: m.index + m[0].length, cls: 'md-tok-link' });
  }
  // 加粗 ** ** 或 __ __（\1 反向引用保证开闭标记一致）
  const boldRe = /(\*\*|__)(?!\s)([\s\S]+?)(?!\s)\1/g;
  while ((m = boldRe.exec(text)) !== null) {
    matches.push({ start: m.index, end: m.index + m[0].length, cls: 'md-tok-bold' });
  }
  // 斜体 * * 或 _ _
  const italicRe = /(\*|_)(?!\s)([^*\n]+?)(?!\s)\1/g;
  while ((m = italicRe.exec(text)) !== null) {
    matches.push({ start: m.index, end: m.index + m[0].length, cls: 'md-tok-italic' });
  }

  // 起始位置升序、长度降序（长度优先，使 ** 自然胜过 *）
  matches.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  return matches;
}

/** 对单行文本做行内高亮：输出 HTML，未匹配部分转义，匹配部分包裹 span。 */
/** 对单行文本做行内高亮：输出 HTML，未匹配部分转义，匹配部分包裹 span。 */
function tokenizeInline(text: string): string {
  const all = collectInlineMatches(text);
  // 贪心选取不重叠区间（collectInlineMatches 已按 start 升序、长度降序排序）
  const chosen: InlineMatch[] = [];
  let end = 0;
  for (const mt of all) {
    if (mt.start >= end) {
      chosen.push(mt);
      end = mt.end;
    }
  }

  let result = '';
  let pos = 0;
  for (const mt of chosen) {
    result += escapeHtml(text.slice(pos, mt.start));
    result += `<span class="${mt.cls}">${escapeHtml(text.slice(mt.start, mt.end))}</span>`;
    pos = mt.end;
  }
  result += escapeHtml(text.slice(pos));
  return result;
}

/* SVG 源码行内词法：注释（复用 codeblock 灰色）/ 标签（含尖括号）/ 属性名 / 引号属性值。
   属性名仅在后随 = 时匹配，= 与标签间文本内容保持原色。 */
const SVG_LINE_TOKEN_RE = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z][\w:.-]*|\/?>|[A-Za-z_][\w:.-]*(?=\s*=)|"[^"]*"|'[^']*'/g;

function svgTokenClass(token: string): string {
  if (token.startsWith('<!--')) return 'md-tok-codeblock';
  if (token.startsWith('"') || token.startsWith("'")) return 'md-tok-svg-str';
  if (/[A-Za-z_]/.test(token[0])) return 'md-tok-svg-attr';
  return 'md-tok-svg-tag';
}

/** 对单行 SVG/HTML 源码做语法着色：未匹配部分（文本内容、=、空白）转义保持原色。 */
function tokenizeSvgLine(text: string): string {
  let result = '';
  let pos = 0;
  const re = new RegExp(SVG_LINE_TOKEN_RE.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    result += escapeHtml(text.slice(pos, m.index));
    result += `<span class="${svgTokenClass(m[0])}">${escapeHtml(m[0])}</span>`;
    pos = m.index + m[0].length;
  }
  result += escapeHtml(text.slice(pos));
  return result;
}

/**
 * 把 Markdown 源码转成带语法高亮 span 的 HTML（保留原换行 `\n`）。
 * 行级元素（标题/引用/代码块/列表/分割线/frontmatter/SVG 元素）整体着色；
 * 普通行与引用/列表的内容部分做行内标记着色。
 */
export function tokenizeMarkdown(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  let inCodeBlock = false;
  let inFrontmatter = false;
  let isFirstLine = true;
  let svgElementDepth = 0;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const trimmed = line.trim();

    // frontmatter 起始（仅文档首行 --- 触发）
    if (isFirstLine) {
      isFirstLine = false;
      if (trimmed === '---') {
        inFrontmatter = true;
        out.push(`<span class="md-tok-frontmatter">${escapeHtml(line)}</span>`);
        continue;
      }
    }

    // frontmatter 区间内整体着色，遇到闭合 --- 结束
    if (inFrontmatter) {
      if (trimmed === '---') inFrontmatter = false;
      out.push(`<span class="md-tok-frontmatter">${escapeHtml(line)}</span>`);
      continue;
    }

    // 围栏代码块：``` 切换状态，整行（含围栏与内容）着色
    if (/^\s*```/.test(line)) {
      inCodeBlock = !inCodeBlock;
      out.push(`<span class="md-tok-codeblock">${escapeHtml(line)}</span>`);
      continue;
    }
    if (inCodeBlock) {
      out.push(`<span class="md-tok-codeblock">${escapeHtml(line)}</span>`);
      continue;
    }

    // SVG 元素源码：行首 <svg 进入、</svg> 退出（嵌套计数），块内按 SVG 词法着色；
    // 仅行首触发，行中提及 `<svg>`（如行内代码）不影响正常 markdown 解析
    if (svgElementDepth > 0 || /^<svg[\s/>]/i.test(trimmed)) {
      out.push(tokenizeSvgLine(line));
      const selfClosing = (trimmed.match(/<svg\b[^>]*?\/>/gi) || []).length;
      const opens = (trimmed.match(/<svg[\s/>]/gi) || []).length - selfClosing;
      const closes = (trimmed.match(/<\/svg\s*>/gi) || []).length;
      svgElementDepth = Math.max(0, svgElementDepth + opens - closes);
      continue;
    }

    // 分割线 --- / *** / ___（至少三个相同字符）
    if (/^\s*([-*_])(\1{2,})[ \t]*$/.test(line)) {
      out.push(`<span class="md-tok-hr">${escapeHtml(line)}</span>`);
      continue;
    }

    // ATX 标题（#~######，# 后需空格或行尾）
    if (/^#{1,6}(\s|$)/.test(line)) {
      out.push(`<span class="md-tok-heading">${escapeHtml(line)}</span>`);
      continue;
    }

    // 引用 >（含嵌套 >）：前缀着色，剩余内容行内解析
    const bq = line.match(/^\s{0,3}(?:>\s?)+/);
    if (bq) {
      const prefix = bq[0];
      out.push(`<span class="md-tok-quote">${escapeHtml(prefix)}</span>${tokenizeInline(line.slice(prefix.length))}`);
      continue;
    }

    // 列表（无序/有序/任务列表）：标记与复选框着色，内容行内解析
    const li = line.match(/^(\s*)([-*+]|\d+\.)\s+(\[[ xX]\]\s+)?/);
    if (li) {
      const indent = li[1];
      const marker = li[0].slice(indent.length); // 标记 + 空格 + 可选任务框
      const content = line.slice(li[0].length);
      out.push(`${escapeHtml(indent)}<span class="md-tok-list">${escapeHtml(marker)}</span>${tokenizeInline(content)}`);
      continue;
    }

    // 普通行：行内解析
    out.push(tokenizeInline(line));
  }

  return out.join('\n');
}
