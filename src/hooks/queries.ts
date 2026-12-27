import type { Attachment } from "@/lib/attachments"
import type { QueryClient } from "@tanstack/react-query"
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import * as Crypto from "expo-crypto"
import type { ApiClient } from "@/lib/api"
import { useApi } from "@/lib/auth"
import { sortChats } from "@/lib/chat-tree"
import type { ChatDetail, ChatPatch, ChatSummary, CreateChatBody, Message, ScheduledJob, UserSettings } from "@/lib/types"

export const chatsKey = ["chats"] as const
export const chatKey = (chatId: string) => ["chat", chatId] as const
export const settingsKey = ["settings"] as const
export const jobsKey = ["jobs"] as const
export const jobKey = (id: string) => ["job", id] as const
export const jobRunsKey = (id: string) => ["job", id, "runs"] as const
export const changesKey = (sandboxId: string) => ["changes", sandboxId] as const

// --- Chats ----------------------------------------------------------------------

export function useChats() {
  const api = useApi()
  return useQuery({
    queryKey: chatsKey,
    queryFn: () => api.listChats(),
    // Archived chats stay in: the sidebar filter decides what to show.
    select: sortChats,
  })
}

export function useChat(chatId: string) {
  const api = useApi()
  return useQuery({
    queryKey: chatKey(chatId),
    queryFn: () => api.getChat(chatId),
  })
}

/**
 * Sends a prompt to a chat that's in the cache. Adds the user bubble and an
 * empty assistant bubble straight away (same ids the server will persist),
 * then marks the assistant message active so useAgentStream follows it.
 */
async function sendPrompt(api: ApiClient, queryClient: QueryClient, chatId: string, text: string, files: Attachment[] = []) {
  const chat = queryClient.getQueryData<ChatDetail>(chatKey(chatId))
  if (!chat) throw new Error("Chat not loaded")
  if (!chat.model) throw new Error("This chat has no model set. Pick a model first.")
  // Drop any in-flight poll so it can't overwrite the optimistic bubbles below.
  await queryClient.cancelQueries({ queryKey: chatKey(chatId) })
  const userMessageId = Crypto.randomUUID()
  const assistantMessageId = Crypto.randomUUID()
  const timestamp = Date.now()

  const optimistic: Message[] = [
    { id: userMessageId, role: "user", content: text, timestamp, uploadedFiles: files.length ? files.map((f) => f.name) : undefined },
    { id: assistantMessageId, role: "assistant", content: "", timestamp: timestamp + 1 },
  ]
  queryClient.setQueryData<ChatDetail>(chatKey(chatId), (c) =>
    c ? { ...c, messages: [...c.messages, ...optimistic] } : c
  )

  try {
    const res = await api.sendMessage(
      chatId,
      {
        message: text,
        agent: chat.agent,
        model: chat.model,
        userMessageId,
        assistantMessageId,
        timestamp,
        planMode: chat.planModeEnabled || undefined,
      },
      files
    )
    queryClient.setQueryData<ChatDetail>(chatKey(chatId), (c) =>
      c
        ? {
            ...c,
            activeAssistantMessageId: assistantMessageId,
            backgroundSessionId: res.backgroundSessionId,
            branch: res.branch ?? c.branch,
          }
        : c
    )
    return res
  } catch (err) {
    // Roll back the optimistic bubbles (e.g. 409 "Chat is busy").
    queryClient.setQueryData<ChatDetail>(chatKey(chatId), (c) =>
      c ? { ...c, messages: c.messages.filter((m) => m.id !== userMessageId && m.id !== assistantMessageId) } : c
    )
    throw err
  }
}

export function useSendMessage(chatId: string) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ text, files }: { text: string; files?: Attachment[] }) => sendPrompt(api, queryClient, chatId, text, files),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chatsKey }),
  })
}

export function useStopAgent(chatId: string) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const chat = queryClient.getQueryData<ChatDetail>(chatKey(chatId))
      if (!chat?.activeAssistantMessageId || !chat.backgroundSessionId) return
      await api.stopAgent({
        chatId,
        backgroundSessionId: chat.backgroundSessionId,
        assistantMessageId: chat.activeAssistantMessageId,
      })
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chatKey(chatId) }),
  })
}

/**
 * Gives a new chat a title from its first prompt, like the web app: the server
 * suggests one, we save it as the chat's displayName. A nice-to-have, so any
 * failure is ignored and the chat just stays untitled.
 */
async function nameChat(api: ApiClient, queryClient: QueryClient, chatId: string, prompt: string) {
  try {
    const name = await api.suggestChatName(prompt)
    if (!name) return
    await api.updateChat(chatId, { displayName: name })
    queryClient.setQueryData<ChatSummary[]>(chatsKey, (list) => list?.map((c) => (c.id === chatId ? { ...c, displayName: name } : c)))
    queryClient.setQueryData<ChatDetail>(chatKey(chatId), (c) => (c ? { ...c, displayName: name } : c))
  } catch {
    // ignore
  }
}

/** Creates a chat, seeds the cache with it and sends the first prompt. Resolves to the chat id. */
export function useCreateChat() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ body, prompt, files }: { body: CreateChatBody; prompt: string; files?: Attachment[] }) => {
      const chat = await api.createChat(body)
      queryClient.setQueryData<ChatDetail>(chatKey(chat.id), { ...chat, messages: [] })
      await sendPrompt(api, queryClient, chat.id, prompt, files)
      // A file-only first message is named after its files, like the web app.
      const titlePrompt = prompt || files?.map((f) => f.name).join(", ")
      if (titlePrompt) void nameChat(api, queryClient, chat.id, titlePrompt)
      return chat.id
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chatsKey }),
  })
}

