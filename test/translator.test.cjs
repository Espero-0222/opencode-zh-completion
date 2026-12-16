"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { createTranslator, entriesOf, isSimplifiedChineseLocale } = require("../src/runtime/translator.cjs")

const pack = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "locales", "zh-Hans.json"), "utf8"))
const translator = createTranslator(pack)
const entries = entriesOf(pack)

const NESTED = new Set(["error", "errors", "reason", "detail", "message", "name"])

function fillSamples(template) {
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, name) => (NESTED.has(name) ? "x-error" : "a"))
}

test("translates every static language-pack entry exactly", () => {
  let checked = 0
  for (const entry of entries) {
    if (!entry.literal && entry.en.includes("{{")) continue
    const result = translator.translate(entry.en)
    if (entry.en === entry.zh) {
      assert.equal(result, null, `unchanged brand text stays untouched: ${entry.en}`)
    } else {
      assert.equal(result, entry.zh, `entry ${entry.key}`)
    }
    checked++
  }
  const templateEntries = entries.filter((entry) => entry.en.includes("{{")).length
  assert.equal(checked + templateEntries, entries.length)
  assert.ok(checked > 800)
})

test("translates every template language-pack entry with its runtime parameters", () => {
  let checked = 0
  for (const entry of entries) {
    if (entry.literal || !entry.en.includes("{{")) continue
    const runtime = fillSamples(entry.en)
    const expected = fillSamples(entry.zh)
    if (entry.en === entry.zh) {
      assert.equal(translator.translate(runtime), null, `unchanged format entry stays untouched: ${entry.key}`)
    } else {
      assert.equal(translator.translate(runtime), expected, `entry ${entry.key}`)
    }
    checked++
  }
  assert.ok(checked > 100, `expected template entries, got ${checked}`)
})

test("translates composed UI fragments and concatenated labels", () => {
  assert.equal(translator.translate("Loaded"), "已加载")
  assert.equal(translator.translate("tools"), "工具")
  assert.equal(translator.translate("All speeds · ⇧F"), "所有速度 · ⇧F")
  assert.equal(translator.translate("Searched tools react"), "已搜索工具 react")
})

test("preserves surrounding whitespace and returns null for unmatched text", () => {
  assert.equal(translator.translate("  New automation  "), "  新建自动化  ")
  assert.equal(translator.translate("\nDone\t"), "\n完成\t")
  assert.equal(translator.translate("Hello world"), null)
  assert.equal(translator.translate(""), null)
  assert.equal(translator.translate("   "), null)
  assert.equal(translator.translate(null), null)
})

test("handles multiline templates and reorders parameters by placeholder name", () => {
  assert.equal(
    translator.translate("Fix the failing automation “Nightly” (auto-1).\n\nError:\nboom"),
    "修复失败的自动化“Nightly”（auto-1）。\n\n错误：\nboom",
  )
  assert.equal(translator.translate("Every 5 hours at :30"), "每 5 小时的第 :30 分")
  assert.equal(translator.translate("Imported 3 cookies, 2 skipped."), "已导入 3 个 Cookie，跳过 2 个。")
  // English puts {{count}} before {{workspace}}; Chinese puts {{workspace}} before {{count}}.
  assert.equal(
    translator.translate("Your sign-in will be removed and 3 providers from Team will no longer be available."),
    "你的登录将被移除，来自 Team 的 3 个提供商将不再可用。",
  )
})

test("covers Plugin Manager UI strings, categories and OpenDock metadata", () => {
  assert.equal(translator.translate("Configured for all projects"), "已为所有项目配置")
  assert.equal(translator.translate("Search installed plugins"), "搜索已安装插件")
  assert.equal(translator.translate("All statuses"), "全部状态")
  assert.equal(translator.translate("Configuration order"), "配置顺序")
  assert.equal(translator.translate("Global configuration"), "全局配置")
  assert.equal(translator.translate("Restart OpenCode"), "重启 OpenCode")
  assert.equal(translator.translate("This manager"), "当前管理器")
  assert.equal(translator.translate("Desktop"), "桌面界面")
  assert.equal(translator.translate("Auth & Credentials"), "认证与凭证")
  assert.equal(translator.translate("UI & Themes"), "界面与主题")
  assert.equal(translator.translate("Agent Orchestration"), "智能体编排")
  assert.equal(translator.translate("Tools & Commands"), "工具与命令")
  assert.equal(translator.translate("Model Providers"), "模型接入")
  assert.equal(
    translator.translate("Extension Manager for OpenCode V2 Desktop and TUI. Browse server plugins and OpenDock in the terminal. Install, update and configure plugins on Desktop."),
    "OpenCode V2 桌面版和 TUI 的扩展管理器。在终端中浏览服务器插件和 OpenDock。在桌面上安装、更新和配置插件。",
  )
  assert.equal(
    translator.translate("Lightweight agent orchestration plugin for OpenCode - a slimmed-down fork of oh-my-opencode"),
    "OpenCode 的轻量级代理编排插件——oh-my-opencode 的精简版分支",
  )
  assert.equal(translator.translate("Extension Manager"), "扩展管理器")
  assert.equal(translator.translate("Zh Completion"), "中文补全")
  assert.equal(translator.translate("More actions for Extension Manager"), "扩展管理器的更多操作")
  assert.equal(translator.translate("More actions for Oh My Opencode Slim"), "Oh My Opencode 精简版的更多操作")
  assert.equal(translator.translate("More actions for Zh Completion"), "中文补全的更多操作")
})

test("translates embedded server error fragments without mangling unrelated descriptions", () => {
  assert.equal(translator.translate("OpenDock did not answer within 15 s."), "OpenDock 在 15 秒内没有响应。")
  assert.equal(
    translator.translate("显示 6小时前 保存的副本：OpenDock did not answer within 15 s."),
    "显示 6小时前 保存的副本：OpenDock 在 15 秒内没有响应。",
  )
  assert.equal(
    translator.translate("Some sources did not answer: OpenDock did not answer within 15 s."),
    "部分来源未响应：OpenDock 在 15 秒内没有响应。",
  )
  assert.equal(
    translator.translate("OpenCode 服务器无响应，运行状态未知：OpenDock did not answer within 15 s."),
    "OpenCode 服务器无响应，运行状态未知：OpenDock 在 15 秒内没有响应。",
  )
  // Previously short templates such as "{{active}} of {{count}}" and "{{event}} from {{server}}"
  // matched long third-party descriptions and produced broken mixed Chinese/English text.
  const prose = [
    "A generic description with a slimmed-down fork of some-other-project for testing",
    "Sign in to a Factory subscription from OpenCode or magpie",
    "Rotate some web search and fetch providers",
    "A third-party plugin on your own account — billing models in OpenCode and magpie",
  ]
  for (const text of prose) assert.equal(translator.translate(text), null, text)
})

test("only enables Simplified Chinese locales", () => {
  for (const lang of ["zh", "zh-Hans", "zh-CN", "zh_cn", "zh-SG"]) {
    assert.equal(isSimplifiedChineseLocale(lang), true, lang)
  }
  for (const lang of ["", null, undefined, "en", "en-US", "ja", "zh-Hant", "zh-TW", "zh-HK", "zh-MO", "zht"]) {
    assert.equal(isSimplifiedChineseLocale(lang), false, String(lang))
  }
})
