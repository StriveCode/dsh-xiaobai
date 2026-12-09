import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { analyze, formatReport, splitProse, verdictOf } from '../lib/check.js'
import { Config, DEFAULTS, validate } from '../lib/config.js'
import { GLOSSARY } from '../lib/glossary.js'
import { apply, createCheckTool, createSkillProvider, SECTION_NAME, SECTION_ORDER } from '../lib/index.js'
import { buildRules } from '../lib/rules.js'

const JARGON = '已完成登录模块重构，将 session 鉴权迁移为 JWT，并修复了 token 过期后 refresh 接口返回 401 的 bug。单元测试全部通过，已提交到 feature/auth 分支，待合并后部署。'
const PLAIN = `登录功能已经改好，但还没有正式上线。

改了什么：以前登录一段时间后，会被莫名其妙踢出去、要重新输密码，这个毛病修好了。另外，网站记住“你已经登录”的办法换了一种，登录这部分的程序也整理了一遍。

你需要做什么：现在什么都不用做。这次改动还放在一份单独的草稿里，没有并进正式版本；并进去之后还要再发布一次，才会真正生效。

自动检查全部通过。原话里没有提有没有在真实的网站上试过，也没有说什么时候发布。`

const terms = (r) => r.unexplained.map((t) => t.term)

test('满是行话的汇报得高分，大白话版本得低分', () => {
  const before = analyze(JARGON)
  const after = analyze(PLAIN)
  assert.ok(before.score > 70, `行话版应该高于 70，实际 ${before.score}`)
  assert.ok(after.score <= 15, `大白话版应该不高于 15，实际 ${after.score}`)
  assert.deepEqual(terms(after), [])
  for (const t of ['重构', '鉴权', 'token', '接口', '单元测试', '分支', '部署']) assert.ok(terms(before).includes(t), `应该指出 ${t}`)
  assert.deepEqual(before.unknown.map((t) => t.token).sort(), ['JWT', 'refresh', 'session'])
})

test('括号解释、"也就是"解释、先说大白话再括号注行话，都算解释过', () => {
  assert.deepEqual(terms(analyze('我检查了数据库（程序专门存数据的大表格）。')), [])
  assert.deepEqual(terms(analyze('东西搬到了新的服务器上，也就是一台一直开着的电脑。')), [])
  assert.deepEqual(terms(analyze('我检查了程序专门存数据的大表格（数据库）。')), [])
  assert.deepEqual(terms(analyze('缓存是一种把用过的东西先存一份的办法。')), [])
  assert.deepEqual(terms(analyze('我检查了数据库。')), ['数据库'])
  // 括号里只有英文缩写不算解释
  assert.deepEqual(terms(analyze('我检查了数据库（DB）。')), ['数据库'])
})

test('同一个词解释过一次，后面再用不再扣分', () => {
  const r = analyze('我改了接口（两个程序之间约好的对话方式）。接口现在更快，接口也更稳。')
  assert.deepEqual(terms(r), [])
  assert.equal(r.explained[0].count, 3)
})

test('日常说法不被误认成行话', () => {
  assert.deepEqual(terms(analyze('你点头之后我再合进去并发布。')), [])
  assert.deepEqual(terms(analyze('这家银行的分支机构很多，我们依赖老客户，整体框架已经定了，东西打包好了。')), [])
  assert.deepEqual(analyze('用 Excel 打开这个 PDF，再发到 QQ 上，AI 会帮你。').unknown, [])
})

test('长的说法优先：上下文窗口不会再被上下文数一遍', () => {
  const r = analyze('这次对话超出了上下文窗口。')
  assert.deepEqual(terms(r), ['上下文窗口'])
})

test('英文行话不分大小写、按整词匹配', () => {
  assert.deepEqual(terms(analyze('我调用了 api。')), ['api'])
  assert.deepEqual(terms(analyze('我看了 capital 这个词。')), []) // capital 里的 api 不算
  assert.equal(analyze('我看了 capital 这个词。').unknown[0].token, 'capital')
})

test('代码块和行内代码不算正文，但会单独记下来', () => {
  const md = '运行下面的命令：\n```sh\nnpm install\n```\n然后打开 `src/app.ts`。'
  const r = analyze(md)
  assert.equal(r.codeBlocks, 1)
  assert.deepEqual(r.inlineCode, ['src/app.ts'])
  assert.deepEqual(terms(r), []) // 代码块里的 npm 不算正文里的行话
  assert.ok(r.score > 0)
  assert.equal(splitProse('看这里 https://example.com/api/v1 和 [说明](https://x.dev/sdk)').prose.includes('api'), false)
})

test('没闭合的代码块也不会把后面的代码当成正文', () => {
  const r = analyze('先看代码：\n```js\nconst api = fetch(url)\n')
  assert.equal(r.codeBlocks, 1)
  assert.deepEqual(terms(r), [])
})