// --- Chat actions ---------------------------------------------------------------

/** Optimistic PATCH of a chat, applied to both the list and the open chat. */
export function useUpdateChat() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ChatPatch }) => api.updateChat(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: chatKey(id) })
      await queryClient.cancelQueries({ queryKey: chatsKey })
      queryClient.setQueryData<ChatSummary[]>(chatsKey, (list) => list?.map((c) => (c.id === id ? { ...c, ...patch } : c)))
      queryClient.setQueryData<ChatDetail>(chatKey(id), (c) => (c ? { ...c, ...patch } : c))
    },
    onSettled: (_d, _e, { id }) => {
      void queryClient.invalidateQueries({ queryKey: chatsKey })
      void queryClient.invalidateQueries({ queryKey: chatKey(id) })
    },
  })
}

export function useDeleteChat() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.deleteChat(id)
      // Best effort, like the web app: a leftover sandbox expires by itself.
      for (const sandboxId of res.sandboxIdsToCleanup) void api.deleteSandbox(sandboxId).catch(() => {})
      return res.deletedChatIds
    },
    onSuccess: (ids) => {
      queryClient.setQueryData<ChatSummary[]>(chatsKey, (list) => list?.filter((c) => !ids.includes(c.id)))
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chatsKey }),
  })
}

/** A new chat that starts from this chat's branch and inherits its history. */
export function useBranchChat() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (source: ChatSummary) => {
      if (source.branch) {
        const [owner, repo] = source.repo.split("/")
        const { branches } = await api.listBranches(owner, repo)
        if (!branches.some((b) => b.name === source.branch)) {
          throw new Error(`${source.branch} isn't on GitHub yet. Branch again once the agent has committed and pushed.`)
        }
      }
      return api.createChat({
        repo: source.repo,
        baseBranch: source.branch || source.baseBranch,
        parentChatId: source.id,
        agent: source.agent,
        model: source.model ?? undefined,
      })
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chatsKey }),
  })
}

// --- New chat pickers ------------------------------------------------------------

export function useRepos(enabled: boolean) {
  const api = useApi()
  return useInfiniteQuery({
    queryKey: ["repos"],
    queryFn: ({ pageParam }) => api.listRepos(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled,
    staleTime: 5 * 60_000,
  })
}

export function useBranches(repo: string | null) {
  const api = useApi()
  const [owner, name] = repo?.split("/") ?? []
  return useQuery({
    queryKey: ["branches", repo],
    queryFn: async () => (await api.listBranches(owner, name)).branches,
    enabled: !!owner && !!name,
    staleTime: 60_000,
  })
}

// --- Settings & account -------------------------------------------------------------

export function useSettings() {
  const api = useApi()
  return useQuery({ queryKey: settingsKey, queryFn: () => api.getSettings(), staleTime: 60_000 })
}

export function useUpdateSettings() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (settings: Partial<UserSettings>) => api.updateSettings(settings),
    onSuccess: (data) => queryClient.setQueryData(settingsKey, data),
  })
}

export function useCredits() {
  const api = useApi()
  return useQuery({ queryKey: ["credits"], queryFn: () => api.getCredits() })
}

export function useSessionUser() {
  const api = useApi()
  return useQuery({ queryKey: ["session-user"], queryFn: () => api.getSessionUser(), staleTime: 10 * 60_000 })
}

// --- Scheduled jobs ------------------------------------------------------------------

const isActive = (status?: string) => status === "pending" || status === "running"

export function useJobs() {
  const api = useApi()
  return useQuery({
    queryKey: jobsKey,
    queryFn: () => api.listJobs(),
    // Keep a queued/running job's badge fresh.
    refetchInterval: (q) => (q.state.data?.some((j) => isActive(j.lastRun?.status)) ? 5_000 : false),
  })
}

export function useJob(id: string) {
  const api = useApi()
  return useQuery({ queryKey: jobKey(id), queryFn: () => api.getJob(id) })
}

export function useJobRuns(id: string) {
  const api = useApi()
  return useQuery({
    queryKey: jobRunsKey(id),
    queryFn: () => api.listJobRuns(id),
    refetchInterval: (q) => (q.state.data?.some((r) => isActive(r.status)) ? 5_000 : false),
  })
}

export function useToggleJob() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.updateJob(id, { enabled }),
    onMutate: ({ id, enabled }) => {
      const patch = (j: ScheduledJob) => (j.id === id ? { ...j, enabled } : j)
      queryClient.setQueryData<ScheduledJob[]>(jobsKey, (jobs) => jobs?.map(patch))
      queryClient.setQueryData<ScheduledJob>(jobKey(id), (j) => (j ? patch(j) : j))
    },
    onSettled: (_d, _e, { id }) => {
      void queryClient.invalidateQueries({ queryKey: jobsKey })
      void queryClient.invalidateQueries({ queryKey: jobKey(id) })
    },
  })
}

export function useRunJob() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.runJob(id),
    onSettled: (_d, _e, id) => {
      void queryClient.invalidateQueries({ queryKey: jobRunsKey(id) })
      void queryClient.invalidateQueries({ queryKey: jobsKey })
    },
  })
}

// --- Changes ----------------------------------------------------------------------------

export function useChanges(sandboxId: string | null | undefined, autoStart: boolean) {
  const api = useApi()
  return useQuery({
    queryKey: [...changesKey(sandboxId ?? ""), autoStart],
    queryFn: () => api.listChanges(sandboxId!, autoStart),
    enabled: !!sandboxId,
    retry: false,
  })
}

export function useCreatePullRequest() {
  const api = useApi()
  return useMutation({ mutationFn: api.createPullRequest.bind(api) })
}
