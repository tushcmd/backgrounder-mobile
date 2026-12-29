// Adapted from jamesmurdza/background-agents (Apache-2.0).
// Copyright 2026 James Murdza and Daytona Platforms Inc. Modified by Muturi David.
// Syntax highlighting for code blocks in chat. Same engine as the web app
// (highlight.js, common languages) and the same token-to-colour mapping and
// palettes as the web's globals.css, so a snippet looks alike on both.
// No native modules here, so it runs in the unit tests.
import hljs from "highlight.js/lib/common"

export type Scope = "keyword" | "string" | "property" | "comment" | "class" | "entity" | "sign" | "identifier" | "deletion" | "addition"

export interface Span {
  text: string
  scope: Scope | null
}

export type Palette = Record<Scope, string>

export const LIGHT: Palette = {
  keyword: "#d32f2f",
  string: "#067d17",
  property: "#0550ae",
  comment: "#8996a3",
  class: "#1e88e5",
  entity: "#6f42c1",
  sign: "#8996a3",
  identifier: "#354150",
  deletion: "#d32f2f",
  addition: "#067d17",
}

export const DARK: Palette = {
  keyword: "#ff79c6",
  string: "#c3e88d",
  property: "#82aaff",
  comment: "#676e95",
  class: "#89ddff",
  entity: "#c792ea",
  sign: "#8996a3",
  identifier: "#d4d4d4",
  deletion: "#ff6b6b",
  addition: "#c3e88d",
}

/** highlight.js class (without the "hljs-" prefix) to our scopes, as in the web's CSS. */
const SCOPE_OF: Record<string, Scope> = {
  keyword: "keyword",
  "selector-tag": "keyword",
  "meta-keyword": "keyword",
  string: "string",
  attr: "string",
  regexp: "string",
  symbol: "string",
  number: "property",
  literal: "property",
  built_in: "property",
  comment: "comment",
  quote: "comment",
  class: "class",
  title: "class",
  type: "class",
  variable: "entity",
  "template-variable": "entity",
  name: "entity",
  attribute: "entity",
  tag: "sign",
  params: "identifier",
  deletion: "deletion",
  addition: "addition",
}

/** Blocks longer than this are shown plain: highlighting is for reading snippets, not logs. */
export const MAX_HIGHLIGHT_CHARS = 20_000
/** Language auto-detection is slow, so it only runs on short blocks. */
const MAX_AUTODETECT_CHARS = 3_000
/** An auto-detected language below this score is a guess at plain text, so leave it uncoloured. */
const MIN_AUTODETECT_RELEVANCE = 3

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#x27;": "'", "&#39;": "'" }
const unescape = (s: string) => s.replace(/&(?:lt|gt|amp|quot|#x27|#39);/g, (m) => ENTITIES[m] ?? m)

function scopeOfClasses(classAttr: string): Scope | null {
  for (const cls of classAttr.split(/\s+/)) {
    if (!cls.startsWith("hljs-")) continue
    const scope = SCOPE_OF[cls.slice(5)]
    if (scope) return scope
  }
  return null
}

/** Turns highlight.js's HTML into flat spans. A span with no colour of its own takes its parent's. */
export function parseHighlightHtml(html: string): Span[] {
  const spans: Span[] = []
  const stack: (Scope | null)[] = []
  const push = (text: string) => {
    if (!text) return
    const scope = stack.length ? stack[stack.length - 1] : null
    const last = spans[spans.length - 1]
    if (last && last.scope === scope) last.text += text
    else spans.push({ text, scope })
  }
  const tag = /<span class="([^"]*)">|<\/span>/g
  let at = 0
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    push(unescape(html.slice(at, m.index)))
    at = m.index + m[0].length
    if (m[0] === "</span>") stack.pop()
    else stack.push(scopeOfClasses(m[1]) ?? (stack.length ? stack[stack.length - 1] : null))
  }
  push(unescape(html.slice(at)))
  return spans
}

const cache = new Map<string, Span[]>()
const CACHE_SIZE = 60

/** Highlights code. Never throws: anything unexpected comes back as one plain span. */
export function highlightCode(code: string, lang?: string): Span[] {
  const key = `${lang ?? ""}\n${code}`
  const hit = cache.get(key)
  if (hit) return hit
  const plain: Span[] = [{ text: code, scope: null }]
  let spans = plain
  if (code && code.length <= MAX_HIGHLIGHT_CHARS) {
    try {
      const name = lang?.trim().toLowerCase().split(/\s+/)[0]
      if (name && hljs.getLanguage(name)) {
        spans = parseHighlightHtml(hljs.highlight(code, { language: name, ignoreIllegals: true }).value)
      } else if (code.length <= MAX_AUTODETECT_CHARS) {
        const auto = hljs.highlightAuto(code)
        if (auto.language && auto.relevance >= MIN_AUTODETECT_RELEVANCE) spans = parseHighlightHtml(auto.value)
      }
    } catch {
      spans = plain
    }
  }
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string)
  cache.set(key, spans)
  return spans
}
