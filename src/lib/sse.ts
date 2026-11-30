// Minimal Server-Sent Events parser (https://html.spec.whatwg.org/#event-stream-interpretation).
// Feed it decoded text chunks as they arrive; it calls onEvent for each
// complete event. Chunks may split lines or events at any byte.

export interface SSEEvent {
  event: string
  data: string
}

export function createSSEParser(onEvent: (event: SSEEvent) => void) {
  let buffer = ""
  let eventName = ""
  let dataLines: string[] = []

  const dispatch = () => {
    if (dataLines.length > 0) {
      onEvent({ event: eventName || "message", data: dataLines.join("\n") })
    }
    eventName = ""
    dataLines = []
  }

  const processLine = (line: string) => {
    if (line === "") return dispatch()
    if (line.startsWith(":")) return // comment
    const colon = line.indexOf(":")
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? "" : line.slice(colon + 1)
    if (value.startsWith(" ")) value = value.slice(1)
    if (field === "event") eventName = value
    else if (field === "data") dataLines.push(value)
    // "id" and "retry" are not used by this server.
  }

  return {
    feed(chunk: string) {
      buffer += chunk
      // A trailing "\r" may be the first half of "\r\n": keep it for the next chunk.
      let start = 0
      for (let i = 0; i < buffer.length; i++) {
        const ch = buffer[i]
        if (ch === "\n" || ch === "\r") {
          if (ch === "\r" && i === buffer.length - 1) break
          processLine(buffer.slice(start, i))
          if (ch === "\r" && buffer[i + 1] === "\n") i++
          start = i + 1
        }
      }
      buffer = buffer.slice(start)
    },
    /** Drop any half-received event (e.g. when the connection closes). */
    reset() {
      buffer = ""
      eventName = ""
      dataLines = []
    },
  }
}
