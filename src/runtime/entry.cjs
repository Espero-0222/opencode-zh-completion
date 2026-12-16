"use strict"

const pack = require("../../locales/zh-Hans.json")
const { createTranslator } = require("./translator.cjs")
const { installDomTranslation } = require("./dom.cjs")
const { installNativeMenuTranslation } = require("./native-menu.cjs")

const translator = createTranslator(pack)

const plugin = {
  setup(ctx) {
    if (typeof document === "undefined" || !document) return
    const cleanup = installDomTranslation({ document, window: typeof window !== "undefined" ? window : undefined, translator })
    const signal = ctx && ctx.signal
    if (signal && typeof signal.addEventListener === "function") signal.addEventListener("abort", cleanup, { once: true })
    return cleanup
  },

  main(ctx) {
    let electron
    try {
      electron = require("electron")
    } catch {
      return
    }
    const cleanup = installNativeMenuTranslation(electron, translator)
    const signal = ctx && ctx.signal
    if (signal && typeof signal.addEventListener === "function") signal.addEventListener("abort", cleanup, { once: true })
    return cleanup
  },
}

module.exports = plugin
