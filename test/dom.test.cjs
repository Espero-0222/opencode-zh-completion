"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { createTranslator } = require("../src/runtime/translator.cjs")
const { installDomTranslation } = require("../src/runtime/dom.cjs")
const { createDocument, append, lastObserver, FakeMutationObserver } = require("./helpers/fake-dom.cjs")

const pack = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "locales", "zh-Hans.json"), "utf8"))
const translator = createTranslator(pack)

function install(doc) {
  return installDomTranslation({
    document: doc,
    window: { MutationObserver: FakeMutationObserver },
    translator,
    MutationObserver: FakeMutationObserver,
  })
}

test("translates UI text/attributes in Simplified Chinese and leaves content untouched", () => {
  const doc = createDocument("zh-Hans")
  const body = doc.body

  const button = append(doc, body, "button", null, ["New automation"])
  const input = append(doc, body, "input", { placeholder: "Search", type: "text" })
  const submit = append(doc, body, "input", { type: "submit", value: "Done" })
  const iconButton = append(doc, body, "button", { "aria-label": "Copy", title: "Done" })
  const templateButton = append(doc, body, "button", null, ["Every 5 minutes"])

  const userMessage = append(doc, body, "div", { "data-component": "user-message" })
  const userText = append(doc, userMessage, "p", null, ["New automation"])
  const userButton = append(doc, userMessage, "button", { "aria-label": "Copy" }, ["Done"])

  const titleSlot = append(doc, body, "span", { "data-slot": "navigation-row-title" }, ["New automation"])
  const locationSlot = append(doc, body, "button", { "data-slot": "session-location-trigger", title: "Done" }, ["Done"])

  const markdown = append(doc, body, "div", { "data-component": "markdown" })
  const markdownProse = append(doc, markdown, "p", null, ["Done"])
  const markdownCode = append(doc, markdown, "pre", null, ["Done"])
  const markdownToolbar = append(doc, markdown, "div", { "data-slot": "markdown-code-toolbar" })
  const markdownCopy = append(doc, markdownToolbar, "button", { "data-slot": "markdown-copy-button", "aria-label": "Copy" })

  const pre = append(doc, body, "pre", null, ["Done"])
  const editable = append(doc, body, "div", { contenteditable: "true" }, ["Copy"])

  const popover = append(doc, body, "div", { "data-component": "session-tab-popover" })
  const popoverTitle = append(doc, popover, "span", { "data-slot": "title" }, ["Done"])
  const popoverAction = append(doc, popover, "button", null, ["Done"])

  const unknown = append(doc, body, "span", null, ["Hello world"])

  const navLine = append(doc, body, "span", { "data-slot": "navigation-row-line" })
  const navMeta = append(doc, navLine, "span", { "data-slot": "navigation-row-meta", "data-form": "name" })
  const detachedBranch = append(doc, navMeta, "span", { dir: "auto" }, ["Detached"])

  const cleanup = install(doc)

  assert.equal(button.firstChild.nodeValue, "新建自动化")
  assert.equal(input.getAttribute("placeholder"), "搜索")
  assert.equal(submit.getAttribute("value"), "完成")
  assert.equal(iconButton.getAttribute("aria-label"), "复制")
  assert.equal(iconButton.getAttribute("title"), "完成")
  assert.equal(templateButton.firstChild.nodeValue, "每 5 分钟")
  assert.equal(popoverAction.firstChild.nodeValue, "完成")
  assert.equal(markdownCopy.getAttribute("aria-label"), "复制")
  assert.equal(unknown.firstChild.nodeValue, "Hello world")
  assert.equal(detachedBranch.firstChild.nodeValue, "已分离")

  // User content, code, editable areas and user-defined titles must never change.
  assert.equal(userText.firstChild.nodeValue, "New automation")
  assert.equal(userButton.firstChild.nodeValue, "Done")
  assert.equal(userButton.getAttribute("aria-label"), "Copy")
  assert.equal(titleSlot.firstChild.nodeValue, "New automation")
  assert.equal(locationSlot.firstChild.nodeValue, "Done")
  assert.equal(locationSlot.getAttribute("title"), "Done")
  assert.equal(markdownProse.firstChild.nodeValue, "Done")
  assert.equal(markdownCode.firstChild.nodeValue, "Done")
  assert.equal(pre.firstChild.nodeValue, "Done")
  assert.equal(editable.firstChild.nodeValue, "Copy")
  assert.equal(popoverTitle.firstChild.nodeValue, "Done")

  // Own mutations are not queued back to the observer.
  assert.equal(lastObserver(doc).queue.length, 0)

  cleanup()
  assert.equal(button.firstChild.nodeValue, "New automation")
  assert.equal(input.getAttribute("placeholder"), "Search")
  assert.equal(iconButton.getAttribute("aria-label"), "Copy")
  assert.equal(markdownCopy.getAttribute("aria-label"), "Copy")
  assert.equal(doc.observers.length, 0)
})

