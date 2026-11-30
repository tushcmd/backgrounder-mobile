import type {
  ChatDetail,
  ChatSummary,
  SendMessagePayload,
  SendMessageResponse,
} from "./types"

// The server authenticates with a NextAuth JWT session cookie. We get that
// JWT from the same deep-link flow the desktop app uses and send it as a
// Cookie header. NextAuth prefixes the cookie name with __Secure- on https.
// (A Bearer-token option on the server would be cleaner; see README.)
export function sessionCookieName(baseUrl: string): string {
  return baseUrl.startsWith("https://")
    ? "__Secure-next-auth.session-token"
    : "next-auth.session-token"
}

export function authHeaders(baseUrl: string, token: string): Record<string, string> {
  return { Cookie: `${sessionCookieName(baseUrl)}=${token}` }
}

export function normalizeServerUrl(input: string): string {
  let url = input.trim().replace(/\/+$/, "")
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`
  return url
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = "ApiError"
  }
}

export class ApiClient {
  constructor(
    readonly baseUrl: string,
    private readonly token: string,
    private readonly onUnauthorized: () => void
  ) {}

  get headers(): Record<string, string> {
    return authHeaders(this.baseUrl, this.token)
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      // Never let the platform cookie jar override our header.
      credentials: "omit",
      headers: {
        ...this.headers,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
    })
    if (res.status === 401) {
      this.onUnauthorized()
      throw new ApiError(401, "Your session has expired. Sign in again.")
    }
    const text = await res.text()
    const body = text ? safeJson(text) : null
    if (!res.ok) {
      const serverMessage =
        body && typeof body === "object" && "error" in body ? String((body as { error: unknown }).error) : ""
      throw new ApiError(res.status, serverMessage || `Request failed (${res.status})`)
    }
    return body as T
  }

  async listChats(): Promise<ChatSummary[]> {
    const { chats } = await this.request<{ chats: ChatSummary[] }>("/api/chats")
    return chats
  }

  getChat(chatId: string): Promise<ChatDetail> {
    return this.request<ChatDetail>(`/api/chats/${encodeURIComponent(chatId)}`)
  }

  sendMessage(chatId: string, payload: SendMessagePayload): Promise<SendMessageResponse> {
    return this.request<SendMessageResponse>(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  stopAgent(body: { chatId: string; backgroundSessionId: string; assistantMessageId: string }) {
    return this.request<unknown>("/api/agent/stop", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
