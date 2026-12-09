// 「看不懂指数」：不调用任何模型，纯规则数一数一段话里有多少普通人看不懂的东西。
// 数四样：没解释的行话、没解释的英文和代号、贴给读者看的代码、太长的句子。
// 引用块不数：那是转给别人看的话。
// 它量的是"有多少拦路的词"，量不出"讲得对不对、清不清楚"，所以只当提醒用，不当裁判。
import { EVERYDAY, GLOSSARY } from './glossary.js'

const LATIN = /^[A-Za-z0-9 _.+/#-]+$/
const CJK = /[\u4e00-\u9fff]/
const LONG_SENTENCE = 60
// 紧跟在词后面、说明"作者正在解释它"的说法
const EXPLAIN_AFTER = /^[\s*_`」”"']{0,4}(?:[（(][^）)]*[\u4e00-\u9fff][^）)]{2,}[）)]|(?:也就是|就是|指的是|是指|意思是|相当于|可以理解为|可以看作|好比|类似于?|是一[种个套类台份张道串段]|是用来)|[^。！？!?，,\n]{0,8}[，,]\s*(?:也就是|就是|指的是|意思是|相当于|可以理解为|可以看作|好比|即))/
// 词被放在括号里，前面是大白话说法：「存数据的大表格（数据库）」
const PLAIN_BEFORE = /[\u4e00-\u9fff]{3,}\s*[（(]\s*$/

// 中文没有空格分词，个别词会撞上别的说法：「并发布」里的「并发」不是行话
const NOT_FOLLOWED_BY = { 并发: '布|出|现|生', 分支: '机构|行', 部署: '兵|警' }

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function termPattern(term) {
  return LATIN.test(term)
    ? new RegExp(`(?<![A-Za-z0-9_])${escapeRe(term)}(?![A-Za-z0-9_])`, 'gi')
    : new RegExp(escapeRe(term) + (NOT_FOLLOWED_BY[term] ? `(?!${NOT_FOLLOWED_BY[term]})` : ''), 'g')
}

// 把代码块、行内代码、网址拿掉，只留给人读的话；拿掉的部分单独计数。
export function splitProse(text) {
  const codeBlocks = []
  const inlineCode = []
  const quotes = []
  let prose = String(text ?? '').replace(/\r\n?/g, '\n')
  prose = prose.replace(/(```|~~~)[^\n]*\n[\s\S]*?(?:\n\1[^\n]*|$)/g, (m) => { codeBlocks.push(m); return '\n' })
  // 引用块（每行以 > 开头）是转给别人看的话，比如"把这段发给帮你做网站的人"，不是写给读者的，不计入
  prose = prose.replace(/(?:^|\n)(?:[ \t]*>[^\n]*(?:\n|$))+/g, (m) => { quotes.push(m.trim()); return '\n' })
  prose = prose.replace(/`([^`\n]+)`/g, (_m, code) => { inlineCode.push(code.trim()); return ' ' })
  prose = prose.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // Markdown 链接只留文字
  prose = prose.replace(/https?:\/\/[^\s)）>\]]+/g, ' ')
  prose = prose.replace(/<[^>\n]+>/g, ' ')
  return { prose, codeBlocks, inlineCode, quotes }
}

function isExplained(prose, start, end) {
  if (EXPLAIN_AFTER.test(prose.slice(end, end + 60))) return true
  return PLAIN_BEFORE.test(prose.slice(Math.max(0, start - 24), start)) && /^\s*[）)]/.test(prose.slice(end, end + 3))
}

function findTerms(prose, glossary, known) {
  // 长的名字先认领位置：「上下文窗口」不该再被「上下文」数一遍
  const names = glossary
    .filter(([term, , ...aliases]) => ![term, ...aliases].some((n) => known.has(n.toLowerCase())))
    .flatMap((entry) => [entry[0], ...entry.slice(2)].map((n) => ({ entry, n })))
    .sort((a, b) => b.n.length - a.n.length)
  const taken = [] // 已经被行话表认领的位置，免得再算成"不认识的英文"
  const found = new Map()
  for (const { entry, n } of names) {
    for (const m of prose.matchAll(termPattern(n))) {
      const s = m.index
      const e = s + m[0].length
      if (taken.some(([ts, te]) => s < te && e > ts)) continue
      taken.push([s, e])
      const hit = found.get(entry) ?? { term: m[0], plain: entry[1], count: 0, first: s, ok: false }
      hit.count += 1
      if (s < hit.first) { hit.first = s; hit.term = m[0] }
      if (isExplained(prose, s, e)) hit.ok = true
      found.set(entry, hit)
    }
  }
  const pick = (ok) => [...found.values()].filter((h) => h.ok === ok).sort((a, b) => a.first - b.first).map(({ term, plain, count }) => ({ term, plain, count }))
  return { unexplained: pick(false), explained: pick(true), taken }
}

const looksLikeCode = (t) => /[_/\\]|\.[A-Za-z]|[a-z][A-Z]|\d[A-Za-z]|[A-Za-z]\d/.test(t) || /^-{1,2}[a-z]/.test(t)

function findUnknownLatin(prose, taken, known) {
  const everyday = new Set(EVERYDAY.map((w) => w.toLowerCase()))
  const seen = new Map()
  for (const m of prose.matchAll(/(?<![A-Za-z0-9_])-{0,2}[A-Za-z][A-Za-z0-9_./\\-]*[A-Za-z0-9]|(?<![A-Za-z0-9_])[A-Za-z]{2,}/g)) {
    const s = m.index
    const e = s + m[0].length
    if (taken.some(([ts, te]) => s < te && e > ts)) continue
    const token = m[0]
    const key = token.toLowerCase()
    if (everyday.has(key) || known.has(key)) continue
    const entry = seen.get(key) ?? { token, count: 0, explained: false, kind: looksLikeCode(token) ? 'code' : /^[A-Z0-9]{2,6}$/.test(token) ? 'acronym' : 'word' }
    entry.count += 1
    if (isExplained(prose, s, e)) entry.explained = true
    seen.set(key, entry)
  }
  return [...seen.values()].filter((x) => !x.explained).map(({ explained, ...x }) => x)
}

const visibleLength = (s) => (s.match(/[\u4e00-\u9fff]/g) || []).length + (s.match(/[A-Za-z0-9]+/g) || []).length * 2

function findLongSentences(prose) {
  return prose
    .split(/[。！？!?；;\n]+/)
    .map((s) => s.replace(/^[\s>#*\-\d.、]+/, '').trim())
    .filter((s) => CJK.test(s) && visibleLength(s) > LONG_SENTENCE)
}

export function verdictOf(score) {
  if (score <= 15) return '小白能看懂'
  if (score <= 40) return '有几处要查词'
  if (score <= 70) return '读起来吃力'
  return '基本看不懂'
}

/**
 * 给一段话打「看不懂指数」。
 * @param {string} text 要检查的话（Markdown 也行）
 * @param {{ known?: string[], glossary?: Array<string[]> }} [options] known：读者已经认识、不用解释的词
 * @returns 0–100 的分数（越低越好懂）和具体是哪些词、哪些句子在拦路
 */
export function analyze(text, options = {}) {
  const known = new Set((options.known ?? []).map((w) => String(w).toLowerCase()))
  const glossary = options.glossary ?? GLOSSARY
  const { prose, codeBlocks, inlineCode, quotes } = splitProse(text)
  const { unexplained, explained, taken } = findTerms(prose, glossary, known)
  const unknown = findUnknownLatin(prose, taken, known)
  const longSentences = findLongSentences(prose)
  const codeBits = [...new Set(inlineCode)].filter((c) => !known.has(c.toLowerCase()))
  const length = visibleLength(prose)

  // 每样东西拦路的分量：不认识的词每出现一次都拦一次路，重复出现的按半个算；普通英文单词可能是品牌名，也算半个。
  const repeat = (n) => 1 + (n - 1) * 0.5
  const burden =
    unexplained.reduce((sum, t) => sum + repeat(t.count), 0) +
    unknown.reduce((sum, t) => sum + (t.kind === 'word' ? 0.5 : 1) * repeat(t.count), 0) +
    codeBits.length * 0.5 +
    codeBlocks.length +
    longSentences.length
  // 按每百字有多少处拦路来算；太短的话按 120 字算，免得一句话里一个词就判死刑。
  const score = length === 0 && burden === 0 ? 0 : Math.min(100, Math.round((burden / Math.max(length, 120)) * 2200))

  return {
    score,
    verdict: verdictOf(score),
    length,
    unexplained: unexplained.sort((a, b) => b.count - a.count),
    explained,
    unknown: unknown.sort((a, b) => b.count - a.count),
    inlineCode: codeBits,
    codeBlocks: codeBlocks.length,
    quotes: quotes.length,
    longSentences,
  }
}

const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s)

/** 把检查结果写成人能直接读的几行话。 */
export function formatReport(r) {
  const lines = [`看不懂指数：${r.score}/100（${r.verdict}）`]
  if (r.unexplained.length) {
    lines.push('', `没解释的行话（${r.unexplained.length} 个）：`)
    for (const t of r.unexplained) lines.push(`- ${t.term}${t.count > 1 ? ` ×${t.count}` : ''} → 可以说成：${t.plain}`)
  }
  if (r.unknown.length) {
    lines.push('', `没解释的英文和代号（${r.unknown.length} 个）：${r.unknown.map((t) => t.token).join('、')}`)
  }
  if (r.inlineCode.length || r.codeBlocks) {
    const parts = []
    if (r.codeBlocks) parts.push(`${r.codeBlocks} 段代码`)
    if (r.inlineCode.length) parts.push(`${r.inlineCode.length} 处代码写法（${r.inlineCode.slice(0, 5).map((c) => clip(c, 24)).join('、')}${r.inlineCode.length > 5 ? ' 等' : ''}）`)
    lines.push('', `贴给读者看的代码：${parts.join('，')}。读者不需要亲手用的，就删掉或换成一句话。`)
  }
  if (r.longSentences.length) {
    lines.push('', `太长的句子（${r.longSentences.length} 句，建议拆开）：`)
    for (const s of r.longSentences.slice(0, 5)) lines.push(`- ${clip(s, 32)}`)
  }
  if (r.quotes) lines.push('', `有 ${r.quotes} 段引用（转给别人看的话）没有计入。`)
  if (r.explained.length) lines.push('', `已经解释过的行话：${r.explained.map((t) => t.term).join('、')}（做得对）`)
  if (r.score <= 15 && !r.unexplained.length && !r.unknown.length) lines.push('', '没有发现拦路的词。')
  return lines.join('\n')
}
