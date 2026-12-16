"use strict"

const { isSimplifiedChineseLocale } = require("./translator.cjs")

/**
 * Rendered-text localization for OpenCode Desktop.
 *
 * The app resolves its own i18n dictionary before rendering, and a GUI plugin cannot replace that
 * dictionary. This module therefore translates the rendered DOM when the document language is
 * Simplified Chinese:
 *   - observes text nodes, UI attributes and the <html lang> attribute;
 *   - substitutes only strings present in the language pack (exact or {{template}} match);
 *   - remembers every replaced node/attribute so switching to another language restores the
 *     original English text;
 *   - never touches user-authored content, code, terminal output, file contents or user titles.
 */

const TRANSLATABLE_ATTRIBUTES = ["placeholder", "title", "aria-label", "aria-description", "aria-valuetext", "alt", "value"]
const OBSERVED_ATTRIBUTES = [...TRANSLATABLE_ATTRIBUTES, "lang"]

// User-authored content, machine output and user-defined names. Nothing under these is translated.
const PROTECTED_SELECTORS = [
  '[data-component="user-message"]',
  '[contenteditable]:not([contenteditable="false"])',
  '[data-component="composer-editor"]',
  '[data-component="terminal"]',
  '[data-component="mcp-app"]',
  '[data-component="bash-output"]',
  '[data-component="tool-output"]',
  '[data-component="exa-tool-output"]',
  '[data-component="apply-patch-file-diff"]',
  '[data-component="apply-patch-tool"]',
  '[data-component="diff-changes"]',
  '[data-component="edit-content"]',
  '[data-component="write-content"]',
  '[data-component="tool-error-card-content"]',
  '[data-slot="bash-pre"]',
  '[data-slot="bash-command"]',
  '[data-slot="bash-result"]',
  '[data-slot="execute-tool-call-args"]',
  '[data-slot="execute-tool-call-input"]',
  '[data-slot="codemode-params-json"]',
  '[data-slot="codemode-inline-args"]',
  '[data-slot="codemode-params-val"]',
  '[data-slot="codemode-inline-arg-val"]',
  '[data-slot="apply-patch-filename"]',
  '[data-slot="apply-patch-change"]',
  '[data-slot="file-counts-filename"]',
  '[data-slot="file-counts-name"]',
  '[data-slot="exa-tool-link"]',
  '[data-slot="webfetch-link-text"]',
  '[data-slot="question-text"]',
  '[data-slot="question-option"]',
  '[data-slot="question-answer-item"]',
  '[data-slot="answer-text"]',
  '[data-slot="goal-objective"]',
  '[data-slot="goal-reason"]',
  '[data-slot="location-path"]',
  '[data-slot="session-location-path"]',
  '[data-slot="session-location-project"]',
  '[data-slot="session-location-worktree"]',
  '[data-slot="session-location-trigger"]',
  '[data-slot="navigation-row-title"]',
  '[data-slot="tab-title"]',
  '[data-slot="mobile-tab-title"]',
  '[data-slot="session-title-child"]',
  '[data-slot="tab-label"]',
  '[data-slot="terminal-tab-title"]',
  '[data-slot="tab-group-name"]',
  '[data-slot="pinned-group-name"]',
  '[data-slot="home-row-label"]',
  '[data-slot="attachment-card-title"]',
  '[data-slot="attachment-card-subtitle"]',
  '[data-slot="attachment-card-label"]',
  '[data-slot="user-message-attachment"]',
  '[data-slot="upload-row-name"]',
  '[data-slot="project-avatar-label"]',
  '[data-slot="secret-dock-name"]',
  '[data-slot="transcript-secret-name"]',
  '[data-slot="session-activity-shell-command"]',
  '[data-slot="session-activity-shell-output"]',
  '[data-slot="session-activity-shell-header"]',
  '[data-slot="session-todo-text"]',
  '[data-slot="sources-chip-label"]',
  '[data-slot="text-part-body"]',
  '[data-slot="user-message-body"]',
  '[data-slot="user-message-text"]',
  '[data-slot="user-message-attachments"]',
  '[data-slot="user-message-quote-text"]',
  '[data-slot="user-message-quote-comment"]',
  '[data-slot="session-turn-message-content"]',
  '[data-slot="session-turn-assistant-content"]',
  '[data-slot="session-turn-thinking-row"]',
  '[data-slot="session-title-ancestors"]',
  '[data-slot="home-session-labels"]',
  '[data-slot="sidebar-project-row"]',
  '[data-slot="navigation-row-branch-name"]',
  '[data-slot="navigation-row-line"] > span:not([data-slot="navigation-row-meta"]) [dir="auto"]',
  '[data-slot="execute-tool-output"]',
  '[data-slot="execute-details-source"]',
  '[data-slot="execute-tool-call-name"]',
  '[data-slot="codemode-inline-arg"]',
  '[data-slot="codemode-inline-arg-key"]',
  '[data-slot="codemode-inline-arg-val"]',
  '[data-slot="apply-patch-file-info"]',
  '[data-slot="apply-patch-file-name-container"]',
  '[data-slot="apply-patch-trigger-content"]',
  '[data-slot="basic-tool-tool-arg"]',
  '[data-slot="basic-tool-tool-subtitle"]',
  '[data-slot="read-tool-group-file"]',
  '[data-slot="tool-loaded-item"]',
  '[data-slot="upload-row-label"]',
  '[data-slot="file-counts-directory"]',
  '[data-slot="task-tool-title"]',
  '[data-slot="timeline-event-item-title"]',
  '[data-slot="timeline-event-item-name"]',
  '[data-component="home-session-title"]',
  '[data-component="home-session-project-name"]',
  '[data-component="home-session-rename"]',
  '[data-component="navigation-rename"]',
  '[data-component="navigation-group-rename"]',
  '[data-component="navigation-tab-group-rename"]',
  '[data-component="session-tab-popover"] [data-slot="title"]',
  '[data-component="session-tab-popover"] [data-slot="project"]',
  '[data-component="session-tab-popover"] [data-slot="row"]',
]

