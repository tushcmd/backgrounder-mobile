/// <reference types="node" />
import assert from "node:assert/strict"
import { test } from "node:test"
import { backoffMs, runAgentStream, type AgentStreamOptions } from "../src/lib/agentStream"

type Script = { status?: number; events?: string[]; throws?: Error }

function sse(event: string, data: object): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
}

/** Fake fetch: each call plays the next scripted response. */
function fakeFetch(scripts: Script[]) {
  const urls: string[] = []
  const headers: Record<string, string>[] = []
  const impl = (async (url: string, init?: RequestInit) => {
    urls.push(url)
    headers.push(init?.headers as Record<string, string>)
    const script = scripts.shift()
    if (!script) throw new Error("unexpected extra request")
    if (script.throws) throw script.throws
    const encoder = new TextEncoder()
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of script.events ?? []) controller.enqueue(encoder.encode(chunk))
        controller.close()
      },
    })
    return new Response(body, { status: script.status ?? 200 })
  }) as unknown as typeof fetch
  return { impl, urls, headers }
}

function baseOptions(over: Partial<AgentStreamOptions>) {
  const log: string[] = []
  const opts: AgentStreamOptions = {
    baseUrl: "https://example.test",
    headers: { Cookie: "__Secure-next-auth.session-token=jwt" },
    chatId: "chat1",
    assistantMessageId: "msg1",
    sleep: async () => {},
    onUpdate: (u) => log.push(`update:${u.cursor}:${u.content}`),
    onPhase: (p) => log.push(`phase:${p}`),
    onComplete: (c) => log.push(`complete:${c.status}`),
    onFatal: (e) => log.push(`fatal:${e.message}`),
    ...over,
  }
  return { opts, log }
}

const update = (cursor: number, content: string) =>
  sse("update", { status: "running", content, toolCalls: [], contentBlocks: [], cursor })

test("delivers updates and stops on complete", async () => {
  const f = fakeFetch([
    { events: [sse("heartbeat", { cursor: 0 }), update(1, "Hel"), update(2, "Hello"), sse("phase", { phase: "pushing" }), sse("complete", { status: "completed", cursor: 2 })] },
  ])
  const { opts, log } = baseOptions({ fetchImpl: f.impl })
  await runAgentStream(opts)
  assert.deepEqual(log, ["update:1:Hel", "update:2:Hello", "phase:pushing", "complete:completed"])
  assert.equal(f.urls.length, 1)
  assert.match(f.urls[0], /\/api\/agent\/stream\?chatId=chat1&assistantMessageId=msg1$/)
  assert.equal(f.headers[0].Cookie, "__Secure-next-auth.session-token=jwt")
  assert.equal(f.headers[0].Accept, "text/event-stream")
})

test("reconnects from the last cursor after the server's self-close", async () => {
  const f = fakeFetch([
    { events: [update(1, "a"), update(2, "ab")] }, // closes with no "complete"
    { events: [update(3, "abc"), sse("complete", { status: "completed", cursor: 3 })] },
  ])
  const { opts, log } = baseOptions({ fetchImpl: f.impl })
  await runAgentStream(opts)
  assert.equal(f.urls.length, 2)
  assert.match(f.urls[1], /cursor=2$/)
  assert.deepEqual(log.at(-1), "complete:completed")
})

test("gives up immediately on 401", async () => {
  const f = fakeFetch([{ status: 401, events: ['{"error":"Unauthorized"}'] }])
  const { opts, log } = baseOptions({ fetchImpl: f.impl })
  await runAgentStream(opts)
  assert.equal(f.urls.length, 1)
  assert.match(log[0], /^fatal:/)
})

test("retries network errors with backoff, then gives up", async () => {
  const waits: number[] = []
  const f = fakeFetch(Array.from({ length: 3 }, () => ({ throws: new Error("offline") })))
  const { opts, log } = baseOptions({
    fetchImpl: f.impl,
    maxConsecutiveFailures: 3,
    sleep: async (ms) => void waits.push(ms),
  })
  await runAgentStream(opts)
  assert.equal(f.urls.length, 3)
  assert.deepEqual(waits, [1000, 2000])
  assert.deepEqual(log, ["fatal:offline"])
})

test("retries a 500 and recovers", async () => {
  const f = fakeFetch([
    { status: 500, events: ["boom"] },
    { events: [update(1, "ok"), sse("complete", { status: "completed", cursor: 1 })] },
  ])
  const { opts, log } = baseOptions({ fetchImpl: f.impl })
  await runAgentStream(opts)
  assert.deepEqual(log, ["update:1:ok", "complete:completed"])
})

test("stops when aborted", async () => {
  const controller = new AbortController()
  controller.abort()
  const f = fakeFetch([])
  const { opts, log } = baseOptions({ fetchImpl: f.impl, signal: controller.signal })
  await runAgentStream(opts)
  assert.equal(f.urls.length, 0)
  assert.deepEqual(log, [])
})

test("backoff is capped at 10s", () => {
  assert.equal(backoffMs(1), 1000)
  assert.equal(backoffMs(4), 8000)
  assert.equal(backoffMs(10), 10_000)
})