test('引用块是转给别人看的话，不计入', () => {
  const md = '网站那边出了问题，你什么都不用做。下面这段是写给对方看的，原样转发就行。\n\n> 网站 502，麻烦看一下网关错误日志里 upstream 的报错，\n> 以及后端进程和端口是否正常。\n\n有消息我再告诉你。'
  const r = analyze(md)
  assert.equal(r.quotes, 1)
  assert.deepEqual(terms(r), [])
  assert.deepEqual(r.unknown, [])
  assert.ok(r.score <= 15)
  assert.match(formatReport(r), /1 段引用/)
  // 没放进引用块的同一段话照常计入
  assert.ok(analyze(md.replace(/^> /gm, '')).score > 40)
})

test('太长的句子会被指出来', () => {
  const long = '我把' + '这个功能里各种各样的小问题一个一个地找出来然后改掉'.repeat(4) + '了。短句。'
  const r = analyze(long)
  assert.equal(r.longSentences.length, 1)
})

test('known 里的词不再要求解释，别名也算', () => {
  assert.deepEqual(terms(analyze('我调用了 API，查了数据库。', { known: ['api', '数据库'] })), [])
  assert.deepEqual(terms(analyze('我开了一个 branch。', { known: ['分支'] })), [])
  assert.deepEqual(analyze('我用了 Figma。', { known: ['Figma'] }).unknown, [])
})

test('空内容和很短的话不会出怪分数', () => {
  assert.equal(analyze('').score, 0)
  assert.equal(analyze(undefined).score, 0)
  assert.equal(analyze('好的。').score, 0)
  const one = analyze('我改了接口。')
  assert.ok(one.score > 0 && one.score <= 40, `一句话里一个词不该判死刑，实际 ${one.score}`)
  assert.equal(analyze(JARGON.repeat(20)).score, 100)
})

test('分数档位', () => {
  assert.equal(verdictOf(0), '小白能看懂')
  assert.equal(verdictOf(15), '小白能看懂')
  assert.equal(verdictOf(16), '有几处要查词')
  assert.equal(verdictOf(41), '读起来吃力')
  assert.equal(verdictOf(71), '基本看不懂')
})

test('报告给出每个行话的大白话说法', () => {
  const report = formatReport(analyze(JARGON))
  assert.match(report, /^看不懂指数：100\/100（基本看不懂）/)
  assert.match(report, /重构 → 可以说成：不改变功能，只把代码整理得更清楚/)
  assert.match(report, /没解释的英文和代号（3 个）/)
  assert.match(formatReport(analyze(PLAIN)), /没有发现拦路的词/)
})

test('行话表本身没有写错：不重名、有说法、没有单字词', () => {
  const seen = new Set()
  for (const [term, plain, ...aliases] of GLOSSARY) {
    assert.ok(plain && plain.length >= 2, `${term} 缺大白话说法`)
    for (const n of [term, ...aliases]) {
      assert.ok(n.length >= 2, `${n} 太短，容易误伤`)
      assert.ok(!seen.has(n.toLowerCase()), `${n} 重复了`)
      seen.add(n.toLowerCase())
    }
    // 大白话说法自己不能再用没解释的行话
    assert.deepEqual(terms(analyze(plain, { known: [term, ...aliases] })), [], `「${term}」的说法里还有行话：${plain}`)
  }
  assert.ok(GLOSSARY.length >= 100)
})

test('设置：默认值、校验、出错时说人话', () => {
  assert.deepEqual(validate(undefined).value, { ...DEFAULTS })
  assert.deepEqual(validate({ audience: ' 开奶茶店的老板 ', known: ['API', ' '] }).value, { mode: 'always', audience: '开奶茶店的老板', known: ['API'], selfCheck: false })
  assert.match(validate({ mode: 'sometimes' }).issues[0].message, /mode 只能是/)
  assert.match(validate({ audiance: 'x' }).issues[0].message, /不认识设置项 audiance/)
  assert.match(validate({ known: 'API' }).issues[0].message, /known 要写成/)
  assert.match(validate({ audience: '' }).issues[0].message, /audience/)
  assert.match(validate([]).issues[0].message, /设置/)
  assert.equal(Config['~standard'].version, 1)
})