const PROTECTED_SELECTOR = PROTECTED_SELECTORS.join(",")
const MARKDOWN_SELECTOR = '[data-component="markdown"]'
const MARKDOWN_UI_SELECTOR = '[data-slot^="markdown-"]'
const RAW_TEXT_SELECTOR = "pre, code, kbd, samp, script, style, noscript, svg, textarea"
const SKIP_SUBTREE_SELECTOR = `${PROTECTED_SELECTOR}, ${RAW_TEXT_SELECTOR}`

function closest(element, selector) {
  try {
    return element && typeof element.closest === "function" ? element.closest(selector) : null
  } catch {
    return null
  }
}

function matches(element, selector) {
  try {
    return !!element && typeof element.matches === "function" && element.matches(selector)
  } catch {
    return false
  }
}

function isTextExcluded(parent) {
  if (!parent) return true
  if (closest(parent, '[data-component="user-message"], [contenteditable]:not([contenteditable="false"]), [data-component="composer-editor"]')) {
    return true
  }
  if (closest(parent, MARKDOWN_SELECTOR)) {
    // Markdown prose is user/assistant content; only the app's own code/diagram controls inside
    // markdown are UI chrome worth translating.
    if (closest(parent, RAW_TEXT_SELECTOR)) return true
    return !closest(parent, MARKDOWN_UI_SELECTOR)
  }
  if (closest(parent, PROTECTED_SELECTOR)) return true
  return !!closest(parent, RAW_TEXT_SELECTOR)
}

function isAttributeExcluded(element) {
  if (!element) return true
  if (closest(element, '[data-component="user-message"], [contenteditable]:not([contenteditable="false"]), [data-component="composer-editor"]')) {
    return true
  }
  if (closest(element, MARKDOWN_SELECTOR)) {
    if (closest(element, RAW_TEXT_SELECTOR)) return true
    return !closest(element, MARKDOWN_UI_SELECTOR)
  }
  if (closest(element, PROTECTED_SELECTOR)) return true
  return !!closest(element, RAW_TEXT_SELECTOR)
}

function isTranslatableAttribute(element, attribute) {
  if (attribute === "lang") return false
  if (attribute === "value") {
    const tag = String(element.tagName || element.nodeName || "").toLowerCase()
    if (tag !== "input") return false
    const type = String(element.getAttribute("type") || "text").toLowerCase()
    return type === "button" || type === "submit" || type === "reset"
  }
  return TRANSLATABLE_ATTRIBUTES.includes(attribute)
}

