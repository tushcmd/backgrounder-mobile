import { useLocalSearchParams } from "expo-router"
import { memo, useState } from "react"
import { Alert, FlatList, Linking, Platform, Pressable, RefreshControl, View } from "react-native"
import { Glyph } from "@/components/icons"
import { Badge, Button, Centered, EmptyState, Muted, Text } from "@/components/ui"
import { useChanges, useChat, useCreatePullRequest, useSettings } from "@/hooks/queries"
import { ApiError } from "@/lib/api"
import type { ChangedFile } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { cn } from "@/lib/utils"

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" })
const MAX_DIFF_LINES = 400

export default function ChangesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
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
        action={<Button title="Wake and load" icon="sunrise" onPress={() => setWake(true)} className="mt-3" />}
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
        action={<Button title="Try again" variant="outline" onPress={() => void changes.refetch()} className="mt-3" />}
      />
    )
  }

  return (
    <FlatList
      data={files}
      keyExtractor={(f) => f.path}
      refreshControl={<RefreshControl refreshing={changes.isRefetching} onRefresh={() => void changes.refetch()} tintColorClassName="accent-muted-foreground" />}
      ListHeaderComponent={
        <View className="gap-1 border-b border-border p-4">
          <Text className="text-lg font-semibold">
            {files.length} file{files.length === 1 ? "" : "s"} changed
          </Text>
          <Text className="text-sm tabular-nums">
            <Text className="text-success">+{additions}</Text>
            <Text className="text-muted-foreground">  </Text>
            <Text className="text-destructive">−{deletions}</Text>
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
            className="mt-3"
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
  const [open, setOpen] = useState(false)
  const lines = file.lines.slice(0, MAX_DIFF_LINES)
  return (
    <View className="border-b border-border">
      <Pressable onPress={() => setOpen((o) => !o)} className="flex-row items-center gap-2 px-4 py-3">
        <Glyph name={open ? "chevron-down" : "chevron-right"} className="size-4 text-muted-foreground" />
        <View className="flex-1">
          <Text numberOfLines={1} ellipsizeMode="head" className="text-sm" style={{ fontFamily: MONO }}>
            {file.path}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-2">
            <Badge label={STATUS_LABEL[file.status]} variant="outline" />
            {file.uncommitted ? <Badge label="Uncommitted" variant="warning" /> : null}
            <Text className="text-xs text-success">+{file.additions}</Text>
            <Text className="text-xs text-destructive">−{file.deletions}</Text>
          </View>
        </View>
      </Pressable>
      {open ? (
        file.binary ? (
          <Muted className="px-4 pb-3">Binary file</Muted>
        ) : (
          <View className="bg-muted py-1.5">
            {lines.map((line, i) => {
              const add = line.startsWith("+") && !line.startsWith("+++")
              const del = line.startsWith("-") && !line.startsWith("---")
              const hunk = line.startsWith("@@")
              return (
                <Text
                  key={i}
                  selectable
                  className={cn(
                    "px-3 text-xs leading-[18px]",
                    hunk ? "text-muted-foreground" : "text-foreground",
                    add && "bg-diff-add",
                    del && "bg-diff-remove"
                  )}
                  style={{ fontFamily: MONO }}
                >
                  {line || " "}
                </Text>
              )
            })}
            {file.lines.length > MAX_DIFF_LINES ? (
              <Muted className="px-4 pb-3">{file.lines.length - MAX_DIFF_LINES} more lines…</Muted>
            ) : null}
          </View>
        )
      ) : null}
    </View>
  )
})
