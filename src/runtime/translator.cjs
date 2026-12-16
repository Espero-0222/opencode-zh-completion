"use strict"

/**
 * Pure text translator for the Simplified Chinese locale pack.
 *
 * The pack stores each OpenCode i18n key with its English source and Chinese translation, while the
 * rendered UI only contains the resolved English strings. compileDictionary() therefore builds a
 * source-string -> Chinese map:
 *   - exact entries for static strings;
 *   - anchored templates for strings with {{placeholders}} (values are preserved by placeholder name,
 *     so Chinese word order can differ from English).
 * Unmatched strings return null, which tells the DOM layer to leave the original text untouched.
 */

const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function placeholdersOf(value) {
  const names = []
  const pattern = new RegExp(PLACEHOLDER.source, "g")
  let match
  while ((match = pattern.exec(value))) names.push(match[1])
  return names
}

/**
 * Whether a language tag or OpenCode locale id selects Simplified Chinese.
 * OpenCode uses `zh` as its stored locale id and `zh-Hans` as document.documentElement.lang;
 * Traditional Chinese (`zht` / `zh-Hant`) and every other locale must not be touched.
 */
function isSimplifiedChineseLocale(value) {
  const tag = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "-")
  if (!tag) return false
  if (tag === "zh" || tag === "zh-hans" || tag === "zh-cn" || tag === "zh-sg") return true
  if (!tag.startsWith("zh-")) return false
  if (tag.includes("hant") || tag.startsWith("zh-tw") || tag.startsWith("zh-hk") || tag.startsWith("zh-mo")) return false
  return true
}

/** Lists every pack entry as `{ section, plugin?, key, en, zh }`. */
function entriesOf(pack) {
  const entries = []
  if (!pack || typeof pack !== "object") return entries
  const collect = (section, messages, plugin) => {
    if (!messages || typeof messages !== "object") return
    for (const [key, value] of Object.entries(messages)) {
      if (!value || typeof value !== "object") continue
      entries.push({ section, plugin, key, en: value.en, zh: value.zh })
    }
  }
  collect("app", pack.app)
  collect("ui", pack.ui)
  if (pack.plugins && typeof pack.plugins === "object") {
    for (const [plugin, messages] of Object.entries(pack.plugins)) collect("plugin", messages, plugin)
  }
  if (Array.isArray(pack.supplements)) {
    for (const item of pack.supplements) {
      if (!item || typeof item !== "object") continue
      entries.push({ section: "supplement", key: item.reason || item.en, en: item.en, zh: item.zh })
    }
  }
  return entries
}

function compileDictionary(pack) {
  const entries = entriesOf(pack)
  const exact = new Map()
  const translated = new Map()

  for (const entry of entries) {
    const source = entry.en
    const output = entry.zh
    if (typeof source !== "string" || typeof output !== "string" || !source) continue
    const previous = translated.get(source)
    if (previous !== undefined && previous !== output) {
      throw new Error(`Conflicting translations for the same English source string: ${JSON.stringify(source)}`)
    }
    translated.set(source, output)
    if (source !== output && !source.includes("{{")) exact.set(source, output)
  }

  const templateByPattern = new Map()
  const templates = []

  for (const [source, output] of translated) {
    if (!source.includes("{{")) continue
    if (source === output) continue
    const sourceNames = placeholdersOf(source)
    const outputNames = placeholdersOf(output)
    const sourceSet = [...new Set(sourceNames)].sort().join(",")
    const outputSet = [...new Set(outputNames)].sort().join(",")
    if (sourceSet !== outputSet) {
      throw new Error(`Placeholder mismatch for translation of ${JSON.stringify(source)}`)
    }

    let pattern = "^"
    let last = 0
    let literalLength = 0
    const names = []
    const matcher = new RegExp(PLACEHOLDER.source, "g")
    let match
    while ((match = matcher.exec(source))) {
      const literal = source.slice(last, match.index)
      literalLength += literal.length
      pattern += escapeRegExp(literal)
      pattern += "([\\s\\S]+?)"
      names.push(match[1])
      last = matcher.lastIndex
    }
    const tail = source.slice(last)
    literalLength += tail.length
    pattern += escapeRegExp(tail) + "$"

    const existing = templateByPattern.get(pattern)
    if (existing) {
      if (existing.output !== output) {
        throw new Error(`Ambiguous template pattern for ${JSON.stringify(source)}`)
      }
      continue
    }

    const compiled = { regex: new RegExp(pattern), names, output, literalLength }
    templateByPattern.set(pattern, compiled)
    templates.push(compiled)
  }

  // Prefer templates with more literal text so "Every day at {{time}}" wins over "Every {{days}} at {{time}}".
  templates.sort((a, b) => b.literalLength - a.literalLength || b.regex.source.length - a.regex.source.length)

  return { exact, templates, size: translated.size, exactCount: exact.size, templateCount: templates.length }
}

function createTranslator(pack) {
  const compiled = compileDictionary(pack)

  function translate(text) {
    if (typeof text !== "string" || !text) return null
    const trimmed = text.trim()
    if (!trimmed) return null

    const hit = compiled.exact.get(trimmed)
    if (hit !== undefined) return replaceTrimmed(text, trimmed, hit)

    for (const template of compiled.templates) {
      const match = template.regex.exec(trimmed)
      if (!match) continue
      const values = {}
      for (let index = 0; index < template.names.length; index++) {
        const name = template.names[index]
        if (!(name in values)) values[name] = match[index + 1]
      }
      const output = template.output.replace(PLACEHOLDER, (_, name) => (name in values ? values[name] : ""))
      return output === trimmed ? null : replaceTrimmed(text, trimmed, output)
    }

    return null
  }

  return {
    translate,
    stats: {
      size: compiled.size,
      exact: compiled.exactCount,
      templates: compiled.templateCount,
    },
  }
}

function replaceTrimmed(text, trimmed, replacement) {
  const start = text.indexOf(trimmed)
  if (start < 0) return replacement
  return text.slice(0, start) + replacement + text.slice(start + trimmed.length)
}

module.exports = {
  PLACEHOLDER,
  createTranslator,
  compileDictionary,
  entriesOf,
  isSimplifiedChineseLocale,
}
