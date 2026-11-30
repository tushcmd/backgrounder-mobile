import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { AppState } from "react-native"
import { runAgentStream } from "@/lib/agentStream"
import type { ApiClient } from "@/lib/api"
import type { ChatDetail, StreamPhase } from "@/lib/types"
import { chatKey, chatsKey } from "./queries"

export interface AgentStreamState {
  phase: StreamPhase | null
  error: string | null
}

/**
 * Follows the chat's running assistant turn (if any) and writes each snapshot
 * into the cached chat, so the message list re-renders live. Reconnects when
 * the app returns to the foreground, since iOS/Android drop the connection
 * while backgrounded.
 */
export function useAgentStream(api: ApiClient, chatId: string, assistantMessageId: string | null) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AgentStreamState>({ phase: null, error: null })
  const [foregroundTick, setForegroundTick] = useState(0)
  const cursorRef = useRef(0)

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") setForegroundTick((n) => n + 1)
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    cursorRef.current = 0
  }, [assistantMessageId])

  useEffect(() => {
    if (!assistantMessageId) return
    const controller = new AbortController()
    setState({ phase: null, error: null })

    void runAgentStream({
      baseUrl: api.baseUrl,
      headers: api.headers,
      chatId,
      assistantMessageId,
      startCursor: cursorRef.current,
      signal: controller.signal,
      onUpdate: (update) => {
        cursorRef.current = update.cursor
        queryClient.setQueryData<ChatDetail>(chatKey(chatId), (chat) => {
          if (!chat) return chat
          return {
            ...chat,
            messages: chat.messages.map((m) =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    content: update.content,
                    toolCalls: update.toolCalls,
                    contentBlocks: update.contentBlocks,
                    isError: update.status === "error",
                  }
                : m
            ),
          }
        })
      },
      onPhase: (phase) => setState((s) => ({ ...s, phase })),
      onComplete: (complete) => {
        setState({ phase: null, error: complete.status === "error" ? complete.error ?? "Agent failed" : null })
        // The server has now persisted the turn and cleared activeAssistantMessageId.
        void queryClient.invalidateQueries({ queryKey: chatKey(chatId) })
        void queryClient.invalidateQueries({ queryKey: chatsKey })
      },
      onFatal: (error) => {
        setState({ phase: null, error: error.message })
        void queryClient.invalidateQueries({ queryKey: chatKey(chatId) })
      },
    })

    return () => controller.abort()
  }, [api, chatId, assistantMessageId, foregroundTick, queryClient])

  return state
}
