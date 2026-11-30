import { createSSEParser } from "./sse"
import type { StreamComplete, StreamPhase, StreamUpdate } from "./types"

// Follows one assistant turn over GET /api/agent/stream.
//
// The server closes the connection itself after ~4 minutes (Vercel function
// limit) while the agent keeps running, so ending without a "complete" event
// is normal: reconnect with the last cursor. Updates are full snapshots, so a
// replayed update is harmless.

export interface AgentStreamOptions {
  baseUrl: string
  headers: Record<string, string>
  chatId: string
  assistantMessageId: string
  startCursor?: number
  signal?: AbortSignal
  onUpdate: (update: StreamUpdate) => void
  onPhase?: (phase: StreamPhase) => void
  onComplete: (complete: StreamComplete) => void
  /** Called once when the stream gives up (auth/not found, or too many failures). */
  onFatal: (error: Error) => void
  /** Injected for tests; defaults to global fetch (expo/fetch on native). */
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  maxConsecutiveFailures?: number
}

export class StreamHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = "StreamHttpError"
  }
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function backoffMs(failures: number): number {
  return Math.min(1000 * 2 ** Math.max(0, failures - 1), 10_000)
}

export async function runAgentStream(opts: AgentStreamOptions): Promise<void> {
  const fetchImpl = opts.fetchImpl ?? fetch
  const sleep = opts.sleep ?? defaultSleep
  const maxFailures = opts.maxConsecutiveFailures ?? 8
  let cursor = opts.startCursor ?? 0
  let failures = 0

  while (!opts.signal?.aborted) {
    let completed = false
    let progressed = false

    try {
      const params = new URLSearchParams({
        chatId: opts.chatId,
        assistantMessageId: opts.assistantMessageId,
      })
      if (cursor > 0) params.set("cursor", String(cursor))

      const res = await fetchImpl(`${opts.baseUrl}/api/agent/stream?${params}`, {
        headers: { ...opts.headers, Accept: "text/event-stream" },
        credentials: "omit",
        signal: opts.signal,
      })

      if (!res.ok) {
        const text = await res.text().catch(() => "")
        throw new StreamHttpError(res.status, text || `Stream request failed (${res.status})`)
      }
      if (!res.body) throw new Error("Stream response has no body")

      let serverError: string | null = null
      const parser = createSSEParser(({ event, data }) => {
        let payload: any
        try {
          payload = JSON.parse(data)
        } catch {
          return
        }
        if (typeof payload?.cursor === "number" && payload.cursor > cursor) {
          cursor = payload.cursor
        }
        switch (event) {
          case "update":
            progressed = true
            opts.onUpdate(payload as StreamUpdate)
            break
          case "phase":
            progressed = true
            opts.onPhase?.(payload.phase)
            break
          case "complete":
            completed = true
            opts.onComplete(payload as StreamComplete)
            break
          case "error":
            serverError = String(payload.error ?? "Stream error")
            break
          // "heartbeat" only keeps the connection open
        }
      })

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      while (!completed) {
        const { done, value } = await reader.read()
        if (done) break
        parser.feed(decoder.decode(value, { stream: true }))
      }
      if (completed) {
        reader.cancel().catch(() => {})
        return
      }
      parser.reset()
      if (serverError) throw new Error(serverError)
      // Clean close with no "complete": the server's planned self-close.
      failures = 0
    } catch (err) {
      if (opts.signal?.aborted) return
      if (completed) return
      const error = err instanceof Error ? err : new Error(String(err))
      // Auth and missing-chat errors won't fix themselves.
      if (error instanceof StreamHttpError && error.status >= 400 && error.status < 500 && error.status !== 429) {
        opts.onFatal(error)
        return
      }
      failures = progressed ? 1 : failures + 1
      if (failures >= maxFailures) {
        opts.onFatal(error)
        return
      }
      await sleep(backoffMs(failures))
      continue
    }

    await sleep(250)
  }
}
