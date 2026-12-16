"use strict"

const { isSimplifiedChineseLocale } = require("./translator.cjs")

/**
 * Main-process localization for Electron menus.
 *
 * Most of the desktop UI is DOM rendered and goes through dom.cjs. Electron Menus built in the main
 * process (the built-in browser's page context menu, native macOS menus and context menus) are not
 * in the DOM, so their English labels are translated here by wrapping Menu.buildFromTemplate.
 *
 * The wrapper is only active while the app's selected locale cookie (`oc_locale`) is Simplified
 * Chinese. Every other locale, and any label missing from the pack, passes through untouched.
 * Roles, click handlers, accelerators, ids and submenus are preserved because only `label` changes.
 */
function installNativeMenuTranslation(electron, translator, options) {
  const opts = options || {}
  const Menu = electron && electron.Menu
  if (!Menu || typeof Menu.buildFromTemplate !== "function") return function noop() {}

  const originalBuild = Menu.buildFromTemplate
  let currentLocale = ""
  let disposed = false
  let timer

  function translateItem(item) {
    if (!item || typeof item !== "object") return item
    let next = item
    if (typeof item.label === "string") {
      const translated = translator.translate(item.label)
      if (translated !== null && translated !== item.label) next = { ...next, label: translated }
    }
    if (Array.isArray(item.submenu)) {
      const submenu = item.submenu.map(translateItem)
      if (submenu.some((entry, index) => entry !== item.submenu[index])) next = { ...next, submenu }
    }
    return next
  }

  function translateTemplate(template) {
    if (!Array.isArray(template)) return template
    let changed = false
    const next = template.map((item) => {
      const translated = translateItem(item)
      if (translated !== item) changed = true
      return translated
    })
    return changed ? next : template
  }

  function patchedBuild(template) {
    try {
      if (isSimplifiedChineseLocale(currentLocale)) {
        return originalBuild.call(this, translateTemplate(template))
      }
    } catch {
      // Fall through to the original menu on any unexpected template.
    }
    return originalBuild.call(this, template)
  }

  try {
    Menu.buildFromTemplate = patchedBuild
  } catch {
    return function noop() {}
  }

  const sessionModule = opts.session || (electron && electron.session)
  const session =
    sessionModule && typeof sessionModule.defaultSession === "object"
      ? sessionModule.defaultSession
      : opts.session || undefined

  async function refreshLocale() {
    try {
      const cookies = session && session.cookies && (await session.cookies.get({ name: "oc_locale" }))
      if (Array.isArray(cookies) && cookies.length > 0) {
        const raw = String(cookies[cookies.length - 1].value || "")
        currentLocale = decodeURIComponent(raw)
      } else {
        currentLocale = ""
      }
    } catch {
      currentLocale = ""
    }
  }

  refreshLocale()
  const refreshMs = typeof opts.refreshMs === "number" && opts.refreshMs > 0 ? opts.refreshMs : 1500
  if (typeof setInterval === "function") {
    timer = setInterval(refreshLocale, refreshMs)
    if (timer && typeof timer.unref === "function") timer.unref()
  }

  return function cleanup() {
    if (disposed) return
    disposed = true
    if (timer && typeof clearInterval === "function") clearInterval(timer)
    try {
      if (Menu.buildFromTemplate === patchedBuild) Menu.buildFromTemplate = originalBuild
    } catch {
      // ignore
    }
  }
}

module.exports = { installNativeMenuTranslation }
