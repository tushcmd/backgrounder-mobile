// Adapted from jamesmurdza/background-agents (Apache-2.0).
// Copyright 2026 James Murdza and Daytona Platforms Inc. Modified by Muturi David.
// Shapes returned by the background-agents web API (packages/web/app/api).
// Mirrors packages/common/src/types.ts and the route response types; that
// package isn't published, so keep these in sync by hand.

export interface ToolCall {
  tool: string
  summary: string
  fullSummary?: string
  filePath?: string
  filePaths?: string[]
  output?: string
}

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_calls"; toolCalls: ToolCall[] }

export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: number
  messageType?: string | null
  isError?: boolean
  toolCalls?: ToolCall[] | null
  contentBlocks?: ContentBlock[] | null
  agent?: string | null
  model?: string | null
  /** Paths in the sandbox of files attached to a user message (just the names until the server answers). */
  uploadedFiles?: string[]
}

/** GET /api/chats → { chats: ChatSummary[] } */
export interface ChatSummary {
  id: string
  repo: string
  baseBranch: string
  branch: string | null
  backgroundSessionId: string | null
  activeAssistantMessageId: string | null
  agent: string
  model: string | null
  displayName: string | null
  status: string
  archived: boolean
  pinned: boolean
  createdAt: number
  updatedAt: number
  lastActiveAt: number
  messageCount: number
  sandboxId?: string | null
  parentChatId?: string | null
  shareId?: string | null
  planModeEnabled?: boolean
  uncommittedFilesCount?: number
  hasCommits?: boolean
  scheduledJobRun?: {
    jobId: string
    jobName: string
    triggerType: "interval" | "incoming"
    status: RunStatus
    startedAt: number
    completedAt: number | null
    prUrl: string | null
    prNumber: number | null
    error: string | null
  } | null
}

/** GET /api/chats/:chatId → chat fields plus its messages */
export interface ChatDetail extends ChatSummary {
  messages: Message[]
}

/** POST /api/chats/:chatId/messages request body */
export interface SendMessagePayload {
  message: string
  agent: string
  model: string
  userMessageId: string
  assistantMessageId: string
  timestamp: number
  planMode?: boolean
}

/** POST /api/chats/:chatId/messages success body */
export interface SendMessageResponse {
  sandboxId: string
  branch: string | null
  previewUrlPattern: string | null
  backgroundSessionId: string
  uploadedFiles: string[]
}

// --- /api/agent/stream server-sent events ---------------------------------

export type AgentStatus = "running" | "completed" | "error"

/** Each update is a full snapshot of the assistant turn, not a delta. */
export interface StreamUpdate {
  status: AgentStatus
  content: string
  toolCalls: ToolCall[]
  contentBlocks: ContentBlock[]
  cursor: number
  sessionId?: string
  error?: string
}

export interface StreamComplete {
  status: AgentStatus
  sessionId?: string
  error?: string
  errorKind?: "crash" | "incomplete"
  cursor: number
  uncommittedFilesCount?: number
  hasCommits?: boolean
}

export type StreamPhase = "cleaning" | "usage" | "pushing" | "checking" | string

// --- New chat ---------------------------------------------------------------

/** repo value for a chat that starts without a GitHub repo. */
export const NEW_REPOSITORY = "__new__"

export interface CreateChatBody {
  repo: string
  baseBranch?: string
  agent?: string
  model?: string
  planModeEnabled?: boolean
  parentChatId?: string
}

export interface GitHubRepo {
  id?: number
  name: string
  full_name: string
  owner: { login: string; avatar_url?: string }
  default_branch: string
  private: boolean
  description?: string | null
}

// --- Scheduled jobs ---------------------------------------------------------

export type RunStatus = "pending" | "running" | "completed" | "error"

export interface ScheduledJobRun {
  id: string
  status: RunStatus
  startedAt: number
  completedAt: number | null
  branch?: string | null
  baseBranch?: string | null
  commitCount?: number
  prUrl: string | null
  prNumber: number | null
  error: string | null
  chatId: string | null
}

export interface ScheduledJob {
  id: string
  name: string
  prompt: string
  repo: string
  baseBranch: string
  agent: string
  model: string | null
  triggerType: "interval" | "incoming"
  intervalMinutes: number
  enabled: boolean
  nextRunAt: number
  autoPR: boolean
  continueFromLastRun: boolean
  consecutiveFailures: number
  createdAt: number
  updatedAt: number
  incomingToken: string | null
  lastRun: ScheduledJobRun | null
}

// --- User -------------------------------------------------------------------

export interface UserSettings {
  defaultAgent: string | null
  defaultModel: string | null
  theme: "light" | "dark" | "system"
  defaultPrDescriptionType: "short" | "long" | "commits" | "none"
  notifyOnAgentFinished: boolean
  notifyOnAgentCommitted: boolean
  /** Run pre-push hooks during autopush; off means autopush uses --no-verify. Off by default. */
  enablePrepushHooks: boolean
  [key: string]: unknown
}

export interface SettingsResponse {
  settings: UserSettings
  credentialFlags: import("./vendor/agents").CredentialFlags
  creditBalanceUsd: number | null
  creditsMode: "balance" | "none"
  availableCreditsUsd: number
}

export interface CreditTransaction {
  id: string
  amountUsd: number
  balanceAfterUsd: number
  type: string
  description: string | null
  createdAt: string
}

export interface SessionUser {
  name?: string | null
  email?: string | null
  image?: string | null
}

// --- Changes ----------------------------------------------------------------

export interface ChangedFile {
  path: string
  status: "added" | "deleted" | "modified" | "renamed"
  additions: number
  deletions: number
  binary: boolean
  lines: string[]
  uncommitted: boolean
}

export interface ChangesResponse {
  baseBranch: string
  files: ChangedFile[]
  truncated: boolean
}

export interface PullRequest {
  url: string
  number: number
  title: string
}

// --- Chat extras -------------------------------------------------------------

export interface ChatPatch {
  displayName?: string
  pinned?: boolean
  archived?: boolean
  agent?: string
  model?: string
  planModeEnabled?: boolean
  baseBranch?: string
  needsSync?: boolean
}

export interface McpAccount {
  connected: boolean
  /** Where to link the account (GitHub App install or OAuth consent). */
  installUrl?: string
  authUrl?: string
}

export interface McpServer {
  id: string
  qualifiedName: string
  displayName: string | null
  status: string
  lastError: string | null
}

export interface Skill {
  id: string
  name: string
  publisher: string
  fullHandle: string
}

/** A skill from the predefined list or the skills registry search. */
export interface SkillResult {
  publisher: string
  name: string
  fullHandle: string
  description?: string
  url: string
  installs?: number
}

export interface ConflictState {
  inRebase: boolean
  inMerge: boolean
  conflictedFiles: string[]
}
