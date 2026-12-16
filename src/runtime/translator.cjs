"use strict"

/**
 * Pure text translator for the Simplified Chinese locale pack.
 *
 * The pack stores OpenCode / extension UI messages with English source and Chinese translation,
 * plus OpenDock catalogue metadata (exact strings) and error fragments that can be embedded in
 * already-Chinese templates. compileDictionary() builds a source-string -> Chinese map:
 *   - exact entries for static strings and catalogue metadata;
 *   - anchored templates for strings with {{placeholders}} (values are preserved by placeholder
 *     name, so Chinese word order can differ from English);
 *   - unanchored fragment templates for English error sentences embedded inside translated UI.
 * Unmatched strings return null, which tells the DOM layer to leave the original text untouched.
 */

const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g

// Placeholders whose values are free-form sentences (errors, lists, paths...). Templates that use
// one of these may legitimately have low literal coverage because the value is long.
const FREE_TEXT_PLACEHOLDERS = new Set([
  "error",
  "errors",
  "reason",
  "detail",
  "message",
  "list",
  "values",
  "value",
  "keywords",
  "range",
  "spec",
  "command",
  "file",
  "path",
  "dir",
  "url",
  "alt",
  "query",
])

// Placeholders that must be a single token rather than prose (used by short templates).
const TOKEN_PLACEHOLDERS = new Set(["host", "site"])

// Interpolated diagnostics that may themselves contain an English error sentence to localize.
const NESTED_TRANSLATE_PLACEHOLDERS = new Set(["error", "errors", "reason", "detail", "message", "name"])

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

/** Lists every pack entry as `{ section, plugin?, key, en, zh, literal? }`. */
function entriesOf(pack) {
  const entries = []
  if (!pack || typeof pack !== "object") return entries
  const collect = (section, messages, plugin, literal) => {
    if (!messages || typeof messages !== "object") return
    for (const [key, value] of Object.entries(messages)) {
      if (!value || typeof value !== "object") continue
      const entry = { section, plugin, key, en: value.en, zh: value.zh }
      if (literal) entry.literal = true
      entries.push(entry)
    }
  }
  collect("app", pack.app)
  collect("ui", pack.ui)
  if (pack.plugins && typeof pack.plugins === "object") {
    for (const [plugin, messages] of Object.entries(pack.plugins)) collect("plugin", messages, plugin)
  }
  if (pack.catalogue && typeof pack.catalogue === "object") {
    for (const part of ["categories", "descriptions", "titles"]) {
      const messages = pack.catalogue[part]
      if (!messages || typeof messages !== "object") continue
      for (const [source, output] of Object.entries(messages)) {
        if (typeof source !== "string" || typeof output !== "string") continue
        entries.push({ section: "catalogue", key: `${part}:${source}`, en: source, zh: output, literal: true })
      }
    }
  }
  if (Array.isArray(pack.fragments)) {
    for (const item of pack.fragments) {
      if (!item || typeof item !== "object" || typeof item.en !== "string" || typeof item.zh !== "string") continue
      entries.push({ section: "fragment", key: item.en, en: item.en, zh: item.zh })
    }
  }
  if (Array.isArray(pack.supplements)) {
    for (const item of pack.supplements) {
      if (!item || typeof item !== "object") continue
      entries.push({ section: "supplement", key: item.reason || item.en, en: item.en, zh: item.zh })
    }
  }
  return entries
}

function placeholderSet(source, output, label) {
  const sourceNames = placeholdersOf(source)
  const outputNames = placeholdersOf(output)
  const sourceSet = [...new Set(sourceNames)].sort().join(",")
  const outputSet = [...new Set(outputNames)].sort().join(",")
  if (sourceSet !== outputSet) {
    throw new Error(`Placeholder mismatch for translation of ${JSON.stringify(source)}${label ? ` (${label})` : ""}`)
  }
}

function normalizePlaceholders(value) {
  let index = 0
  return String(value).replace(PLACEHOLDER, () => `{{p${index++}}}`)
}

/** Builds an anchored regex and metadata for a template string containing {{placeholders}}. */
function compileTemplate(source, output, anchored) {
  let pattern = anchored ? "^" : ""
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
  pattern += escapeRegExp(tail) + (anchored ? "$" : "")
  const freeText = names.some((name) => FREE_TEXT_PLACEHOLDERS.has(name))
  return { regex: new RegExp(pattern, "g"), source, names, output, literalLength, freeText }
}

