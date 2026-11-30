import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import * as Crypto from "expo-crypto"
import { useApi } from "@/lib/auth"
import type { ChatDetail, Message } from "@/lib/types"

export const chatsKey = ["chats"] as const
export const chatKey = (chatId: string) => ["chat", chatId] as const

export function useChats() {
  const api = useApi()
  return useQuery({
    queryKey: chatsKey,
    queryFn: () => api.listChats(),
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
  })
}

/**
 * Sends a follow-up prompt. Adds the user bubble and an empty assistant bubble
 * straight away (same ids the server will persist), then marks the assistant
 * message active so useAgentStream starts following it.
 */
export function useSendMessage(chatId: string) {
  const api = useApi()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (text: string) => {
      const chat = queryClient.getQueryData<ChatDetail>(chatKey(chatId))
      if (!chat) throw new Error("Chat not loaded")
      if (!chat.model) throw new Error("This chat has no model set. Pick one on the web app first.")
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
          c
            ? { ...c, messages: c.messages.filter((m) => m.id !== userMessageId && m.id !== assistantMessageId) }
            : c
        )
        throw err
      }
    },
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
