"use strict"

// Minimal DOM + MutationObserver shim used only by the unit tests. It implements the small API
// surface consumed by src/runtime/dom.cjs so the real translation logic can be exercised in Node.

function isAncestorOrSelf(ancestor, node) {
  let current = node
  while (current) {
    if (current === ancestor) return true
    current = current.parentNode
  }
  return false
}

function matchesCompound(element, compound) {
  if (!element || element.nodeType !== 1) return false
  let rest = compound

  const notPattern = /:not\(([^)]+)\)/g
  let notMatch
  while ((notMatch = notPattern.exec(compound))) {
    if (matchesCompound(element, notMatch[1])) return false
  }
  rest = rest.replace(notPattern, "")

  const tagMatch = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(rest)
  if (tagMatch) {
    if (element.tagName.toLowerCase() !== tagMatch[1].toLowerCase()) return false
    rest = rest.slice(tagMatch[0].length)
  }

  const attrPattern = /\[([a-zA-Z0-9_-]+)(?:(\^?=)"([^"]*)")?\]/g
  let consumed = ""
  let attrMatch
  while ((attrMatch = attrPattern.exec(rest))) {
    consumed += attrMatch[0]
    const name = attrMatch[1]
    const value = element.getAttribute(name)
    if (value === null || value === undefined) return false
    if (attrMatch[2] === "=" && value !== attrMatch[3]) return false
    if (attrMatch[2] === "^=" && !value.startsWith(attrMatch[3])) return false
  }
  if (consumed !== rest) return false
  return true
}

function matchesComplex(element, selector) {
  const tokens = selector.trim().split(/\s+/)
  if (!matchesCompound(element, tokens[tokens.length - 1])) return false
  let tokenIndex = tokens.length - 2
  let ancestor = element.parentNode
  while (tokenIndex >= 0) {
    while (ancestor && ancestor.nodeType !== 1) ancestor = ancestor.parentNode
    if (!ancestor) return false
    if (matchesCompound(ancestor, tokens[tokenIndex])) tokenIndex--
    ancestor = ancestor.parentNode
  }
  return true
}

function matchesSelector(element, selector) {
  return selector
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .some((part) => matchesComplex(element, part))
}

class FakeNode {
  constructor(nodeType, ownerDocument) {
    this.nodeType = nodeType
    this.ownerDocument = ownerDocument
    this.parentNode = null
    this.childNodes = []
  }

  get parentElement() {
    return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null
  }

  get firstChild() {
    return this.childNodes[0] || null
  }

  get isConnected() {
    let current = this
    while (current.parentNode) current = current.parentNode
    return current === this.ownerDocument.documentElement
  }

  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child)
    child.parentNode = this
    this.childNodes.push(child)
    this.ownerDocument._notify({ type: "childList", target: this, addedNodes: [child], removedNodes: [] })
    return child
  }

  removeChild(child) {
    const index = this.childNodes.indexOf(child)
    if (index < 0) return child
    this.childNodes.splice(index, 1)
    child.parentNode = null
    this.ownerDocument._notify({ type: "childList", target: this, addedNodes: [], removedNodes: [child] })
    return child
  }
}

class FakeText extends FakeNode {
  constructor(data, ownerDocument) {
    super(3, ownerDocument)
    this._data = String(data)
  }

  get nodeValue() {
    return this._data
  }

  set nodeValue(value) {
    const next = String(value)
    if (next === this._data) return
    this._data = next
    this.ownerDocument._notify({ type: "characterData", target: this })
  }
}

class FakeElement extends FakeNode {
  constructor(tagName, ownerDocument) {
    super(1, ownerDocument)
    this.tagName = String(tagName).toUpperCase()
    this.nodeName = this.tagName
    this._attributes = new Map()
  }

  getAttribute(name) {
    return this._attributes.has(name) ? this._attributes.get(name) : null
  }

  setAttribute(name, value) {
    const next = String(value)
    if (this._attributes.get(name) === next) return
    this._attributes.set(name, next)
    this.ownerDocument._notify({ type: "attributes", target: this, attributeName: name })
  }

  removeAttribute(name) {
    if (!this._attributes.has(name)) return
    this._attributes.delete(name)
    this.ownerDocument._notify({ type: "attributes", target: this, attributeName: name })
  }

  hasAttribute(name) {
    return this._attributes.has(name)
  }

  matches(selector) {
    return matchesSelector(this, selector)
  }

  closest(selector) {
    let current = this
    while (current && current.nodeType === 1) {
      if (matchesSelector(current, selector)) return current
      current = current.parentNode
    }
    return null
  }
}

class FakeDocument {
  constructor(lang) {
    this.nodeType = 9
    this.observers = []
    this.documentElement = new FakeElement("html", this)
    this.documentElement._attributes.set("lang", lang === undefined ? "en" : lang)
    this.body = new FakeElement("body", this)
    this.documentElement.childNodes.push(this.body)
    this.body.parentNode = this.documentElement
    this.documentElement.parentNode = this
  }

  createElement(tagName) {
    return new FakeElement(tagName, this)
  }

  createTextNode(data) {
    return new FakeText(data, this)
  }

  _notify(record) {
    for (const observer of [...this.observers]) observer._maybeEnqueue(record)
  }
}

class FakeMutationObserver {
  constructor(callback) {
    this.callback = callback
    this.queue = []
    this.target = null
    this.options = null
    this.document = null
  }

  observe(target, options) {
    this.target = target
    this.options = options
    this.document = target.ownerDocument || target
    if (!this.document.observers.includes(this)) this.document.observers.push(this)
  }

  _maybeEnqueue(record) {
    if (!this.options) return
    if (!isAncestorOrSelf(this.target, record.target)) return
    if (record.type === "attributes") {
      if (!this.options.attributes) return
      if (this.options.attributeFilter && !this.options.attributeFilter.includes(record.attributeName)) return
    }
    if (record.type === "characterData" && !this.options.characterData) return
    if (record.type === "childList" && !this.options.childList) return
    this.queue.push(record)
  }

  takeRecords() {
    const records = this.queue
    this.queue = []
    return records
  }

  deliver() {
    const records = this.takeRecords()
    if (records.length > 0) this.callback(records, this)
  }

  disconnect() {
    this.options = null
    this.queue = []
    if (this.document) {
      const index = this.document.observers.indexOf(this)
      if (index >= 0) this.document.observers.splice(index, 1)
    }
  }
}

function createDocument(lang) {
  return new FakeDocument(lang)
}

function append(doc, parent, tagName, attributes, children) {
  const element = doc.createElement(tagName)
  if (attributes) for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
  if (children) {
    for (const child of [].concat(children)) {
      element.appendChild(typeof child === "string" ? doc.createTextNode(child) : child)
    }
  }
  parent.appendChild(element)
  return element
}

function lastObserver(doc) {
  return doc.observers[doc.observers.length - 1]
}

module.exports = {
  FakeDocument,
  FakeElement,
  FakeText,
  FakeMutationObserver,
  createDocument,
  append,
  lastObserver,
  matchesSelector,
}
