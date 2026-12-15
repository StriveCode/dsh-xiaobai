![小白模式 · 让 AI 说句大白话](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/cover.png)

[![npm](https://img.shields.io/npm/v/dsh-xiaobai)](https://www.npmjs.com/package/dsh-xiaobai)
[![npm downloads per month](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fregistry.npmjs.org%2F-%2Fv1%2Fsearch%3Ftext%3Dmaintainer%253Ajaviansun%2520keywords%253A%25E5%25A4%25A7%25E7%2599%25BD%25E8%25AF%259D%2520dsh-xiaobai%26size%3D1&query=%24.objects%5B0%5D.downloads.monthly&label=npm%2Fmonth&color=167699)](https://www.npmjs.com/package/dsh-xiaobai?activeTab=versions)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com/zh/p/StriveCode/dsh-xiaobai/)

[English](README.en.md) · [安装](#安装) · [实测记录](docs/field-test/README.md) · [30 秒演示 · MP4](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/demo.mp4)

# 小白模式 · dsh-xiaobai

**让 AI 先说事情办成了没有，再说你还要做什么。** 这是一个由社区独立维护的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件。

比如，算账程序修好了，AI 说「`csv.DictReader` 不认类型」。换成小白模式，它会解释「账单表格里的钱，程序读进来时仍然是文字」，还会告诉你账单有没有改动。上一条回复没看懂，直接输入 `/xiaobai` 就能让它再讲一遍。

![算账程序报错，同题两份回答的看不懂指数为 100 和 3](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/01.png)

[看看哪些词挡住了读者](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/02.png) · [试读 /xiaobai 的重讲示例](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/03.png) · [更多回答对比](docs/demo.png)

<sub>图中节选自第 1 题的两份回答，分数按全文计算。npm/month 统计包的月下载量，实际使用人数和调用次数无法从中推算。</sub>

## 实测结果

6 个技术类问题（修程序、网站打不开、看不懂别人写的程序、安装报错、技术选型、做个小工具），同一个模型，装和不装各问 2 次：

| | 没装插件 | 装了小白模式 |
|---|---|---|
| 看不懂指数（0–100，越低越好懂） | 79 | 17 |
| 模拟读者打的好懂程度（1–5） | 1.9 | 3.2 |
| 模拟读者每个回答里卡住的词 | 42 个 | 20 个 |

"外行读者"是让同一个模型扮演一位不懂技术的店主来读回答。样本很小（每边 12 个回答），这些数字只说明方向。全部问题、两边回答的原文和打分在 [docs/field-test](https://github.com/StriveCode/dsh-xiaobai/tree/main/docs/field-test)，用浏览器打开其中的 `index.html` 可以并排看。

没有变化的地方也要说：你问的本来就不是技术问题时（比如"理发店预约用现成工具还是找人做"），模型不装插件也说得很直白，装不装没有区别。

## 装上以后有什么

| | 做什么 | 怎么用 |
|---|---|---|
| **一直说大白话** | 每次回答都先说结果、说影响，少用行话，行话当场解释；需要你动手时从零讲起，或者直接替你做完 | 装上就生效 |
| **`/xiaobai`** | 把上一条回答、或你贴的一段话，用大白话重讲一遍，并告诉你"看不懂指数：原来 100 → 现在 0" | 输入 `/xiaobai`，或直接说"说人话""没看懂" |
| **看不懂指数** | 给一段话打 0–100 分，列出哪些词在拦路，并给出每个词的大白话说法 | AI 重讲时会自己用；你也可以问"这段话小白能看懂吗" |

它只管 AI **写给你看的话**和**留给你做的事**。代码、命令本身照常写对。你明确要技术细节，或者你自己就在用行话提问时，它不拦着。

### 它具体要求 AI 做到什么

写进系统提示词的是 14 条要求，分三组，全文在 [lib/rules.js](https://github.com/StriveCode/dsh-xiaobai/blob/main/lib/rules.js)：

- **话怎么说**：先说结果；说你能感受到的变化；行话加括号解释；不贴文件路径、代码和报错原文；短句；比方最多一个。
- **需要你动手时**：能替你做的自己做完；给你做的工具要双击就能用；必须你亲手操作的，一次只讲一步；要懂技术的人才能做的，写一段可以原样转发给对方的话。
- **说多少**：不清楚你的情况时不把所有可能性铺开，只说最可能的一两种，再问一个关键问题；要你拿主意时说清每个选项的代价并给出建议；坏消息直说；通俗不等于漏掉事实。

其中一条是特意加的：AI 验证结果时，不许在你的电脑上弹窗口、开程序或者截屏。实测中出现过一次，所以写成了明确的禁令。

## 安装

需要 dsh `0.2.1-rc.2` 及以上、`0.3.0` 以下。

**用命令行安装**

```bash
dsh plugin --profile web add dsh-xiaobai        # 网页版
dsh plugin --profile desktop add dsh-xiaobai    # 桌面版
```

根据你使用的版本选一条命令，装完重启 dsh。插件使用纯 JavaScript，没有外部依赖，无需编译。

要从 GitHub 安装源码，可以把上面命令中的包名换成 `github:StriveCode/dsh-xiaobai`。

**在插件页面安装**

1. 侧栏打开「插件」，点「添加插件」。
2. 填 `dsh-xiaobai`，点安装。
3. 装完点「立即启用」。

卸载：`dsh plugin --profile web remove dsh-xiaobai`。

## 设置

不设置也能用。想调的话，在你的配置目录（`~/.dsh/profiles/web/cordis.patch.yml`）里加这一段：

```yaml
- id: xiaobai
  name: dsh-xiaobai
  config:
    audience: 开奶茶店的老板     # 读回答的人是谁，写得越具体越对路
    known: [小程序, 服务器]      # 这些词已经认识，不用解释
    mode: always                 # always：一直开；manual：只有输入 /xiaobai 时才用
    selfCheck: false             # true：较长的汇报发出前，AI 先用看不懂指数自查一遍（每次多一两步）
```

写错了设置项，dsh 启动时会直接告诉你错在哪一项。

## 看不懂指数是怎么算的

它不调用任何模型，不花钱，纯靠规则数四样东西：

1. **没解释的行话**：自带一张 100 多个词的行话表（接口、部署、数据库、分支、token……），每个词配一句大白话说法。词后面跟了括号解释、或者"也就是……"，就算解释过。
2. **没解释的英文和代号**：正文里的英文单词、缩写、文件名。Excel、PDF、WiFi 这类人人认识的不算。
3. **贴给读者看的代码**：代码块和代码写法。
4. **太长的句子**：一口气超过 60 个字的。

按"每一百字里有多少处拦路"折成分数：15 以下算小白能看懂，70 以上算基本看不懂。引用块（每行以 `>` 开头）不计入，因为那是转给别人看的话。

不装 dsh 也能单独用：

```bash
npx dsh-xiaobai check 汇报.md
pbpaste | npx dsh-xiaobai check -             # 检查剪贴板里的内容（macOS）
npx dsh-xiaobai check 汇报.md --max 15        # 超过 15 分就算失败，可以放进自动检查
```

```
看不懂指数：100/100（基本看不懂）

没解释的行话（7 个）：
- 鉴权 ×2 → 可以说成：确认你是谁、有没有资格做这件事
- 重构 → 可以说成：不改变功能，只把代码整理得更清楚
- token → 可以说成：一张临时通行证；在 AI 里也指计算文字多少的单位
...
```

### 它量不出什么

- 它数的是"拦路的词有多少"，量不出"讲得对不对、有没有漏掉重要的事"。分数低不代表讲得好，只代表没有明显的行话。
- 只认中文正文（可以夹英文词）。全英文的回答它会打出很高的分，不要用它量英文。
- 中文没有空格分词，个别词会误判。"依赖""框架""合并"这类日常也说的词，行话表只认英文写法或更长的说法（依赖包、开发框架），所以会漏掉一些。
- 行话表目前偏软件开发和 AI。其他行业（法律、医疗、金融）的行话它不认识。
- 英文品牌名会被当成"没解释的英文"，按半个词算。可以用 `known` 把它加进已认识的词。
- 你提问时自己用的词（比如你问"MySQL 还是 MongoDB"），回答里再出现也会被算进去。

## 已知的不足

- **管不住所有回答。** 实测里"安装报错"那题，装了插件指数仍有 45–50：要修好就得在黑窗口里敲几行命令，插件能做到的只是让 AI 一步一步讲。
- **模型有时会把事情讲错。** 实测里见过它把"最慢的 1%"说成"10 个里最慢的那个"。插件要求不丢事实、不编造，但保证不了模型不出错。
- **可能更慢。** 插件要求 AI 自己核对结果再汇报，有的回答会多花时间。实测中两边都出现过一道题跑几分钟的情况，样本太少，没法给出准确的差距。
- **对已经很直白的回答没有用。** 见上面"实测结果"。

## 和同类插件的区别

[dsh-speak-plain](https://github.com/Exception-H/dsh-speak-plain) 的做法是回答写完以后，再调用一次模型把它润色一遍，原回答折叠起来。好处是原文还在，坏处是每次回答多花一次模型的钱，也多等一会儿。

小白模式的做法是让 AI 第一遍就按大白话写，不多调用模型；它还管"留给你做的事"，不只是措辞；另外给一个不花钱的分数，让"好不好懂"能看得见。两者不冲突，可以都装。

## 验证过什么

- 在 dsh `0.2.2-rc.5` 上，从 GitHub 仓库、源码目录和打好的安装包三种方式都能装上、启动；说话要求确实进了系统提示词；`/xiaobai` 和 `xiaobai_check` 对模型可见；四个设置项都生效，写错时启动报错。
- 真实对话实测：上面的 6 题对比；`/xiaobai` 重讲（斜杠命令和直接说"说人话"两种触发都试过）；`selfCheck` 自查；用英文提问（会用英文、按同样的要求回答）；开发者明确要技术细节（会照常给代码和细节）。
- 24 个自动测试。
- 没验证过：桌面版；插件页面里的「添加插件」入口（命令行安装验证过）；dsh `0.2.2-rc.5` 以外的版本；大样本下的平均效果。

## 参与

如果这次解释帮你读懂了 AI 的回复，欢迎在 [GitHub 仓库](https://github.com/StriveCode/dsh-xiaobai) 右上角点 **Star**，下次就能从收藏里找到它。

最有用的贡献是往行话表（[lib/glossary.js](https://github.com/StriveCode/dsh-xiaobai/blob/main/lib/glossary.js)）里加词：一个行话，加一句不含行话的大白话说法。测试会检查你写的说法里有没有夹带别的行话。

想改说话要求（[lib/rules.js](https://github.com/StriveCode/dsh-xiaobai/blob/main/lib/rules.js)），请先像 [docs/field-test](https://github.com/StriveCode/dsh-xiaobai/tree/main/docs/field-test) 那样跑一遍对比，拿结果说话。

```bash
npm test
```

## 许可

MIT
