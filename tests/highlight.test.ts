import assert from "node:assert/strict"
import { test } from "node:test"
import { highlightCode, MAX_HIGHLIGHT_CHARS, parseHighlightHtml } from "../src/lib/highlight"

const joined = (spans: { text: string }[]) => spans.map((s) => s.text).join("")

test("colours keywords and strings in a known language", () => {
  const code = 'const greeting = "hi"'
  const spans = highlightCode(code, "js")
  assert.equal(joined(spans), code)
  assert.equal(spans.find((s) => s.text === "const")?.scope, "keyword")
  assert.equal(spans.find((s) => s.text === '"hi"')?.scope, "string")
})

test("language names and aliases are accepted, with any case and extra words", () => {
  assert.ok(highlightCode("let x: number = 1", "TypeScript").some((s) => s.scope))
  assert.ok(highlightCode("let x: number = 1", "ts title=a.ts").some((s) => s.scope))
  assert.ok(highlightCode("echo $HOME", "sh").some((s) => s.scope))
})

test("text is never changed, including html-looking characters", () => {
  const code = "if (a < b && c > d) { return '<div>&amp;</div>' }"
  assert.equal(joined(highlightCode(code, "javascript")), code)
})

test("an unknown language with no clear match stays plain", () => {
  const code = "just some words, nothing to colour here"
  assert.deepEqual(highlightCode(code, "nonsense-lang"), [{ text: code, scope: null }])
})

test("a language-less block of clear code is still detected", () => {
  const code = "function add(a, b) {\n  return a + b\n}\nconsole.log(add(1, 2))"
  assert.ok(highlightCode(code).some((s) => s.scope))
})

test("huge blocks and empty blocks are left plain", () => {
  const big = "const a = 1\n".repeat(MAX_HIGHLIGHT_CHARS)
  assert.deepEqual(highlightCode(big, "js"), [{ text: big, scope: null }])
  assert.deepEqual(highlightCode("", "js"), [{ text: "", scope: null }])
})

test("nested spans without a colour of their own take the parent's", () => {
  const spans = parseHighlightHtml('a <span class="hljs-string">x<span class="hljs-subst">y</span>z</span> b')
  assert.deepEqual(spans, [
    { text: "a ", scope: null },
    { text: "xyz", scope: "string" },
    { text: " b", scope: null },
  ])
})

test("comments are their own scope", () => {
  const spans = highlightCode("// note\nlet a = 1", "js")
  assert.equal(spans[0]?.scope, "comment")
})
