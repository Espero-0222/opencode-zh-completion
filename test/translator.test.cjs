"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { createTranslator, entriesOf, isSimplifiedChineseLocale } = require("../src/runtime/translator.cjs")

const pack = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "locales", "zh-Hans.json"), "utf8"))
const translator = createTranslator(pack)
const entries = entriesOf(pack)

function fillSamples(template) {
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, name) => `[${name}]`)
}

test("translates every static language-pack entry exactly", () => {
  let checked = 0
  for (const entry of entries) {
    if (entry.en.includes("{{")) continue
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
    if (!entry.en.includes("{{")) continue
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

test("only enables Simplified Chinese locales", () => {
  for (const lang of ["zh", "zh-Hans", "zh-CN", "zh_cn", "zh-SG"]) {
    assert.equal(isSimplifiedChineseLocale(lang), true, lang)
  }
  for (const lang of ["", null, undefined, "en", "en-US", "ja", "zh-Hant", "zh-TW", "zh-HK", "zh-MO", "zht"]) {
    assert.equal(isSimplifiedChineseLocale(lang), false, String(lang))
  }
})
