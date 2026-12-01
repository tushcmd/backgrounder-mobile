import { Redirect, Stack, router, useLocalSearchParams } from "expo-router"
import { useRef, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { MessageView } from "@/components/MessageView"
import { IconButton } from "@/components/ui"
import { useChat, useSendMessage, useStopAgent } from "@/hooks/queries"
import { useAgentStream } from "@/hooks/useAgentStream"
import { useApi, useAuth } from "@/lib/auth"
import { phaseLabel } from "@/lib/format"
import { useTheme } from "@/lib/theme"

export default function ChatRoute() {
  const { state } = useAuth()
  // A 401 signs us out mid-screen; leave before useApi() throws.
  if (state.status !== "signedIn") return <Redirect href="/sign-in" />
  return <ChatScreen />
}

function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const api = useApi()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { data: chat, isLoading, error } = useChat(id)
  const activeId = chat?.activeAssistantMessageId ?? null
  const stream = useAgentStream(api, id, activeId)
  const send = useSendMessage(id)
  const stop = useStopAgent(id)
  const [draft, setDraft] = useState("")
  const listRef = useRef<FlatList>(null)

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    )
  }
  if (!chat) {
    return (
      <View style={styles.center}>
        <Text style={{ color: theme.destructive }}>{error?.message ?? "Chat not found"}</Text>
      </View>
    )
  }

  const running = !!activeId
  const onSend = () => {
    const text = draft.trim()
    if (!text) return
    setDraft("")
    send.mutate(text, {
      onError: (e) => {
        setDraft(text)
        Alert.alert("Couldn't send", e.message)
      },
    })
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: chat.displayName || chat.branch || "Chat",
          headerRight: chat.sandboxId
            ? () => (
                <IconButton
                  icon="git-pull-request"
                  label="Changes"
                  onPress={() => router.push({ pathname: "/chat/[id]/changes", params: { id } })}
                />
              )
            : undefined,
        }}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
      >
        <Text numberOfLines={1} style={[styles.meta, { color: theme.mutedForeground, borderColor: theme.border }]}>
          {chat.repo}
          {chat.branch ? ` · ${chat.branch}` : ""} · {chat.agent}
          {chat.model ? ` / ${chat.model}` : ""}
        </Text>

        <FlatList
          ref={listRef}
          data={chat.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <MessageView message={item} running={running && item.id === activeId} />}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Text style={[styles.empty, { color: theme.mutedForeground }]}>No messages yet.</Text>}
        />

        {running || stream.error ? (
          <View style={[styles.status, { borderColor: theme.border }]}>
            {running ? <ActivityIndicator size="small" /> : null}
            <Text style={[styles.statusText, { color: stream.error ? theme.destructive : theme.mutedForeground }]} numberOfLines={2}>
              {stream.error ?? (stream.phase ? phaseLabel(stream.phase) : "Agent is working…")}
            </Text>
            {running ? (
              <Pressable onPress={() => stop.mutate()} disabled={stop.isPending} hitSlop={8}>
                <Text style={{ color: theme.destructive, fontWeight: "600" }}>{stop.isPending ? "Stopping…" : "Stop"}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.composer, { borderColor: theme.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={running ? "Agent is busy…" : "Ask the agent…"}
            placeholderTextColor={theme.mutedForeground}
            editable={!running}
            multiline
            style={[styles.input, { color: theme.foreground, backgroundColor: theme.muted }]}
          />
          <Pressable
            onPress={onSend}
            disabled={running || send.isPending || !draft.trim()}
            style={[
              styles.send,
              { backgroundColor: theme.primary, opacity: running || send.isPending || !draft.trim() ? 0.4 : 1 },
            ]}
          >
            <Text style={{ color: theme.primaryForeground, fontWeight: "700" }}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  meta: { fontSize: 12, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  list: { padding: 16, gap: 16 },
  empty: { textAlign: "center", marginTop: 32 },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statusText: { flex: 1, fontSize: 13 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, maxHeight: 140, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15 },
  send: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10 },
})