/** Anchored templates are the full text node. Keep short templates from matching long prose. */
function acceptsTemplate(template, trimmed, match) {
  if (template.freeText) return true
  if (template.literalLength >= 24) return true
  const ratio = template.literalLength / trimmed.length
  if (ratio < 0.18) return false
  for (let index = 0; index < template.names.length; index++) {
    const name = template.names[index]
    const value = match[index + 1]
    if (TOKEN_PLACEHOLDERS.has(name) && (/\s/.test(value) || value.length > 120)) return false
  }
  return true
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
    if (source !== output && (entry.literal || !source.includes("{{"))) exact.set(source, output)
  }

  const templateByPattern = new Map()
  const templates = []

  for (const entry of entries) {
    const source = entry.en
    const output = entry.zh
    if (typeof source !== "string" || typeof output !== "string") continue
    if (entry.literal || !source.includes("{{")) continue
    if (source === output) continue
    placeholderSet(source, output, entry.section + (entry.plugin ? `:${entry.plugin}` : "") + "." + entry.key)

    const compiled = compileTemplate(source, output, true)
    const pattern = compiled.regex.source
    const existing = templateByPattern.get(pattern)
    if (existing) {
      // Same literal shape and same output wording (only placeholder names differ, e.g.
      // "Remove {{label}}" vs "Remove {{name}}") is harmless: the first template fills the
      // captured value either way.
      if (normalizePlaceholders(existing.output) !== normalizePlaceholders(output)) {
        throw new Error(`Ambiguous template pattern for ${JSON.stringify(source)}`)
      }
      continue
    }
    templateByPattern.set(pattern, compiled)
    templates.push(compiled)
  }

  // Prefer templates with more literal text so "Every day at {{time}}" wins over "Every {{days}} at {{time}}".
  templates.sort((a, b) => b.literalLength - a.literalLength || b.regex.source.length - a.regex.source.length)

  const fragments = []
  if (Array.isArray(pack.fragments)) {
    for (const item of pack.fragments) {
      if (!item || typeof item !== "object" || typeof item.en !== "string" || typeof item.zh !== "string") continue
      if (item.en === item.zh || !item.en.includes("{{")) continue
      const compiled = compileTemplate(item.en, item.zh, false)
      fragments.push(compiled)
    }
  }
  fragments.sort((a, b) => b.literalLength - a.literalLength || b.regex.source.length - a.regex.source.length)

  return {
    exact,
    templates,
    fragments,
    size: translated.size,
    exactCount: exact.size,
    templateCount: templates.length,
    fragmentCount: fragments.length,
  }
}

function createTranslator(pack) {
  const compiled = compileDictionary(pack)

  function fillOutput(template, values, depth) {
    return template.output.replace(PLACEHOLDER, (_, name) => {
      if (!(name in values)) return ""
      const raw = values[name]
      if (depth < 2 && NESTED_TRANSLATE_PLACEHOLDERS.has(name)) {
        const nested = translateCore(raw, depth + 1)
        if (nested !== null) return nested
      }
      return raw
    })
  }

  function applyFragments(text, depth) {
    if (!compiled.fragments.length || depth > 2) return null
    let result = text
    for (const fragment of compiled.fragments) {
      fragment.regex.lastIndex = 0
      result = result.replace(fragment.regex, (...args) => {
        const match = args[0]
        const values = {}
        for (let index = 0; index < fragment.names.length; index++) {
          const name = fragment.names[index]
          if (!(name in values)) values[name] = args[index + 1]
        }
        return fillOutput(fragment, values, depth)
      })
    }
    return result === text ? null : result
  }

  function translateCore(text, depth) {
    if (typeof text !== "string" || !text) return null
    const trimmed = text.trim()
    if (!trimmed) return null

    const hit = compiled.exact.get(trimmed)
    if (hit !== undefined) {
      const replaced = replaceTrimmed(text, trimmed, hit)
      if (depth <= 1) {
        const withFragments = applyFragments(replaced, depth)
        if (withFragments !== null) return withFragments
      }
      return replaced
    }

    for (const template of compiled.templates) {
      template.regex.lastIndex = 0
      const match = template.regex.exec(trimmed)
      if (!match) continue
      if (!acceptsTemplate(template, trimmed, match)) continue
      const values = {}
      for (let index = 0; index < template.names.length; index++) {
        const name = template.names[index]
        if (!(name in values)) values[name] = match[index + 1]
      }
      const output = fillOutput(template, values, depth)
      if (output === trimmed) return null
      const replaced = replaceTrimmed(text, trimmed, output)
      if (depth <= 1) {
        const withFragments = applyFragments(replaced, depth)
        if (withFragments !== null) return withFragments
      }
      return replaced
    }

    if (depth <= 1) return applyFragments(text, depth)
    return null
  }

  function translate(text) {
    return translateCore(text, 0)
  }

  return {
    translate,
    stats: {
      size: compiled.size,
      exact: compiled.exactCount,
      templates: compiled.templateCount,
      fragments: compiled.fragmentCount,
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
