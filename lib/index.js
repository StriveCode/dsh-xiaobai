// 小白模式 · DeepSeek Harness 插件
// 装上以后做三件事：
// 1. 往系统提示词里加一段"说大白话"的要求（mode: always 时），AI 每次回答都照着说
// 2. 注册 /xiaobai 这个 skill：把上一条回答（或你贴的一段话）用大白话重讲一遍
// 3. 注册 xiaobai_check 工具：不调用模型，数一数一段话里有多少普通人看不懂的东西
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { analyze, formatReport } from './check.js'
import { Config } from './config.js'
import { buildRules, RETIREMENT } from './rules.js'

export { Config }
export const name = 'xiaobai'
export const inject = ['systemPrompt', 'skills', 'tools']

export const SECTION_NAME = 'xiaobai:plain-language'
// 排在 DSH 自带的说明之后（WEB_SURFACE 是 10100）、部署方自己的结尾语（10200）之前
export const SECTION_ORDER = 10150

const SKILL_FILE = fileURLToPath(new URL('../skills/xiaobai/SKILL.md', import.meta.url))
const SKILL_DIR = fileURLToPath(new URL('../skills/xiaobai/', import.meta.url))
const PROVIDER = 'dsh-xiaobai'

function readSkill() {
  const text = readFileSync(SKILL_FILE, 'utf8')
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/)
  const field = (k) => (m[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim()
  return { name: field('name'), description: field('description'), content: text.slice(m[0].length) }
}

export function createSkillProvider(cfg) {
  const summary = () => {
    const s = readSkill()
    return {
      name: s.name,
      description: s.description,
      path: SKILL_FILE,
      invocation: { modelInvocable: true, userInvocable: true },
      source: 'bundled',
      provider: PROVIDER,
      resourceBase: { kind: 'directory', path: SKILL_DIR },
    }
  }
  return {
    name: PROVIDER,
    // rank 600 是"随包提供"的档位：用户自己装了同名 skill 时，用户那份优先
    list: async () => [{ ...summary(), rank: 600, locator: SKILL_FILE }],
    async get(candidate) {
      if (candidate.locator !== SKILL_FILE) return undefined
      const reader = `\n\n## 这次的读者\n\n${cfg.audience}。${cfg.known.length ? `这些词读者已经认识，不用解释：${cfg.known.join('、')}。` : ''}\n`
      return { ...summary(), content: readSkill().content + reader }
    },
  }
}

const CHECK_PARAMS = {
  type: 'object',
  additionalProperties: false,
  required: ['text'],
  properties: {
    text: { type: 'string', description: '要检查的那段话，原样传入（可以是 Markdown）' },
  },
}

export function createCheckTool(cfg) {
  return {
    name: 'xiaobai_check',
    description: '数一数一段话里有多少普通人看不懂的东西，给出 0–100 的"看不懂指数"（越低越好懂），并列出没解释的行话、英文代号、太长的句子和每个行话的大白话说法。只做规则统计，不调用模型，不改动原文。用户问"这段话小白能看懂吗"、或 xiaobai skill 要求自查时使用。',
    parameters: CHECK_PARAMS,
    timeoutMs: 10_000,
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['score', 'verdict', 'report'],
        properties: { score: { type: 'integer' }, verdict: { type: 'string' }, report: { type: 'string' } },
      },
      render: (_args, v) => [{ type: 'text', text: v.report }],
    },
    async execute(args) {
      if (typeof args?.text !== 'string' || !args.text.trim()) throw new Error('text 不能为空：把要检查的那段话传进来')
      const r = analyze(args.text, { known: cfg.known })
      return { score: r.score, verdict: r.verdict, report: formatReport(r) }
    },
  }
}

export function apply(ctx, config) {
  // 没有经过 Config 校验（例如被别的插件直接调用）时，也补齐默认值
  const checked = Config['~standard'].validate(config)
  if (checked.issues) throw new Error(checked.issues.map((i) => i.message).join('；'))
  const cfg = checked.value

  if (cfg.mode === 'always') {
    ctx.effect(
      () => ctx.systemPrompt.section({ name: SECTION_NAME, order: SECTION_ORDER, text: buildRules(cfg), interpolate: false, retirement: RETIREMENT }),
      'xiaobai.section()',
    )
  }
  ctx.skills.registerProvider(() => createSkillProvider(cfg))
  ctx.tools.register(createCheckTool(cfg))
}
