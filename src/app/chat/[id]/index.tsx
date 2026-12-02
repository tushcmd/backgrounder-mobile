import { Redirect, Stack, router, useLocalSearchParams } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, Alert, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, View } from "react-native"
import { SafeAreaView } from "@/components/safe-area"
import { MessageView } from "@/components/MessageView"
import { Input } from "@/components/rn/input"
import { IconButton } from "@/components/icons"
import { Text } from "@/components/rn/text"
import { useChat, useSendMessage, useStopAgent } from "@/hooks/queries"
import { useAgentStream } from "@/hooks/useAgentStream"
import { useApi, useAuth } from "@/lib/auth"
import { phaseLabel } from "@/lib/format"
import { cn } from "@/lib/utils"

export default function ChatRoute() {
  const { state } = useAuth()
  // A 401 signs us out mid-screen; leave before useApi() throws.
  if (state.status !== "signedIn") return <Redirect href="/sign-in" />
  return <ChatScreen />
}

function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const api = useApi()
  const { data: chat, isLoading, error } = useChat(id)
  const activeId = chat?.activeAssistantMessageId ?? null
  const running = !!activeId
  const stream = useAgentStream(api, id, activeId)
  const send = useSendMessage(id)
  const stop = useStopAgent(id)
  const [draft, setDraft] = useState("")
  const listRef = useRef<FlatList>(null)
  // Follow new content only while the reader is at the bottom, so scrolling up
  // to read isn't undone by streaming output.
  const stickToBottom = useRef(true)
  const scrollToEnd = (animated = false) => listRef.current?.scrollToEnd({ animated })

  // Initial scroll to bottom when chat loads or messages change
  useEffect(() => {
    if (chat?.messages.length) {
      setTimeout(() => scrollToEnd(false), 0)
    }
  }, [chat?.messages.length])

  // Scroll to bottom when a new message arrives via stream (assistant message growing)
  useEffect(() => {
    if (running && stickToBottom.current) {
      const activeMsg = chat?.messages.find((m) => m.id === activeId)
      if (activeMsg?.content) {
        setTimeout(() => scrollToEnd(true), 50)
      }
    }
  }, [running, activeId, chat?.messages, stickToBottom.current])

  // The keyboard shrinks the list; keep the latest message in view.
  useEffect(() => {
    const sub = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => {
      if (stickToBottom.current) setTimeout(() => scrollToEnd(true), 50)
    })
    return () => sub.remove()
  }, [])

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <ActivityIndicator />
      </View>
    )
  }
  if (!chat) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-destructive">{error?.message ?? "Chat not found"}</Text>
      </View>
    )
  }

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
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        // Edge-to-edge Android no longer resizes the window for the keyboard, so pad on both platforms.
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
      >
        <Text numberOfLines={1} className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
          {chat.repo}
          {chat.branch ? ` · ${chat.branch}` : ""} · {chat.agent}
          {chat.model ? ` / ${chat.model}` : ""}
        </Text>

        <FlatList
          ref={listRef}
          data={chat.messages}
          keyExtractor={(m) => m.id}
          contentContainerClassName="w-full max-w-[768px] gap-4 self-center p-4"
          renderItem={({ item }) => <MessageView message={item} running={running && item.id === activeId} />}
          onContentSizeChange={() => stickToBottom.current && scrollToEnd()}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
            stickToBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 120
          }}
          scrollEventThrottle={100}
          ListEmptyComponent={<Text className="mt-8 text-center text-muted-foreground">No messages yet.</Text>}
        />

        {running || stream.error ? (
          <View className="flex-row items-center gap-2.5 border-t border-border px-4 py-2.5">
            {running ? <ActivityIndicator size="small" /> : null}
            <Text className={cn("flex-1 text-sm", stream.error ? "text-destructive" : "text-muted-foreground")} numberOfLines={2}>
              {stream.error ?? (stream.phase ? phaseLabel(stream.phase) : "Agent is working…")}
            </Text>
            {running ? (
              <Pressable onPress={() => stop.mutate()} disabled={stop.isPending} hitSlop={8}>
                <Text className="font-semibold text-destructive">{stop.isPending ? "Stopping…" : "Stop"}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <SafeAreaView edges={["bottom"]} className="border-t border-border bg-background">
          <View className="w-full max-w-[768px] flex-row items-end gap-2 self-center px-3 py-2">
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder={running ? "Agent is busy…" : "Ask the agent…"}
            editable={!running}
            multiline
            className="h-auto max-h-[140px] flex-1 rounded-[18px] border-0 bg-muted px-3.5 py-2.5 text-[15px]"
          />
          <Pressable
            onPress={onSend}
            disabled={running || send.isPending || !draft.trim()}
            className={cn(
              "rounded-[18px] bg-primary px-4 py-2.5",
              (running || send.isPending || !draft.trim()) && "opacity-40"
            )}
          >
            <Text className="font-bold text-primary-foreground">Send</Text>
          </Pressable>
          </View>
        </SafeAreaView>
        
      </KeyboardAvoidingView>
    </>
  )
}
