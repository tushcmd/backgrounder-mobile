import { Feather } from "@expo/vector-icons"
import { useLocalSearchParams } from "expo-router"
import { memo, useState } from "react"
import { Alert, FlatList, Linking, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native"
import { Badge, Button, Centered, EmptyState, Muted } from "@/components/ui"
import { useChanges, useChat, useCreatePullRequest, useSettings } from "@/hooks/queries"
import { ApiError } from "@/lib/api"
import { useTheme } from "@/lib/theme"
import type { ChangedFile } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" })
const MAX_DIFF_LINES = 400

export default function ChangesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const chat = useChat(id)
  const settings = useSettings()
  const [wake, setWake] = useState(false)
  const changes = useChanges(chat.data?.sandboxId, wake)
  const pr = useCreatePullRequest()

  if (chat.isLoading) return <Centered />
  const c = chat.data
  if (!c?.sandboxId) {
    return <EmptyState icon="inbox" title="No sandbox yet" body="Changes appear once the agent has started working." />
  }

  const asleep = changes.error instanceof ApiError && changes.error.status === 409
  const gone = changes.error instanceof ApiError && changes.error.status === 410
  const files = changes.data?.files ?? []
  const additions = files.reduce((n, f) => n + f.additions, 0)
  const deletions = files.reduce((n, f) => n + f.deletions, 0)
  const canOpenPr = !!c.branch && c.repo !== NEW_REPOSITORY && files.length > 0

  const openPr = () => {
    const [owner, repo] = c.repo.split("/")
    pr.mutate(
      {
        owner,
        repo,
        head: c.branch!,
        base: c.baseBranch,
        chatId: c.id,
        descriptionType: settings.data?.settings.defaultPrDescriptionType,
      },
      {
        onSuccess: (res) =>
          Alert.alert(`PR #${res.number} opened`, res.title, [
            { text: "Close", style: "cancel" },
            { text: "Open on GitHub", onPress: () => void Linking.openURL(res.url) },
          ]),
        onError: (e) => Alert.alert("Couldn't open a PR", e.message),
      }
    )
  }

  if (changes.isLoading) return <Centered />
  if (asleep) {
    return (
      <EmptyState
        icon="moon"
        title="The sandbox is asleep"
        body="Wake it to load the agent's changes. This takes a few seconds."
        action={<Button title="Wake and load" icon="sunrise" onPress={() => setWake(true)} style={styles.mt} />}
      />
    )
  }
  if (gone) return <EmptyState icon="archive" title="Sandbox expired" body="This chat's sandbox no longer exists." />
  if (changes.error) {
    return (
      <EmptyState
        icon="alert-circle"
        title="Couldn't load changes"
        body={changes.error.message}
        action={<Button title="Try again" variant="outline" onPress={() => void changes.refetch()} style={styles.mt} />}
      />
    )
  }

  return (
    <FlatList
      data={files}
      keyExtractor={(f) => f.path}
      refreshControl={<RefreshControl refreshing={changes.isRefetching} onRefresh={() => void changes.refetch()} tintColor={theme.mutedForeground} />}
      ListHeaderComponent={
        <View style={[styles.summary, { borderBottomColor: theme.border }]}>
          <Text style={[styles.summaryTitle, { color: theme.foreground }]}>
            {files.length} file{files.length === 1 ? "" : "s"} changed
          </Text>
          <Text style={styles.summaryStats}>
            <Text style={{ color: theme.success }}>+{additions}</Text>
            <Text style={{ color: theme.mutedForeground }}>  </Text>
            <Text style={{ color: theme.destructive }}>−{deletions}</Text>
          </Text>
          <Muted>
            {c.branch ?? "No branch yet"} → {changes.data?.baseBranch ?? c.baseBranch}
          </Muted>
          {changes.data?.truncated ? <Muted>{"The diff is large, so it's cut short."}</Muted> : null}
          <Button
            title="Open pull request"
            icon="git-pull-request"
            onPress={openPr}
            loading={pr.isPending}
            disabled={!canOpenPr || !!c.activeAssistantMessageId}
            style={styles.mt}
          />
          {c.activeAssistantMessageId ? <Muted>Wait for the agent to finish first.</Muted> : null}
        </View>
      }
      renderItem={({ item }) => <FileRow file={item} />}
      ListEmptyComponent={<EmptyState icon="check-circle" title="No changes" body="The agent hasn't changed any files." />}
    />
  )
}

const STATUS_LABEL: Record<ChangedFile["status"], string> = {
  added: "Added",
  deleted: "Deleted",
  modified: "Modified",
  renamed: "Renamed",
}

const FileRow = memo(function FileRow({ file }: { file: ChangedFile }) {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const lines = file.lines.slice(0, MAX_DIFF_LINES)
  return (
    <View style={[styles.file, { borderBottomColor: theme.border }]}>
      <Pressable onPress={() => setOpen((o) => !o)} style={styles.fileHeader}>
        <Feather name={open ? "chevron-down" : "chevron-right"} size={16} color={theme.mutedForeground} />
        <View style={styles.flex}>
          <Text numberOfLines={1} ellipsizeMode="head" style={[styles.path, { color: theme.foreground }]}>
            {file.path}
          </Text>
          <View style={styles.fileMeta}>
            <Badge label={STATUS_LABEL[file.status]} variant="outline" />
            {file.uncommitted ? <Badge label="Uncommitted" variant="warning" /> : null}
            <Text style={{ color: theme.success, fontSize: 12 }}>+{file.additions}</Text>
            <Text style={{ color: theme.destructive, fontSize: 12 }}>−{file.deletions}</Text>
          </View>
        </View>
      </Pressable>
      {open ? (
        file.binary ? (
          <Muted style={styles.binary}>Binary file</Muted>
        ) : (
          <View style={[styles.diff, { backgroundColor: theme.muted }]}>
            {lines.map((line, i) => {
              const add = line.startsWith("+") && !line.startsWith("+++")
              const del = line.startsWith("-") && !line.startsWith("---")
              const hunk = line.startsWith("@@")
              return (
                <Text
                  key={i}
                  selectable
                  style={[
                    styles.diffLine,
                    { color: hunk ? theme.mutedForeground : theme.foreground },
                    add && { backgroundColor: theme.diffAdd },
                    del && { backgroundColor: theme.diffRemove },
                  ]}
                >
                  {line || " "}
                </Text>
              )
            })}
            {file.lines.length > MAX_DIFF_LINES ? (
              <Muted style={styles.binary}>{file.lines.length - MAX_DIFF_LINES} more lines…</Muted>
            ) : null}
          </View>
        )
      ) : null}
    </View>
  )
})

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mt: { marginTop: 12 },
  summary: { padding: 16, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  summaryTitle: { fontSize: 18, fontWeight: "600" },
  summaryStats: { fontSize: 14, fontVariant: ["tabular-nums"] },
  file: { borderBottomWidth: StyleSheet.hairlineWidth },
  fileHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  path: { fontSize: 14, fontFamily: MONO },
  fileMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  diff: { paddingVertical: 6 },
  diffLine: { fontFamily: MONO, fontSize: 12, lineHeight: 18, paddingHorizontal: 12 },
  binary: { paddingHorizontal: 16, paddingBottom: 12 },
})
