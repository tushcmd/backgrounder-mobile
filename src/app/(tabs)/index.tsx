import { router } from "expo-router"
import { useMemo, useState } from "react"
import { FlatList, Pressable, View } from "react-native"
import { Glyph } from "@/components/icons"
import { Input } from "@/components/rn/input"
import { Badge, Button, Centered, EmptyState, refreshControl, StaleBanner, Text } from "@/components/ui"
import { useChats } from "@/hooks/queries"
import { useNow } from "@/hooks/useNow"
import { usePullRefresh } from "@/hooks/usePullRefresh"
import { tap } from "@/lib/haptics"
import { timeAgo } from "@/lib/format"
import type { ChatSummary } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { PAGE, cn } from "@/lib/utils"

type Filter = "all" | "running" | "pinned"
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "running", label: "Running" },
  { key: "pinned", label: "Pinned" },
]

export default function ChatsTab() {
  const { data, isLoading, refetch, error, dataUpdatedAt } = useChats()
  const pull = usePullRefresh(refetch)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const newChat = () => router.push("/new-chat")

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data ?? []).filter((c) => {
      if (filter === "running" && !c.activeAssistantMessageId) return false
      if (filter === "pinned" && !c.pinned) return false
      if (!q) return true
      return [c.displayName, c.repo, c.branch, c.scheduledJobRun?.jobName].some((f) => f?.toLowerCase().includes(q))
    })
  }, [data, query, filter])

  if (isLoading) return <Centered />

  const filtering = query.trim() !== "" || filter !== "all"

  return (
    <>
      {error && data ? <StaleBanner updatedAt={dataUpdatedAt} onRetry={() => void refetch()} /> : null}
      {data?.length ? (
        <View className={cn(PAGE, "gap-2 px-4 pb-2 pt-3")}>
          <View className="justify-center">
            <View pointerEvents="none" className="absolute inset-y-0 left-3 z-10 justify-center">
              <Glyph name="search" className="size-4 text-muted-foreground" />
            </View>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Search repo, name or branch"
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              returnKeyType="search"
              className="rounded-lg border-0 bg-muted pl-9 shadow-none"
            />
          </View>
          <View className="flex-row gap-2">
            {FILTERS.map((f) => (
              <Pressable
                key={f.key}
                onPress={() => {
                  tap()
                  setFilter(f.key)
                }}
                className={cn("rounded-full border border-border px-3 py-1.5", filter === f.key ? "border-primary bg-primary" : "bg-card")}
              >
                <Text className={cn("text-[13px]", filter === f.key && "font-semibold text-primary-foreground")}>{f.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <ChatRow chat={item} />}
        refreshControl={refreshControl(pull)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={() => <View className="h-hairline ml-4 bg-border" />}
        contentContainerClassName={cn(PAGE, !visible.length && "grow")}
        ListEmptyComponent={
          filtering ? (
            <EmptyState
              icon="search"
              title="No matching chats"
              body="Try a different search or filter."
              action={
                <Button
                  variant="outline"
                  onPress={() => {
                    setQuery("")
                    setFilter("all")
                  }}
                  className="mt-3"
                >
                  <Text>Clear</Text>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={error ? "alert-circle" : "message-square"}
              title={error ? "Couldn't load chats" : "No chats yet"}
              body={error ? error.message : "Start an agent on one of your repos."}
              action={
                !error ? (
                  <Button onPress={newChat} className="mt-3">
                    <Glyph name="plus" className="size-4" />
                    <Text>New chat</Text>
                  </Button>
                ) : undefined
              }
            />
          )
        }
      />
    </>
  )
}

function ChatRow({ chat }: { chat: ChatSummary }) {
  const running = !!chat.activeAssistantMessageId
  const now = useNow()
  const repo = chat.repo === NEW_REPOSITORY ? "New repository" : chat.repo
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/chat/[id]", params: { id: chat.id } })}
      className="gap-1 px-4 py-3.5 active:bg-accent"
    >
      <View className="flex-row items-center gap-2">
        {chat.pinned ? <Glyph name="bookmark" className="size-3.5 text-muted-foreground" /> : null}
        <Text numberOfLines={1} className="flex-1 text-base font-semibold">
          {chat.displayName || chat.branch || "New chat"}
        </Text>
        {running ? <Badge><Text>Running</Text></Badge> : null}
        {!running && chat.status === "error" ? <Badge variant="destructive"><Text>Error</Text></Badge> : null}
      </View>
      <Text numberOfLines={1} className="text-sm text-muted-foreground">
        {repo} · {chat.agent} · {timeAgo(chat.lastActiveAt, now)}
      </Text>
      {chat.scheduledJobRun ? (
        <View className="flex-row items-center gap-1.5">
          <Glyph name="clock" className="size-3 text-muted-foreground" />
          <Text numberOfLines={1} className="text-sm text-muted-foreground">
            {chat.scheduledJobRun.jobName}
          </Text>
        </View>
      ) : null}
    </Pressable>
  )
}
