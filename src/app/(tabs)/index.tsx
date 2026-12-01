import { Feather } from "@expo/vector-icons"
import { router } from "expo-router"
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native"
import { Badge, Button, Centered, EmptyState } from "@/components/ui"
import { useChats } from "@/hooks/queries"
import { timeAgo } from "@/lib/format"
import { useTheme } from "@/lib/theme"
import type { ChatSummary } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"

export default function ChatsTab() {
  const theme = useTheme()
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
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={theme.mutedForeground} />}
          ItemSeparatorComponent={() => <View style={[styles.sep, { backgroundColor: theme.border }]} />}
          contentContainerStyle={!data?.length ? styles.grow : undefined}
          ListEmptyComponent={
            <EmptyState
              icon={error ? "alert-circle" : "message-square"}
              title={error ? "Couldn't load chats" : "No chats yet"}
              body={error ? error.message : "Start an agent on one of your repos."}
              action={!error ? <Button title="New chat" icon="plus" onPress={newChat} style={styles.emptyButton} /> : undefined}
            />
          }
        />
      )}
    </>
  )
}

function ChatRow({ chat }: { chat: ChatSummary }) {
  const theme = useTheme()
  const running = !!chat.activeAssistantMessageId
  const repo = chat.repo === NEW_REPOSITORY ? "New repository" : chat.repo
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/chat/[id]", params: { id: chat.id } })}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.accent : theme.background }]}
    >
      <View style={styles.rowTop}>
        {chat.pinned ? <Feather name="bookmark" size={14} color={theme.mutedForeground} /> : null}
        <Text numberOfLines={1} style={[styles.rowTitle, { color: theme.foreground }]}>
          {chat.displayName || chat.branch || "New chat"}
        </Text>
        {running ? <Badge label="Running" variant="default" /> : null}
        {!running && chat.status === "error" ? <Badge label="Error" variant="destructive" /> : null}
      </View>
      <Text numberOfLines={1} style={[styles.rowMeta, { color: theme.mutedForeground }]}>
        {repo} · {chat.agent} · {timeAgo(chat.lastActiveAt)}
      </Text>
      {chat.scheduledJobRun ? (
        <View style={styles.jobLine}>
          <Feather name="clock" size={12} color={theme.mutedForeground} />
          <Text numberOfLines={1} style={[styles.rowMeta, { color: theme.mutedForeground }]}>
            {chat.scheduledJobRun.jobName}
          </Text>
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  row: { paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: "600" },
  rowMeta: { fontSize: 13 },
  jobLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  emptyButton: { marginTop: 12 },
})
