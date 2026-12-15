![Xiaobai · Plain language for DeepSeek Harness](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/cover.png)

[![npm](https://img.shields.io/npm/v/dsh-xiaobai)](https://www.npmjs.com/package/dsh-xiaobai)
[![npm downloads per month](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fregistry.npmjs.org%2F-%2Fv1%2Fsearch%3Ftext%3Dmaintainer%253Ajaviansun%2520keywords%253A%25E5%25A4%25A7%25E7%2599%25BD%25E8%25AF%259D%2520dsh-xiaobai%26size%3D1&query=%24.objects%5B0%5D.downloads.monthly&label=npm%2Fmonth&color=167699)](https://www.npmjs.com/package/dsh-xiaobai?activeTab=versions)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com/zh/p/StriveCode/dsh-xiaobai/)

# dsh-xiaobai · plain-language mode for DeepSeek Harness

**Makes your agent report in words a non-developer can follow.** A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) plugin.

[中文](README.md) · [Install](#install) · [Field test](docs/field-test/README.md)

"Xiaobai" (小白) is Chinese slang for a complete beginner. Agents report in jargon: refactored, auth, endpoint, branch. People who do not write code cannot tell whether the work is right. With this plugin the agent leads with the outcome, says what changed for you and whether you need to do anything, and explains any jargon it cannot avoid.

[**30-second demo · MP4**](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/demo.mp4) · [**Before and after**](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/01.png) · [**Jargon check**](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/02.png) · [**/xiaobai**](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/03.png)

![Two explanations of the same broken bookkeeping script, in Chinese](https://raw.githubusercontent.com/StriveCode/dsh-xiaobai/main/assets/market/01.png)

<sub>The scores use the full answers. The npm badge counts package downloads per month. It cannot tell us how many people ran the plugin.</sub>

## Measured

Six technical questions (fix a script, a site returning 502, review inherited code, an install error, a database choice, build a small tool), same model, two runs each with and without the plugin:

| | Without | With dsh-xiaobai |
|---|---|---|
| Jargon score (0–100, lower is plainer) | 79 | 17 |
| Lay-reader rating (1–5) | 1.9 | 3.2 |
| Words a lay reader got stuck on, per answer | 42 | 20 |

The lay reader is the same model playing a non-technical shop owner. The sample is small (12 answers a side), so read these as direction, not precision. Every question, both answers verbatim and all scores are in [docs/field-test](https://github.com/StriveCode/dsh-xiaobai/tree/main/docs/field-test). Where the model already answers plainly (non-technical questions), the plugin makes no difference.

The plugin's rules, skill and jargon table are written in Chinese and tuned for Chinese output. The agent still answers in the language you write in, but the jargon score only understands Chinese prose with embedded English terms.

## What you get

| | What it does | How to use it |
|---|---|---|
| **Always-on plain language** | A 14-rule system-prompt section: outcome first, impact on you, no unexplained jargon, do the work instead of handing over commands, one step at a time when you must act | Nothing to do after install |
| **`/xiaobai`** | Re-explains the previous answer, or any text you paste, in plain language | Type `/xiaobai` |
| **Jargon score** | `xiaobai_check` tool: a 0–100 score with the terms that block a lay reader and a plain wording for each | The skill calls it; no model call, no cost |

Only the words written to you change. Code, commands and file contents are untouched, and asking for technical detail still gets you technical detail.

## Install

Requires dsh `>=0.2.1-rc.2 <0.3.0`.

```bash
dsh plugin --profile web add dsh-xiaobai        # web
dsh plugin --profile desktop add dsh-xiaobai    # desktop
```

Run the command for your profile, then restart dsh. The plugin uses plain JavaScript with no dependencies or build step.

To install from GitHub, replace the package name in either command with `github:StriveCode/dsh-xiaobai`.

## Configure

Optional. Add to `~/.dsh/profiles/<profile>/cordis.patch.yml`:

```yaml
- id: xiaobai
  name: dsh-xiaobai
  config:
    audience: 开奶茶店的老板   # who reads the answers; be specific
    known: [小程序]            # terms the reader already knows
    mode: always               # always | manual (only when /xiaobai is used)
    selfCheck: false           # true: the agent scores long reports before sending
```

## The score

Rule-based, no model call. It counts unexplained jargon from a table of 100+ terms, unexplained English words and identifiers, code shown to the reader, and sentences over 60 characters, then scales by text length. 15 or below reads as plain; above 70 is unreadable to a lay person.

```bash
npx dsh-xiaobai check report.md
npx dsh-xiaobai check report.md --max 15   # exit 1 above the threshold
```

Blockquotes are skipped: they hold text meant to be forwarded to someone else. Limits: it measures how many words block the reader, not whether the explanation is correct or complete. It only understands Chinese prose; do not use it on English text. The jargon table covers software and AI terms only. Chinese has no word boundaries, so a few everyday words are deliberately left out to avoid false positives.

## Verified and not verified

Verified on dsh `0.2.2-rc.5`: installs and boots from this GitHub repository, a source checkout and a packed tarball; the section reaches the assembled system prompt; the skill and tool are visible to the model; every config field takes effect and an invalid config fails the load with a readable message. Real conversations: the six-question comparison above, `/xiaobai` by slash command and by plain request, `selfCheck`, an English question (answered in English under the same rules), and a developer asking for technical detail (still gets it). 24 automated tests pass.

Not verified: the desktop app, other dsh versions, and average effect on a large sample.

One rule exists because of a test run: while verifying its own work an agent launched an app and took a screenshot of the desktop. The section now forbids opening windows, launching apps or capturing the screen to verify.

If this helped you understand a technical answer, click **Star** on [GitHub](https://github.com/StriveCode/dsh-xiaobai) to find the plugin again.

## License

MIT
