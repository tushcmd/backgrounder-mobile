import { router } from "expo-router"
import { FlatList, Pressable, RefreshControl, View } from "react-native"
import { Badge, Button, Centered, EmptyState, Text } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { useChats } from "@/hooks/queries"
import { useNow } from "@/hooks/useNow"
import { timeAgo } from "@/lib/format"
import type { ChatSummary } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"

export default function ChatsTab() {
  const { data, isLoading, isRefetching, refetch, error } = useChats()
  const newChat = () => router.push("/new-chat")

  return (
    <>
      {isLoading ? (
        <Centered />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ChatRow chat={item} />}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColorClassName="accent-muted-foreground" />}
          ItemSeparatorComponent={() => <View className="h-hairline ml-4 bg-border" />}
          contentContainerClassName={!data?.length ? "grow" : undefined}
          ListEmptyComponent={
            <EmptyState
              icon={error ? "alert-circle" : "message-square"}
              title={error ? "Couldn't load chats" : "No chats yet"}
              body={error ? error.message : "Start an agent on one of your repos."}
              action={!error ? <Button onPress={newChat} className="mt-3"><Glyph name="plus" className="size-4" /><Text>New chat</Text></Button> : undefined}
            />
          }
        />
      )}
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