test('提示词里带上读者和已认识的词；自查默认不开', () => {
  const base = buildRules(validate({}).value)
  assert.match(base, /^## 小白模式/)
  assert.match(base, /不写代码、也不认识技术行话的普通人/)
  assert.doesNotMatch(base, /xiaobai_check/)
  const custom = buildRules(validate({ audience: '我 60 岁的妈妈', known: ['微信'], selfCheck: true }).value)
  assert.match(custom, /我 60 岁的妈妈/)
  assert.match(custom, /不用解释：微信/)
  assert.match(custom, /xiaobai_check/)
})

test('提示词守住实测里踩过的坑', () => {
  const rules = buildRules(validate({}).value)
  // 三组要求都在，共 14 条
  for (const h of ['### 话怎么说', '### 需要读者动手时', '### 说多少']) assert.ok(rules.includes(h), `缺少 ${h}`)
  assert.equal(rules.match(/^\d+\. /gm).length, 14)
  // 实测中出现过 AI 为了验证去截用户的屏幕，这条禁令不能丢
  assert.match(rules, /不要为了验证在读者的电脑上弹窗口、打开程序或者截屏/)
  // 转给技术人员的话要放进引用块，看不懂指数才不会把它算到读者头上
  assert.match(rules, /每行以 > 开头/)
  // 给会技术的读者留的出口
  assert.match(rules, /明确要技术细节/)
})

// 用一个假的 ctx 记下插件向 DSH 注册了什么
function fakeCtx() {
  const calls = { sections: [], providers: [], tools: [], effects: [] }
  const ctx = {
    effect(fn, label) { calls.effects.push(label); return fn() },
    systemPrompt: { section(s) { calls.sections.push(s); return () => {} } },
    skills: { registerProvider(create) { calls.providers.push(create({ signal: new AbortController().signal, invalidate() {} })); return () => {} } },
    tools: { register(t) { calls.tools.push(t); return () => {} } },
  }
  return { ctx, calls }
}

test('apply：always 模式注册提示词段落、skill 和工具', async () => {
  const { ctx, calls } = fakeCtx()
  apply(ctx, { audience: '开奶茶店的老板' })
  assert.equal(calls.sections.length, 1)
  assert.equal(calls.sections[0].name, SECTION_NAME)
  assert.equal(calls.sections[0].order, SECTION_ORDER)
  assert.equal(calls.sections[0].interpolate, false)
  assert.match(calls.sections[0].text, /开奶茶店的老板/)
  assert.ok(calls.sections[0].retirement.trim())
  assert.equal(calls.tools[0].name, 'xiaobai_check')

  const [provider] = calls.providers
  const [candidate] = await provider.list({})
  assert.equal(candidate.name, 'xiaobai')
  assert.match(candidate.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.deepEqual(candidate.invocation, { modelInvocable: true, userInvocable: true })
  const skill = await provider.get(candidate, {})
  assert.match(skill.content, /重讲一遍/)
  assert.match(skill.content, /开奶茶店的老板/)
  assert.equal(skill.rank, undefined)
  assert.equal(await provider.get({ ...candidate, locator: '/别处' }, {}), undefined)
})

test('apply：manual 模式不动提示词，只留 skill 和工具', () => {
  const { ctx, calls } = fakeCtx()
  apply(ctx, { mode: 'manual' })
  assert.equal(calls.sections.length, 0)
  assert.equal(calls.providers.length, 1)
  assert.equal(calls.tools.length, 1)
})

test('apply：设置写错时直接报错，不带病启动', () => {
  assert.throws(() => apply(fakeCtx().ctx, { mode: 'x' }), /mode 只能是/)
})

test('skill 文件里的例子和工具的分数对得上', async () => {
  const md = readFileSync(new URL('../skills/xiaobai/SKILL.md', import.meta.url), 'utf8')
  const quotes = [...md.matchAll(/((?:^>.*\n?)+)/gm)].map((m) => m[1].replace(/^> ?/gm, '').trim())
  assert.equal(quotes.length, 2)
  assert.ok(analyze(quotes[0]).score > 70)
  assert.ok(analyze(quotes[1]).score <= 15)
})

test('工具：返回分数和报告，空内容报错', async () => {
  const tool = createCheckTool(validate({ known: ['token'] }).value)
  const out = await tool.execute({ text: JARGON })
  assert.equal(out.verdict, '基本看不懂')
  assert.doesNotMatch(out.report, /token →/)
  assert.deepEqual(tool.output.render({}, out), [{ type: 'text', text: out.report }])
  await assert.rejects(() => tool.execute({ text: '  ' }), /text 不能为空/)
  await assert.rejects(() => tool.execute({}), /text 不能为空/)
})

const BIN = fileURLToPath(new URL('../bin/xiaobai.js', import.meta.url))

test('命令行：检查文件、读管道、--json、--max、出错提示', () => {
  const piped = execFileSync(process.execPath, [BIN, 'check', '-'], { input: PLAIN, encoding: 'utf8' })
  assert.match(piped, /看不懂指数：0\/100/)
  const json = JSON.parse(execFileSync(process.execPath, [BIN, 'check', '-', '--json'], { input: JARGON, encoding: 'utf8' }))
  assert.equal(json.score, 100)
  const gate = spawnSync(process.execPath, [BIN, 'check', '-', '--max', '15'], { input: JARGON, encoding: 'utf8' })
  assert.equal(gate.status, 1)
  const missing = spawnSync(process.execPath, [BIN, 'check', '/没有这个文件.md'], { encoding: 'utf8' })
  assert.equal(missing.status, 2)
  assert.match(missing.stderr, /读不了文件/)
  const empty = spawnSync(process.execPath, [BIN, 'check', '-'], { input: '  \n', encoding: 'utf8' })
  assert.equal(empty.status, 2)
  assert.match(empty.stderr, /内容是空的/)
  const bad = spawnSync(process.execPath, [BIN, 'frobnicate'], { encoding: 'utf8' })
  assert.equal(bad.status, 2)
  assert.match(bad.stderr, /不认识的命令/)
})