function installDomTranslation(options) {
  const doc = options && options.document
  const win = (options && options.window) || (doc && doc.defaultView) || (typeof window !== "undefined" ? window : undefined)
  const translator = options && options.translator
  const Observer = (options && options.MutationObserver) || (win && win.MutationObserver) || (typeof MutationObserver !== "undefined" ? MutationObserver : undefined)

  if (!doc || !translator || typeof Observer !== "function" || !doc.documentElement) return function noop() {}

  const textRecords = new Map()
  const attributeRecords = new Map()
  let active = false
  let disposed = false

  const isChinese = () => {
    try {
      return isSimplifiedChineseLocale(doc.documentElement.getAttribute("lang"))
    } catch {
      return false
    }
  }

  const flushOwnMutations = () => {
    try {
      if (typeof observer.takeRecords === "function") observer.takeRecords()
    } catch {
      // ignore
    }
  }

  function applyText(node) {
    if (!active || !node || node.nodeType !== 3) return
    const parent = node.parentElement
    if (!parent || isTextExcluded(parent)) return
    const current = node.nodeValue
    if (typeof current !== "string" || !current.trim()) return

    const record = textRecords.get(node)
    if (record && current === record.rendered) return

    const next = translator.translate(current)
    if (next === null || next === current) {
      textRecords.delete(node)
      return
    }
    textRecords.set(node, { source: current, rendered: next })
    node.nodeValue = next
  }

  function applyAttribute(element, attribute) {
    if (!active || !element || element.nodeType !== 1) return
    if (!isTranslatableAttribute(element, attribute) || isAttributeExcluded(element)) return
    const current = element.getAttribute(attribute)
    if (typeof current !== "string" || !current.trim()) return

    let records = attributeRecords.get(element)
    const record = records && records.get(attribute)
    if (record && current === record.rendered) return

    const next = translator.translate(current)
    if (next === null || next === current) {
      if (record && records) {
        records.delete(attribute)
        if (records.size === 0) attributeRecords.delete(element)
      }
      return
    }
    if (!records) {
      records = new Map()
      attributeRecords.set(element, records)
    }
    records.set(attribute, { source: current, rendered: next })
    element.setAttribute(attribute, next)
  }

  function applyElementAttributes(element) {
    for (const attribute of TRANSLATABLE_ATTRIBUTES) {
      if (typeof element.hasAttribute === "function" && element.hasAttribute(attribute)) {
        applyAttribute(element, attribute)
      }
    }
  }

  function scanSubtree(root) {
    if (!root) return
    const stack = [root]
    while (stack.length) {
      const node = stack.pop()
      if (!node) continue
      const type = node.nodeType
      if (type === 3) {
        applyText(node)
        continue
      }
      if (type === 1) {
        applyElementAttributes(node)
        if (matches(node, SKIP_SUBTREE_SELECTOR)) continue
        const children = node.childNodes
        if (children) for (let index = children.length - 1; index >= 0; index--) stack.push(children[index])
        continue
      }
      if (type === 9 || type === 11) {
        const children = node.childNodes
        if (children) for (let index = children.length - 1; index >= 0; index--) stack.push(children[index])
      }
    }
  }

  function restoreAll() {
    for (const [node, record] of textRecords) {
      try {
        if (node.nodeValue === record.rendered) node.nodeValue = record.source
      } catch {
        // node may be gone
      }
    }
    textRecords.clear()

    for (const [element, records] of attributeRecords) {
      for (const [attribute, record] of records) {
        try {
          if (element.getAttribute(attribute) === record.rendered) element.setAttribute(attribute, record.source)
        } catch {
          // element may be gone
        }
      }
    }
    attributeRecords.clear()
  }

  function activate() {
    active = true
    scanSubtree(doc.documentElement)
    flushOwnMutations()
  }

  function deactivate() {
    active = false
    restoreAll()
    flushOwnMutations()
  }

  function handleMutations(records) {
    if (disposed) return
    if (!isChinese()) {
      if (active) deactivate()
      return
    }
    if (!active) {
      activate()
      return
    }

    for (const record of records) {
      if (record.type === "attributes") {
        if (record.attributeName === "lang" && record.target === doc.documentElement) continue
        applyAttribute(record.target, record.attributeName)
        continue
      }
      if (record.type === "characterData") {
        applyText(record.target)
        continue
      }
      if (record.type === "childList") {
        const added = record.addedNodes
        if (added) for (let index = 0; index < added.length; index++) scanSubtree(added[index])
      }
    }
    flushOwnMutations()
  }

  const observer = new Observer((records) => handleMutations(records))
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: OBSERVED_ATTRIBUTES,
  })

  if (isChinese()) activate()

  return function cleanup() {
    if (disposed) return
    disposed = true
    try {
      observer.disconnect()
    } catch {
      // ignore
    }
    active = false
    restoreAll()
  }
}

module.exports = {
  PROTECTED_SELECTORS,
  TRANSLATABLE_ATTRIBUTES,
  isTextExcluded,
  isAttributeExcluded,
  installDomTranslation,
}
