import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { AppState } from "react-native"
import { runAgentStream } from "@/lib/agentStream"
import { type ApiClient, describeError } from "@/lib/api"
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
  // Tagged with the message it belongs to, so a new run starts from a clean slate
  // without resetting state inside the effect.
  const [state, setState] = useState<AgentStreamState & { forId: string | null }>({ phase: null, error: null, forId: null })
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
      onPhase: (phase) => setState((s) => ({ forId: assistantMessageId, error: null, ...(s.forId === assistantMessageId ? s : {}), phase })),
      onComplete: (complete) => {
        setState({ forId: assistantMessageId, phase: null, error: complete.status === "error" ? describeError(complete.error ?? "Agent failed") : null })
        // The server has now persisted the turn and cleared activeAssistantMessageId.
        void queryClient.invalidateQueries({ queryKey: chatKey(chatId) })
        void queryClient.invalidateQueries({ queryKey: chatsKey })
      },
      onFatal: (error) => {
        setState({ forId: assistantMessageId, phase: null, error: describeError(error) })
        void queryClient.invalidateQueries({ queryKey: chatKey(chatId) })
      },
    })

    return () => controller.abort()
  }, [api, chatId, assistantMessageId, foregroundTick, queryClient])

  // A newer run hides the previous run's phase/error; once a run ends (id → null)
  // its final error stays visible.
  if (assistantMessageId && state.forId !== assistantMessageId) return { phase: null, error: null }
  return { phase: state.phase, error: state.error }
}
