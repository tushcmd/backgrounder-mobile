import type { QueryClient } from "@tanstack/react-query"
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import * as Crypto from "expo-crypto"
import type { ApiClient } from "@/lib/api"
import { useApi } from "@/lib/auth"
import type { ChatDetail, CreateChatBody, Message, ScheduledJob, UserSettings } from "@/lib/types"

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
    // Chats change on the web and from schedules too, so keep the list fresh:
    // quickly while an agent is running, slowly otherwise. (Pauses in the background.)
    refetchInterval: (q) => (q.state.data?.some((c) => c.activeAssistantMessageId) ? 5_000 : 30_000),
    select: (chats) =>
      chats
        .filter((c) => !c.archived)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastActiveAt - a.lastActiveAt),
  })
}

export function useChat(chatId: string) {
  const api = useApi()
  return useQuery({
    queryKey: chatKey(chatId),
    queryFn: () => api.getChat(chatId),
    // While idle, check for turns started elsewhere (web, schedules); once one is
    // running, the live stream takes over and polling stops.
    refetchInterval: (q) => (q.state.data?.activeAssistantMessageId ? false : 8_000),
  })
}

/**
 * Sends a prompt to a chat that's in the cache. Adds the user bubble and an
 * empty assistant bubble straight away (same ids the server will persist),
 * then marks the assistant message active so useAgentStream follows it.
 */
async function sendPrompt(api: ApiClient, queryClient: QueryClient, chatId: string, text: string) {
  const chat = queryClient.getQueryData<ChatDetail>(chatKey(chatId))
  if (!chat) throw new Error("Chat not loaded")
  if (!chat.model) throw new Error("This chat has no model set. Pick one on the web app first.")
  // Drop any in-flight poll so it can't overwrite the optimistic bubbles below.
  await queryClient.cancelQueries({ queryKey: chatKey(chatId) })
  const userMessageId = Crypto.randomUUID()
  const assistantMessageId = Crypto.randomUUID()
  const timestamp = Date.now()

  const optimistic: Message[] = [
    { id: userMessageId, role: "user", content: text, timestamp },
    { id: assistantMessageId, role: "assistant", content: "", timestamp: timestamp + 1 },
  ]
  queryClient.setQueryData<ChatDetail>(chatKey(chatId), (c) =>
    c ? { ...c, messages: [...c.messages, ...optimistic] } : c
  )

  try {
    const res = await api.sendMessage(chatId, {
      message: text,
      agent: chat.agent,
      model: chat.model,
      userMessageId,
      assistantMessageId,
      timestamp,
    })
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
    mutationFn: (text: string) => sendPrompt(api, queryClient, chatId, text),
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

/** Creates a chat, seeds the cache with it and sends the first prompt. Resolves to the chat id. */
export function useCreateChat() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ body, prompt }: { body: CreateChatBody; prompt: string }) => {
      const chat = await api.createChat(body)
      queryClient.setQueryData<ChatDetail>(chatKey(chat.id), { ...chat, messages: [] })
      await sendPrompt(api, queryClient, chat.id, prompt)
      return chat.id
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
