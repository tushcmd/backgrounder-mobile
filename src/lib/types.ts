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
