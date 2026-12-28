import { useLocalSearchParams } from "expo-router"
import { memo, useState } from "react"
import { ActivityIndicator, FlatList, Linking, Pressable, View } from "react-native"
import { Alert } from "@/lib/alert"
import { SignedIn } from "@/components/signed-in"
import { Badge, Button, EmptyState, refreshControl, Text } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { useChanges, useChat, useCreatePullRequest, useSettings } from "@/hooks/queries"
import { ApiError } from "@/lib/api"
import type { ChangedFile } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { usePullRefresh } from "@/hooks/usePullRefresh"
import { success } from "@/lib/haptics"
import { MONO, PAGE, cn } from "@/lib/utils"
import { RowsSkeleton } from "@/components/skeletons"

const MAX_DIFF_LINES = 400

export default function ChangesRoute() {
  return (
    <SignedIn>
      <ChangesScreen />
    </SignedIn>
  )
}

function ChangesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const chat = useChat(id)
  const settings = useSettings()
  const [wake, setWake] = useState(false)
  const changes = useChanges(chat.data?.sandboxId, wake)
  const pr = useCreatePullRequest()
  const pull = usePullRefresh(changes.refetch)

  if (chat.isLoading) return <RowsSkeleton />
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
        onSuccess: (res) => {
          success()
          Alert.alert(`PR #${res.number} opened`, res.title, [
            { text: "Close", style: "cancel" },
            { text: "Open on GitHub", onPress: () => void Linking.openURL(res.url) },
          ])
        },
        onError: (e) => Alert.alert("Couldn't open a PR", e.message),
      }
    )
  }

  if (changes.isLoading) return <RowsSkeleton />
  if (asleep) {
    return (
      <EmptyState
        icon="moon"
        title="The sandbox is asleep"
        body="Wake it to load the agent's changes. This takes a few seconds."
        action={<Button onPress={() => setWake(true)} className="mt-3"><Glyph name="sunrise" className="size-4" /><Text>Wake and load</Text></Button>}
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
        action={<Button variant="outline" onPress={() => void changes.refetch()} className="mt-3"><Text>Try again</Text></Button>}
      />
    )
  }

  return (
    <FlatList
      data={files}
      keyExtractor={(f) => f.path}
      refreshControl={refreshControl(pull)}
      contentContainerClassName={PAGE}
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
          <Text className="text-[13px] text-muted-foreground">
            {c.branch ?? "No branch yet"} → {changes.data?.baseBranch ?? c.baseBranch}
          </Text>
          {changes.data?.truncated ? <Text className="text-[13px] text-muted-foreground">{"The diff is large, so it's cut short."}</Text> : null}
          <Button onPress={openPr} disabled={pr.isPending || !canOpenPr || !!c.activeAssistantMessageId} className="mt-3">
            {pr.isPending ? (
              <ActivityIndicator colorClassName="accent-primary-foreground" />
            ) : (
              <>
                <Glyph name="git-pull-request" className="size-4" />
                <Text>Open pull request</Text>
              </>
            )}
          </Button>
          {c.activeAssistantMessageId ? <Text className="text-[13px] text-muted-foreground">Wait for the agent to finish first.</Text> : null}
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
          <Text numberOfLines={1} ellipsizeMode="head" className={cn("text-sm", MONO)}>
            {file.path}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-2">
            <Badge variant="outline"><Text>{STATUS_LABEL[file.status]}</Text></Badge>
            {file.uncommitted ? <Badge variant="outline"><Text className="text-warning">Uncommitted</Text></Badge> : null}
            <Text className="text-xs text-success">+{file.additions}</Text>
            <Text className="text-xs text-destructive">−{file.deletions}</Text>
          </View>
        </View>
      </Pressable>
      {open ? (
        file.binary ? (
          <Text className="text-[13px] text-muted-foreground px-4 pb-3">Binary file</Text>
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
                    MONO,
                    "px-3 text-xs leading-[18px]",
                    hunk ? "text-muted-foreground" : "text-foreground",
                    add && "bg-diff-add",
                    del && "bg-diff-remove"
                  )}
                >
                  {line || " "}
                </Text>
              )
            })}
            {file.lines.length > MAX_DIFF_LINES ? (
              <Text className="text-[13px] text-muted-foreground px-4 pb-3">{file.lines.length - MAX_DIFF_LINES} more lines…</Text>
            ) : null}
          </View>
        )
      ) : null}
    </View>
  )
})
