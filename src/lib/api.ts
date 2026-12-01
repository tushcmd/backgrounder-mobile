import type {
  ChangesResponse,
  ChatDetail,
  ChatSummary,
  CreateChatBody,
  CreditTransaction,
  GitHubRepo,
  PullRequest,
  ScheduledJob,
  ScheduledJobRun,
  SendMessagePayload,
  SendMessageResponse,
  SessionUser,
  SettingsResponse,
  UserSettings,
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
  // --- New chat ---

  createChat(body: CreateChatBody): Promise<ChatSummary> {
    return this.request("/api/chats", { method: "POST", body: JSON.stringify(body) })
  }

  /** 100 repos per page, most recently updated first. */
  listRepos(page: number): Promise<{ repos: GitHubRepo[]; page: number; hasMore: boolean }> {
    return this.request(`/api/github/repos?page=${page}`)
  }

  listBranches(owner: string, repo: string): Promise<{ branches: { name: string; protected?: boolean }[] }> {
    const q = `owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`
    return this.request(`/api/github/branches?${q}`)
  }

  // --- Account ---

  getSettings(): Promise<SettingsResponse> {
    return this.request("/api/user/settings")
  }

  updateSettings(settings: Partial<UserSettings>): Promise<SettingsResponse> {
    return this.request("/api/user/settings", { method: "PATCH", body: JSON.stringify({ settings }) })
  }

  getCredits(): Promise<{ balanceUsd: number; transactions: CreditTransaction[] }> {
    return this.request("/api/user/credits")
  }

  async getSessionUser(): Promise<SessionUser | null> {
    const session = await this.request<{ user?: SessionUser } | null>("/api/auth/session")
    return session?.user ?? null
  }

  // --- Scheduled jobs ---

  async listJobs(): Promise<ScheduledJob[]> {
    const { jobs } = await this.request<{ jobs: ScheduledJob[] }>("/api/scheduled-jobs")
    return jobs
  }

  getJob(id: string): Promise<ScheduledJob> {
    return this.request(`/api/scheduled-jobs/${encodeURIComponent(id)}`)
  }

  updateJob(id: string, patch: Partial<Pick<ScheduledJob, "enabled" | "name" | "prompt">>): Promise<ScheduledJob> {
    return this.request(`/api/scheduled-jobs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    })
  }

  /** Queues a run; the server's cron starts it shortly after. */
  runJob(id: string): Promise<{ id: string; status: "pending"; startedAt: number }> {
    return this.request(`/api/scheduled-jobs/${encodeURIComponent(id)}/run`, { method: "POST" })
  }

  async listJobRuns(id: string, limit = 30): Promise<ScheduledJobRun[]> {
    const { runs } = await this.request<{ runs: ScheduledJobRun[] }>(
      `/api/scheduled-jobs/${encodeURIComponent(id)}/runs?limit=${limit}`
    )
    return runs
  }

  // --- Changes ---

  /** 409 SANDBOX_STOPPED when the sandbox is asleep, unless autoStart is set. */
  listChanges(sandboxId: string, autoStart = false): Promise<ChangesResponse> {
    return this.request("/api/sandbox/files", {
      method: "POST",
      body: JSON.stringify({ sandboxId, action: "list-changes", ...(autoStart ? { autoStart: true } : {}) }),
    })
  }

  /** The server writes the title (and body) with an LLM, so this takes a few seconds. */
  createPullRequest(body: {
    owner: string
    repo: string
    head: string
    base: string
    chatId?: string
    descriptionType?: UserSettings["defaultPrDescriptionType"]
  }): Promise<PullRequest> {
    return this.request("/api/github/pr", { method: "POST", body: JSON.stringify(body) })
  }
}


function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
