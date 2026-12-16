"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

const root = path.join(__dirname, "..")
const pack = JSON.parse(fs.readFileSync(path.join(root, "locales", "zh-Hans.json"), "utf8"))

function placeholders(text) {
  return [...String(text).matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(",")
}

test("language pack covers the full inventory with the expected counts", () => {
  assert.equal(pack.locale, "zh-Hans")
  assert.equal(pack.sourceLocale, "en")
  assert.equal(Object.keys(pack.app).length, 504)
  assert.equal(Object.keys(pack.ui).length, 48)

  const pluginCounts = Object.fromEntries(Object.entries(pack.plugins).map(([name, messages]) => [name, Object.keys(messages).length]))
  assert.deepEqual(pluginCounts, {
    browser: 399,
    pairing: 30,
    "microsoft-office": 20,
    goal: 10,
    btw: 9,
    file: 7,
    updater: 7,
    review: 5,
    terminal: 2,
    "mcp-app": 1,
    sources: 1,
  })

  const appKeys = Object.keys(pack.app)
  assert.equal(new Set(appKeys).size, appKeys.length)
  const uiKeys = Object.keys(pack.ui)
  assert.equal(new Set(uiKeys).size, uiKeys.length)
  for (const messages of Object.values(pack.plugins)) {
    const keys = Object.keys(messages)
    assert.equal(new Set(keys).size, keys.length)
  }
  assert.equal(
    appKeys.length + uiKeys.length + Object.values(pluginCounts).reduce((sum, count) => sum + count, 0),
    1043,
  )
  assert.ok(Array.isArray(pack.supplements) && pack.supplements.length === 4)
})

test("every entry has a source and translation with matching placeholders", () => {
  const all = [
    ...Object.entries(pack.app).map(([key, value]) => ({ scope: "app", key, value })),
    ...Object.entries(pack.ui).map(([key, value]) => ({ scope: "ui", key, value })),
    ...Object.entries(pack.plugins).flatMap(([plugin, messages]) =>
      Object.entries(messages).map(([key, value]) => ({ scope: `plugin:${plugin}`, key, value })),
    ),
    ...(pack.supplements || []).map((value, index) => ({ scope: "supplement", key: value.reason || String(index), value })),
  ]
  for (const { scope, key, value } of all) {
    assert.equal(typeof value.en, "string", `${scope}:${key} en`)
    assert.equal(typeof value.zh, "string", `${scope}:${key} zh`)
    assert.ok(value.en.trim().length > 0, `${scope}:${key} en empty`)
    assert.ok(value.zh.trim().length > 0, `${scope}:${key} zh empty`)
    assert.equal(placeholders(value.en), placeholders(value.zh), `${scope}:${key} placeholders`)
    assert.ok(!value.zh.includes("\uFFFD"), `${scope}:${key} replacement char`)
  }
})

test("language pack has no conflicting translations for the same English source", () => {
  const seen = new Map()
  for (const messages of [pack.app, pack.ui, ...Object.values(pack.plugins)]) {
    for (const [key, value] of Object.entries(messages)) {
      if (!seen.has(value.en)) seen.set(value.en, { zh: value.zh, key })
      else assert.equal(seen.get(value.en).zh, value.zh, `conflict for ${value.en} (${key})`)
    }
  }
})

test("package configuration points at the built GUI bundle and valid example config", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"))
  assert.equal(pkg.exports["."], "./src/server.ts")
  assert.equal(pkg.exports["./gui-experimental"], "./dist/gui-experimental.cjs")
  assert.ok(fs.existsSync(path.join(root, pkg.exports["./gui-experimental"])))
  assert.ok(fs.existsSync(path.join(root, pkg.exports["."])))

  const example = JSON.parse(fs.readFileSync(path.join(root, "config", "opencode.plugins.example.json"), "utf8"))
  assert.ok(Array.isArray(example.plugins))
  assert.ok(example.plugins.length > 0)
})
