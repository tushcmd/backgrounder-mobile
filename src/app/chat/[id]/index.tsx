import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocalSearchParams } from "expo-router"
import { useEffect, useMemo, useState } from "react"
import { ActivityIndicator, FlatList, Linking, View } from "react-native"
import { Alert } from "@/lib/alert"
import { CommandsSheet, type GitCommand } from "@/components/CommandsSheet"
import { Chip, Composer } from "@/components/Composer"
import { GitDialog } from "@/components/GitDialog"
import { McpChip } from "@/components/McpSheet"
import { MessageView } from "@/components/MessageView"
import { Button } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import { Shell } from "@/components/Shell"
import { SignedIn } from "@/components/signed-in"
import { chatKey, useChat, useSendMessage, useStopAgent, useUpdateChat } from "@/hooks/queries"
import { setActiveChat } from "@/lib/activeChat"
import { useAttachments } from "@/hooks/useAttachments"
import { useAgentStream } from "@/hooks/useAgentStream"
import { useApi } from "@/lib/auth"
import { phaseLabel } from "@/lib/format"
import { checkConflict, gitAction, NO_CONFLICT } from "@/lib/git"
import { success, warn } from "@/lib/haptics"
import { NEW_REPOSITORY, type ConflictState } from "@/lib/types"
import { cn } from "@/lib/utils"
import { MessagesSkeleton } from "@/components/skeletons"

export default function ChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  // So a push for the chat on screen doesn't pop up as a banner over it.
  useEffect(() => {
    setActiveChat(id)
    return () => setActiveChat(null)
  }, [id])
  return (
    <SignedIn>
      {/* Keyed so a draft never carries over to another chat. */}
      <ChatScreen key={id} id={id} />
    </SignedIn>
  )
}

function ChatScreen({ id }: { id: string }) {
  const api = useApi()
  const queryClient = useQueryClient()
  const { data: chat, isLoading, error } = useChat(id)
  const activeId = chat?.activeAssistantMessageId ?? null
  const stream = useAgentStream(api, id, activeId)
  const send = useSendMessage(id)
  const stop = useStopAgent(id)
  const update = useUpdateChat()
  const [draft, setDraft] = useState("")
  const attach = useAttachments()
  const [commands, setCommands] = useState(false)
  const [git, setGit] = useState<GitCommand | null>(null)
  // Newest first in an inverted list: it opens at the latest message and stays
  // pinned there while the reply streams, with no scroll bookkeeping.
  const messages = useMemo(() => [...(chat?.messages ?? [])].reverse(), [chat?.messages])

  const conflictKey = ["conflict", chat?.sandboxId]
  const conflict = useQuery({
    queryKey: conflictKey,
    queryFn: () => checkConflict(api, chat!.sandboxId!),
    // Refetches when a turn ends, since the agent may have resolved it.
    enabled: !!chat?.sandboxId && chat.repo !== NEW_REPOSITORY && !activeId,
    retry: false,
  }).data ?? NO_CONFLICT
  const setConflict = (c: ConflictState) => queryClient.setQueryData(conflictKey, c)

  if (!chat) {
    return (
      <Shell>
        {isLoading ? (
          <MessagesSkeleton />
        ) : (
          <View className="flex-1 items-center justify-center p-6">
            <Text className="text-destructive">{error?.message ?? "Chat not found"}</Text>
          </View>
        )}
      </Shell>
    )
  }

  const running = !!activeId
  const inConflict = conflict.inMerge || conflict.inRebase

  const onSend = () => {
    const text = draft.trim()
    const files = attach.items
    if (!text && !files.length) return
    success()
    setDraft("")
    attach.clear()
    send.mutate({ text, files }, {
      onError: (e) => {
        setDraft(text)
        attach.restore(files)
        Alert.alert("Couldn't send", e.message)
      },
    })
  }

  const abort = async () => {
    warn()
    try {
      await gitAction(api, chat, conflict.inMerge ? "abort-merge" : "abort-rebase")
      setConflict(NO_CONFLICT)
    } catch (e) {
      Alert.alert("Couldn't abort", e instanceof Error ? e.message : String(e))
    } finally {
      void queryClient.invalidateQueries({ queryKey: chatKey(id) })
    }
  }

  const patch = (p: Parameters<typeof update.mutate>[0]["patch"]) =>
    update.mutate({ id, patch: p }, { onError: (e) => Alert.alert("Couldn't save", e.message) })

  return (
    <Shell chat={chat} onCommands={() => setCommands(true)}>
      {messages.length ? (
        <FlatList
          data={messages}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerClassName="w-full max-w-[768px] gap-4 self-center p-4"
          renderItem={({ item }) => <MessageView message={item} running={running && item.id === activeId} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        />
      ) : (
        <View className="flex-1">
          <Text className="mt-8 text-center text-muted-foreground">No messages yet.</Text>
        </View>
      )}

      {inConflict ? (
        <View className="flex-row items-center gap-3 border-t border-border px-4 py-2">
          <Text numberOfLines={2} className="flex-1 text-sm text-warning">
            {conflict.inMerge ? "Merge" : "Rebase"} conflict
            {conflict.conflictedFiles.length ? ` in ${conflict.conflictedFiles.join(", ")}` : ""}
          </Text>
          <Button size="sm" variant="outline" onPress={() => void abort()}>
            <Text>Abort</Text>
          </Button>
        </View>
      ) : null}

      {running || stream.error ? (
        <View className="flex-row items-center gap-2.5 px-4 py-1.5">
          {running ? <ActivityIndicator size="small" /> : null}
          <Text className={cn("flex-1 text-sm", stream.error ? "text-destructive" : "text-muted-foreground")} numberOfLines={2}>
            {stream.error ?? (stream.phase ? phaseLabel(stream.phase) : "Agent is working…")}
          </Text>
        </View>
      ) : null}

      <Composer
        value={draft}
        onChangeText={setDraft}
        attachments={attach.items}
        onAttach={attach.choose}
        onRemoveAttachment={attach.remove}
        placeholder={running ? "Agent is working…" : "Ask the agent…"}
        onSend={onSend}
        canSend={!running && !send.isPending && !!draft.trim()}
        sending={send.isPending}
        onStop={
          running
            ? () => {
                warn()
                stop.mutate()
              }
            : undefined
        }
        stopping={stop.isPending}
        agent={chat.agent}
        model={chat.model}
        onAgentModel={(agent, model) => patch({ agent, model })}
        planMode={!!chat.planModeEnabled}
        onPlanMode={(planModeEnabled) => patch({ planModeEnabled })}
        locked={running || send.isPending}
        chips={
          <>
            {chat.repo !== NEW_REPOSITORY ? (
              <Chip
                icon="book"
                label={chat.repo.slice(chat.repo.indexOf("/") + 1)}
                onPress={() => void Linking.openURL(`https://github.com/${chat.repo}`)}
              />
            ) : null}
            {chat.branch ? <Chip icon="git-branch" label={chat.branch} /> : null}
            <McpChip chatId={chat.id} />
          </>
        }
      />

      <CommandsSheet
        visible={commands}
        onClose={() => setCommands(false)}
        chat={chat}
        conflict={conflict}
        onGit={setGit}
        onAbort={() => void abort()}
      />
      {git ? <GitDialog command={git} chat={chat} onClose={() => setGit(null)} onConflict={setConflict} /> : null}
    </Shell>
  )
}
