#!/usr/bin/env node
// 命令行版的「看不懂指数」：不用装 DSH 也能给任何一段话打分。
//   xiaobai check 文件.md        检查一个文件
//   cat 文件.md | xiaobai check  检查管道传进来的内容
import { readFileSync } from 'node:fs'
import { analyze, formatReport } from '../lib/check.js'

const USAGE = `用法：
  xiaobai check <文件>            给一个文件里的话打「看不懂指数」
  xiaobai check -                 从管道读内容（例如 pbpaste | xiaobai check -）

选项：
  --known 词1,词2   读者已经认识、不用解释的词
  --json            输出完整的检查结果（给程序用）
  --max 分数        指数高于这个分数时以失败状态退出（可用在自动检查里）`

function fail(message) {
  console.error(message)
  process.exit(2)
}

const args = process.argv.slice(2)
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log(USAGE)
  process.exit(args.length ? 0 : 2)
}
if (args[0] !== 'check') fail(`不认识的命令：${args[0]}\n\n${USAGE}`)

let file
let json = false
let max
let known = []
for (let i = 1; i < args.length; i++) {
  const a = args[i]
  if (a === '--json') json = true
  else if (a === '--known') known = (args[++i] ?? '').split(/[,，]/).map((w) => w.trim()).filter(Boolean)
  else if (a === '--max') {
    max = Number(args[++i])
    if (!Number.isFinite(max)) fail('--max 后面要跟一个数字，例如 --max 15')
  } else if (a.startsWith('--')) fail(`不认识的选项：${a}\n\n${USAGE}`)
  else if (file === undefined) file = a
  else fail(`一次只能检查一个文件，多出来的是：${a}`)
}

let text
try {
  text = readFileSync(file === undefined || file === '-' ? 0 : file, 'utf8')
} catch (error) {
  fail(file === undefined || file === '-' ? '没有读到内容：请给一个文件名，或用管道把内容传进来。' : `读不了文件 ${file}：${error.message}`)
}
if (!text.trim()) fail('内容是空的，没有东西可以检查。')

const result = analyze(text, { known })
console.log(json ? JSON.stringify(result, null, 2) : formatReport(result))
if (max !== undefined && result.score > max) process.exit(1)
