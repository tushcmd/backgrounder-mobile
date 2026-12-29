import type { Attachment } from "./attachments"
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
  ChatPatch,
  McpAccount,
  McpServer,
  Skill,
  SkillResult,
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

export const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again."

/** Pull a readable sentence out of a server error body (string, JSON text or object). */
function readableError(value: unknown): string {
  if (typeof value === "string") {
    const t = value.trim()
    if (t.startsWith("{") || t.startsWith("[")) {
      try {
        return readableError(JSON.parse(t))
      } catch {}
    }
    // An HTML error page or a very long dump is not something to show.
    return t.startsWith("<") || t.length > 200 ? "" : t
  }
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>
    return readableError(o.error ?? o.message ?? "")
  }
  return ""
}

/** Message for any thrown value: friendly for network failures, never raw JSON. */
export function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.message
  const raw = e instanceof Error ? e.message : String(e)
  if (/network|fetch|java\.|timed? ?out|connect|unable to resolve|socket|offline|ECONN/i.test(raw)) return NETWORK_MESSAGE
  // Native module failures read like "Call to function 'X.y' has been rejected"; nobody can act on that.
  if (/call to function .* has been rejected/i.test(raw)) return "Something went wrong on this device. Please try again."
  return readableError(raw) || "Something went wrong."
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message)
    this.name = "ApiError"
  }
}

/**
 * A multipart file part. The global fetch is expo/fetch, which can't read React
 * Native's `{ uri, name, type }` parts: it wants a Blob or anything with
 * `bytes()`. So we hand it the name and type, and read the file when it asks.
 * expo-file-system is loaded lazily so the pure tests don't need native code.
 */