test("handles dynamic text, attribute updates, fallback and framework overwrites", () => {
  const doc = createDocument("zh-Hans")
  const body = doc.body
  const button = append(doc, body, "button", null, ["Done"])
  const input = append(doc, body, "input", { placeholder: "Search" })
  const cleanup = install(doc)
  const observer = lastObserver(doc)

  assert.equal(button.firstChild.nodeValue, "完成")
  assert.equal(input.getAttribute("placeholder"), "搜索")

  // New node added by the app.
  const added = append(doc, body, "span", null, ["Show"])
  observer.deliver()
  assert.equal(added.firstChild.nodeValue, "显示")

  // Dynamic title change through the text node.
  const textNode = button.firstChild
  textNode.nodeValue = "Copy"
  observer.deliver()
  assert.equal(textNode.nodeValue, "复制")

  // Unmatched dynamic text falls back to the original English and clears the record.
  textNode.nodeValue = "Runtime-generated text"
  observer.deliver()
  assert.equal(textNode.nodeValue, "Runtime-generated text")

  // Parameterized dynamic text.
  textNode.nodeValue = "Every 5 minutes"
  observer.deliver()
  assert.equal(textNode.nodeValue, "每 5 分钟")

  // Attribute update from the app.
  input.setAttribute("placeholder", "Copy")
  observer.deliver()
  assert.equal(input.getAttribute("placeholder"), "复制")

  // Switching away from Chinese restores the English originals.
  doc.documentElement.setAttribute("lang", "en")
  observer.deliver()
  assert.equal(button.firstChild.nodeValue, "Every 5 minutes")
  assert.equal(added.firstChild.nodeValue, "Show")
  assert.equal(input.getAttribute("placeholder"), "Copy")

  // Mutations while non-Chinese stay untouched.
  const whileEnglish = append(doc, body, "span", null, ["Done"])
  observer.deliver()
  assert.equal(whileEnglish.firstChild.nodeValue, "Done")

  // Switching back to Simplified Chinese re-translates existing and new nodes.
  doc.documentElement.setAttribute("lang", "zh-CN")
  observer.deliver()
  assert.equal(button.firstChild.nodeValue, "每 5 分钟")
  assert.equal(added.firstChild.nodeValue, "显示")
  assert.equal(whileEnglish.firstChild.nodeValue, "完成")

  // Traditional Chinese is not Simplified Chinese: restore everything.
  doc.documentElement.setAttribute("lang", "zh-Hant")
  observer.deliver()
  assert.equal(button.firstChild.nodeValue, "Every 5 minutes")
  assert.equal(whileEnglish.firstChild.nodeValue, "Done")

  cleanup()
})

test("does nothing in non-Chinese locales and only activates when locale becomes Simplified Chinese", () => {
  const doc = createDocument("en-US")
  const button = append(doc, doc.body, "button", { "aria-label": "Copy" }, ["Done"])
  const cleanup = install(doc)
  const observer = lastObserver(doc)

  assert.equal(button.firstChild.nodeValue, "Done")
  assert.equal(button.getAttribute("aria-label"), "Copy")

  doc.documentElement.setAttribute("lang", "zh-Hant")
  observer.deliver()
  assert.equal(button.firstChild.nodeValue, "Done")

  doc.documentElement.setAttribute("lang", "zh-Hans")
  observer.deliver()
  assert.equal(button.firstChild.nodeValue, "完成")
  assert.equal(button.getAttribute("aria-label"), "复制")

  cleanup()
  assert.equal(button.firstChild.nodeValue, "Done")
  assert.equal(button.getAttribute("aria-label"), "Copy")
})

test("built GUI bundle exports a valid plugin and setup translates through the bundle", () => {
  const code = fs.readFileSync(path.join(__dirname, "..", "dist", "gui-experimental.cjs"), "utf8")
  const mod = { exports: {} }
  new Function("require", "module", "exports", code)((name) => {
    throw new Error(`unexpected bundle require: ${name}`)
  }, mod, mod.exports)
  const plugin = mod.exports.default
  assert.equal(typeof plugin.setup, "function")
  assert.equal(typeof plugin.main, "function")

  const doc = createDocument("zh-Hans")
  const button = append(doc, doc.body, "button", null, ["Every 5 minutes"])
  const previousDocument = global.document
  const previousWindow = global.window
  global.document = doc
  global.window = { MutationObserver: FakeMutationObserver }
  try {
    const cleanup = plugin.setup({})
    assert.equal(button.firstChild.nodeValue, "每 5 分钟")
    cleanup()
    assert.equal(button.firstChild.nodeValue, "Every 5 minutes")
  } finally {
    if (previousDocument === undefined) delete global.document
    else global.document = previousDocument
    if (previousWindow === undefined) delete global.window
    else global.window = previousWindow
  }
})
