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
    "extension-manager": 300,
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
    1343,
  )
  assert.ok(Array.isArray(pack.supplements) && pack.supplements.length === 4)
  assert.equal(Object.keys(pack.catalogue.categories).length, 13)
  assert.equal(Object.keys(pack.catalogue.descriptions).length, 3555)
  assert.equal(Object.keys(pack.catalogue.titles).length, 3)
  assert.equal(pack.fragments.length, 43)
})

test("every entry has a source and translation with matching placeholders", () => {
  const all = [
    ...Object.entries(pack.app).map(([key, value]) => ({ scope: "app", key, value })),
    ...Object.entries(pack.ui).map(([key, value]) => ({ scope: "ui", key, value })),
    ...Object.entries(pack.plugins).flatMap(([plugin, messages]) =>
      Object.entries(messages).map(([key, value]) => ({ scope: `plugin:${plugin}`, key, value })),
    ),
    ...Object.entries(pack.catalogue.categories).map(([en, zh]) => ({ scope: "catalogue:category", key: en, value: { en, zh } })),
    ...Object.entries(pack.catalogue.descriptions).map(([en, zh]) => ({ scope: "catalogue:description", key: en, value: { en, zh } })),
    ...Object.entries(pack.catalogue.titles).map(([en, zh]) => ({ scope: "catalogue:title", key: en, value: { en, zh } })),
    ...pack.fragments.map((value, index) => ({ scope: "fragment", key: value.en || String(index), value })),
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
  const { entriesOf } = require("../src/runtime/translator.cjs")
  const seen = new Map()
  for (const entry of entriesOf(pack)) {
    if (!seen.has(entry.en)) seen.set(entry.en, { zh: entry.zh, key: entry.key })
    else assert.equal(seen.get(entry.en).zh, entry.zh, `conflict for ${entry.en} (${entry.key})`)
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