function filePart(f: Attachment): Blob {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File } = require("expo-file-system") as { File: new (uri: string) => { bytes(): Promise<Uint8Array> } }
  const file = new File(f.uri)
  return { name: f.name, type: f.mimeType, size: f.size ?? 0, bytes: () => file.bytes() } as unknown as Blob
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
    let res: Response
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        // Never let the platform cookie jar override our header.
        credentials: "omit",
        headers: {
          ...this.headers,
          // FormData sets its own Content-Type, with the multipart boundary.
          ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
          ...(init.headers as Record<string, string> | undefined),
        },
      })
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") throw e
      throw new ApiError(0, NETWORK_MESSAGE)
    }
    if (res.status === 401) {
      this.onUnauthorized()
      throw new ApiError(401, "Your session has expired. Sign in again.")
    }
    const text = await res.text()
    const body = text ? safeJson(text) : null
    if (!res.ok) {
      throw new ApiError(res.status, readableError(body) || `Request failed (${res.status})`, body)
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

  /** With files, sends multipart: the JSON as `payload` and each file as `file-<n>`, like the web app. */
  async sendMessage(chatId: string, payload: SendMessagePayload, files: Attachment[] = []): Promise<SendMessageResponse> {
    let body: string | FormData
    if (files.length) {
      const form = new FormData()
      form.append("payload", JSON.stringify(payload))
      files.forEach((f, i) => form.append(`file-${i}`, filePart(f)))
      body = form
    } else {
      body = JSON.stringify(payload)
    }
    try {
      return await this.request<SendMessageResponse>(`/api/chats/${encodeURIComponent(chatId)}/messages`, { method: "POST", body })
    } catch (e) {
      if (e instanceof ApiError && e.status === 413) throw new ApiError(413, "Those files are too large to send. The limit is 4 MB in total.")
      throw e
    }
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

  // --- Chat actions ---

  updateChat(chatId: string, patch: ChatPatch): Promise<unknown> {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}`, { method: "PATCH", body: JSON.stringify(patch) })
  }

  /** A short title for a chat from its first prompt (an LLM on the server, or a truncated prompt). */
  async suggestChatName(prompt: string): Promise<string | null> {
    const { name } = await this.request<{ name?: string | null }>("/api/chat/suggest-name", {
      method: "POST",
      body: JSON.stringify({ prompt }),
    })
    return name?.trim() || null
  }

  /** Also removes branched child chats; the caller cleans up their sandboxes. */
  deleteChat(chatId: string): Promise<{ deletedChatIds: string[]; sandboxIdsToCleanup: string[] }> {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}`, { method: "DELETE" })
  }

  deleteSandbox(sandboxId: string) {
    return this.request("/api/sandbox/delete", { method: "POST", body: JSON.stringify({ sandboxId }) })
  }

  recreateSandbox(chatId: string): Promise<{ sandboxId: string }> {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}/sandbox/recreate`, { method: "POST" })
  }

  shareChat(chatId: string): Promise<{ shareId: string }> {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}/share`, { method: "POST" })
  }

  unshareChat(chatId: string) {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}/share`, { method: "DELETE" })
  }

  async getEnv(chatId: string): Promise<Record<string, string>> {
    const res = await this.request<{ environmentVariables: Record<string, string> }>(
      `/api/chats/${encodeURIComponent(chatId)}/env`
    )
    return res.environmentVariables
  }

  /** Replaces the whole set. */
  setEnv(chatId: string, environmentVariables: Record<string, string>) {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}/env`, {
      method: "PATCH",
      body: JSON.stringify({ environmentVariables }),
    })
  }

  async listMcpServers(chatId: string): Promise<McpServer[]> {
    const { servers } = await this.request<{ servers: McpServer[] }>(`/api/chats/${encodeURIComponent(chatId)}/mcp-servers`)
    return servers
  }

  /** Registers this phone's Expo push token so the server can notify it. */
  async registerPushToken(token: string): Promise<void> {
    await this.request("/api/user/push-subscriptions", { method: "POST", body: JSON.stringify({ kind: "expo", endpoint: token }) })
  }

  async unregisterPushToken(token: string): Promise<void> {
    await this.request("/api/user/push-subscriptions", { method: "DELETE", body: JSON.stringify({ endpoint: token }) })
  }

  /** Whether the user's account is linked to an integration, and where to link it. */
  async mcpAccount(slug: string): Promise<McpAccount> {
    return this.request<McpAccount>(`/api/mcp/connect/${encodeURIComponent(slug)}`)
  }

  unlinkMcpAccount(slug: string) {
    return this.request(`/api/mcp/connect/${encodeURIComponent(slug)}`, { method: "DELETE" })
  }

  /** Attach a linked integration to a chat. 409 means the account isn't linked yet. */
  attachMcpServer(chatId: string, attachPath: string) {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}/mcp-servers/${attachPath}`, { method: "POST" })
  }

  removeMcpServer(chatId: string, serverId: string) {
    return this.request(`/api/chats/${encodeURIComponent(chatId)}/mcp-servers/${encodeURIComponent(serverId)}`, {
      method: "DELETE",
    })
  }

  async listSkills(repo: string): Promise<Skill[]> {
    const { skills } = await this.request<{ skills: Skill[] }>(`/api/skills?repo=${encodeURIComponent(repo)}`)
    return skills
  }

  async predefinedSkills(): Promise<SkillResult[]> {
    const { results } = await this.request<{ results: (Omit<SkillResult, "publisher"> & { id: string })[] }>("/api/skills/predefined")
    return results.map((r) => ({ ...r, publisher: "predefined" }))
  }

  async searchSkills(query: string): Promise<SkillResult[]> {
    const { results } = await this.request<{ results: SkillResult[] }>(`/api/skills/search?q=${encodeURIComponent(query)}`)
    return results
  }

  /** Saves the skill on the repo, then puts it in the chat's sandbox if one exists. */
  async installSkill(repo: string, chatId: string, skill: SkillResult, hasSandbox: boolean): Promise<void> {
    const { publisher, name, fullHandle, url } = skill
    await this.request("/api/skills", { method: "POST", body: JSON.stringify({ repo, skills: [{ publisher, name, fullHandle, url }] }) })
    // No sandbox yet: the skill is saved and installed when the first message creates one.
    if (!hasSandbox) return
    const { results } = await this.request<{ results?: { success: boolean; error?: string }[] }>("/api/skills/install", {
      method: "POST",
      body: JSON.stringify({ chatId }),
    })
    const failed = results?.find((r) => !r.success)
    if (failed) throw new Error(failed.error || "Saved, but couldn't install into the sandbox.")
  }

  removeSkill(id: string, chatId: string) {
    return this.request(`/api/skills/${encodeURIComponent(id)}?chatId=${encodeURIComponent(chatId)}`, { method: "DELETE" })
  }

  // --- Git ---

  sandboxGit<T = unknown>(body: Record<string, unknown>): Promise<T> {
    return this.request<T>("/api/sandbox/git", { method: "POST", body: JSON.stringify(body) })
  }

  compare(body: { owner: string; repo: string; base: string; head: string }): Promise<{ ahead_by: number }> {
    return this.request("/api/github/compare", { method: "POST", body: JSON.stringify(body) })
  }

  squash(body: { owner: string; repo: string; head: string; base: string; sandboxId: string; chatId: string }) {
    return this.request<{ commitsSquashed: number; warning?: string }>("/api/github/squash", {
      method: "POST",
      body: JSON.stringify(body),
    })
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
