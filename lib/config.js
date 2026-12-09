// 插件的设置项和校验。
// DSH 要求 Config 实现 Standard Schema 接口（一个带 `~standard.validate` 的对象）。
// 这里手写一个，插件就不需要任何依赖，从 GitHub 直接安装也不用编译。
import { DEFAULT_AUDIENCE } from './rules.js'

export const DEFAULTS = Object.freeze({
  // always：每次回答都说大白话；manual：平时不管，只有输入 /xiaobai 时才重讲
  mode: 'always',
  // 读回答的人是谁。写得越具体，AI 说得越对路，例如"开奶茶店的老板""我 60 岁的妈妈"
  audience: DEFAULT_AUDIENCE,
  // 读者已经认识、不用解释的词
  known: [],
  // 让 AI 在发出较长的汇报之前先自查一遍（每次多一次工具调用，默认关）
  selfCheck: false,
})

export function validate(input) {
  const issues = []
  const raw = input ?? {}
  if (typeof raw !== 'object' || Array.isArray(raw)) return { issues: [{ message: 'dsh-xiaobai 的设置应该是一组"名称: 值"' }] }
  for (const key of Object.keys(raw)) {
    if (!(key in DEFAULTS)) issues.push({ message: `dsh-xiaobai 不认识设置项 ${key}，可用的有：${Object.keys(DEFAULTS).join('、')}`, path: [key] })
  }
  const value = { ...DEFAULTS, ...raw }
  if (value.mode !== 'always' && value.mode !== 'manual') issues.push({ message: 'mode 只能是 always（一直开）或 manual（输入 /xiaobai 才用）', path: ['mode'] })
  if (typeof value.audience !== 'string' || !value.audience.trim()) issues.push({ message: 'audience 要写一句话，说明读回答的人是谁', path: ['audience'] })
  else if (value.audience.length > 200) issues.push({ message: 'audience 太长了，请控制在 200 字以内', path: ['audience'] })
  if (!Array.isArray(value.known) || value.known.some((w) => typeof w !== 'string')) issues.push({ message: 'known 要写成一个词的列表，例如 [API, 服务器]', path: ['known'] })
  if (typeof value.selfCheck !== 'boolean') issues.push({ message: 'selfCheck 只能是 true 或 false', path: ['selfCheck'] })
  if (issues.length) return { issues }
  return { value: { mode: value.mode, audience: value.audience.trim(), known: value.known.map((w) => w.trim()).filter(Boolean), selfCheck: value.selfCheck } }
}

export const Config = {
  '~standard': { version: 1, vendor: 'dsh-xiaobai', validate },
}
