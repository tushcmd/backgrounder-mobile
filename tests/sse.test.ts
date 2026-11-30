/// <reference types="node" />
import assert from "node:assert/strict"
import { test } from "node:test"
import { createSSEParser, type SSEEvent } from "../src/lib/sse"

function parseAll(chunks: string[]): SSEEvent[] {
  const events: SSEEvent[] = []
  const parser = createSSEParser((e) => events.push(e))
  for (const c of chunks) parser.feed(c)
  return events
}

test("parses named events", () => {
  const events = parseAll(['event: update\ndata: {"cursor":1}\n\n'])
  assert.deepEqual(events, [{ event: "update", data: '{"cursor":1}' }])
})

test("handles events split at any point", () => {
  const full = 'event: update\ndata: {"a":1}\n\nevent: complete\ndata: {"b":2}\n\n'
  for (let i = 1; i < full.length; i++) {
    const events = parseAll([full.slice(0, i), full.slice(i)])
    assert.equal(events.length, 2, `split at ${i}`)
    assert.equal(events[1].event, "complete")
  }
})

test("handles CRLF, including a CR/LF split across chunks", () => {
  const events = parseAll(["event: phase\r", '\ndata: {"phase":"pushing"}\r\n\r\n'])
  assert.deepEqual(events, [{ event: "phase", data: '{"phase":"pushing"}' }])
})

test("joins multi-line data and ignores comments", () => {
  const events = parseAll([": keepalive\n", "data: line1\ndata: line2\n\n"])
  assert.deepEqual(events, [{ event: "message", data: "line1\nline2" }])
})

test("does not dispatch an unfinished event", () => {
  const events = parseAll(["event: update\ndata: {}\n"])
  assert.equal(events.length, 0)
})
