import { Redirect, Stack, router } from "expo-router"
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native"
import { useChats } from "@/hooks/queries"
import { useAuth } from "@/lib/auth"
import { timeAgo } from "@/lib/format"
import { useTheme } from "@/lib/theme"
import type { ChatSummary } from "@/lib/types"

export default function Index() {
  const { state } = useAuth()
  if (state.status === "loading") {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    )
  }
  if (state.status === "signedOut") return <Redirect href="/sign-in" />
  return <ChatList />
}

function ChatList() {
  const theme = useTheme()
  const { signOut } = useAuth()
  const { data, isLoading, isRefetching, refetch, error } = useChats()

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => void signOut()} hitSlop={8}>
              <Text style={{ color: theme.accent, fontSize: 16 }}>Sign out</Text>
            </Pressable>
          ),
        }}
      />
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ChatRow chat={item} />}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
          ItemSeparatorComponent={() => <View style={[styles.sep, { backgroundColor: theme.border }]} />}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: error ? theme.danger : theme.muted }]}>
              {error ? error.message : "No chats yet. Start one on the web app."}
            </Text>
          }
        />
      )}
    </>
  )
}

function ChatRow({ chat }: { chat: ChatSummary }) {
  const theme = useTheme()
  const running = !!chat.activeAssistantMessageId
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/chat/[id]", params: { id: chat.id } })}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.surface : theme.bg }]}
    >
        <View style={styles.rowTop}>
          <Text numberOfLines={1} style={[styles.rowTitle, { color: theme.text }]}>
            {chat.pinned ? "📌 " : ""}
            {chat.displayName || chat.branch || "New chat"}
          </Text>
          {running ? (
            <View style={[styles.badge, { backgroundColor: theme.accent }]}>
              <Text style={styles.badgeText}>Running</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.rowMeta, { color: theme.muted }]}>
          {chat.repo} · {chat.agent} · {timeAgo(chat.lastActiveAt)}
        </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: "600" },
  rowMeta: { fontSize: 13 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  empty: { textAlign: "center", marginTop: 48, paddingHorizontal: 24, fontSize: 15 },
})
