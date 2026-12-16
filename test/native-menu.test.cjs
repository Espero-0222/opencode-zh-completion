"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { createTranslator } = require("../src/runtime/translator.cjs")
const { installNativeMenuTranslation } = require("../src/runtime/native-menu.cjs")

const pack = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "locales", "zh-Hans.json"), "utf8"))
const translator = createTranslator(pack)

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function createFakeElectron(getCookie) {
  const originalBuild = function buildFromTemplate(template) {
    return { template }
  }
  const Menu = { buildFromTemplate: originalBuild }
  const electron = {
    Menu,
    session: {
      defaultSession: {
        cookies: {
          get: async ({ name }) => {
            const value = getCookie(name)
            return value === undefined ? [] : [{ name, value }]
          },
        },
      },
    },
  }
  return { electron, Menu, originalBuild }
}

test("translates Electron menu labels only while the app locale is Simplified Chinese", async () => {
  let locale = "zh"
  const { electron, Menu, originalBuild } = createFakeElectron((name) => (name === "oc_locale" ? locale : undefined))
  const cleanup = installNativeMenuTranslation(electron, translator, { refreshMs: 5 })
  await delay(20)

  const click = () => {}
  const subClick = () => {}
  const template = [
    { label: "Copy", role: "copy", click },
    { label: "My Custom Action", click },
    { label: "Save", submenu: [{ label: "Done", click: subClick }, { role: "reload" }] },
  ]

  const zhMenu = Menu.buildFromTemplate(template)
  assert.equal(zhMenu.template[0].label, "复制")
  assert.equal(zhMenu.template[0].role, "copy")
  assert.equal(zhMenu.template[0].click, click)
  assert.equal(zhMenu.template[1].label, "My Custom Action")
  assert.equal(zhMenu.template[1].click, click)
  assert.equal(zhMenu.template[2].label, "保存")
  assert.equal(zhMenu.template[2].submenu[0].label, "完成")
  assert.equal(zhMenu.template[2].submenu[0].click, subClick)
  assert.equal(zhMenu.template[2].submenu[1].role, "reload")
  assert.equal(zhMenu.template[2].submenu[1].label, undefined)
  // The caller's template array/items are not mutated.
  assert.equal(template[0].label, "Copy")
  assert.equal(template[2].submenu[0].label, "Done")

  locale = "en"
  await delay(20)
  const enMenu = Menu.buildFromTemplate(template)
  assert.equal(enMenu.template[0].label, "Copy")
  assert.equal(enMenu.template[2].label, "Save")

  locale = "zht"
  await delay(20)
  const traditionalMenu = Menu.buildFromTemplate(template)
  assert.equal(traditionalMenu.template[0].label, "Copy")
  assert.equal(traditionalMenu.template[2].submenu[0].label, "Done")

  locale = "zh"
  await delay(20)
  assert.equal(Menu.buildFromTemplate(template).template[0].label, "复制")

  cleanup()
  assert.equal(Menu.buildFromTemplate, originalBuild)
  assert.equal(Menu.buildFromTemplate(template).template[0].label, "Copy")
})

test("is a safe no-op without an Electron Menu", () => {
  const cleanup = installNativeMenuTranslation({}, translator)
  assert.equal(typeof cleanup, "function")
  cleanup()
})
