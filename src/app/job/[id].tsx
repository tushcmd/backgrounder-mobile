import { Stack, router, useLocalSearchParams } from "expo-router"
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, View } from "react-native"
import { Button, Centered, Group, Row, RunStatusBadge, SectionTitle, Text } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { Switch } from "@/components/rn/switch"
import { useJob, useJobRuns, useRunJob, useToggleJob } from "@/hooks/queries"
import { durationLabel, scheduleLabel, timeAgo } from "@/lib/format"
import type { ScheduledJobRun } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { cn } from "@/lib/utils"
import { agentLabels, isAgent, modelLabel } from "@/lib/vendor/agents"

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const job = useJob(id)
  const runs = useJobRuns(id)
  const toggle = useToggleJob()
  const run = useRunJob()

  if (job.isLoading) return <Centered />
  if (!job.data)
    return (
      <Centered>
        <Text className="text-destructive">{job.error?.message ?? "Job not found"}</Text>
      </Centered>
    )

  const j = job.data
  const active = runs.data?.some((r) => r.status === "pending" || r.status === "running")

  const runNow = () =>
    run.mutate(id, {
      onSuccess: () => Alert.alert("Run queued", "It'll start within a minute."),
      onError: (e) => Alert.alert("Couldn't start", e.message),
    })

  return (
    <>
      <Stack.Screen options={{ title: j.name }} />
      <ScrollView
        contentContainerClassName="p-4 pb-12"
        refreshControl={
          <RefreshControl
            refreshing={job.isRefetching || runs.isRefetching}
            tintColorClassName="accent-muted-foreground"
            onRefresh={() => {
              void job.refetch()
              void runs.refetch()
            }}
          />
        }
      >
        <View className="flex-row items-stretch gap-3">
          <Button onPress={runNow} disabled={active || run.isPending} className="flex-1">
            {run.isPending ? (
              <ActivityIndicator colorClassName="accent-primary-foreground" />
            ) : (
              <>
                <Glyph name="play" className="size-4" />
                <Text>{active ? "Running…" : "Run now"}</Text>
              </>
            )}
          </Button>
          <View className="flex-row items-center gap-2 rounded-lg border border-border pl-3 pr-1.5">
            <Text>Enabled</Text>
            <Switch checked={j.enabled} onCheckedChange={(enabled) => toggle.mutate({ id, enabled })} />
          </View>
        </View>

        {j.consecutiveFailures > 0 ? (
          <Text className="text-[13px] text-muted-foreground mt-3 text-destructive">
            {j.consecutiveFailures} failed run{j.consecutiveFailures === 1 ? "" : "s"} in a row
          </Text>
        ) : null}

        <SectionTitle>Prompt</SectionTitle>
        <Group className="p-3.5">
          <Text selectable className="text-[15px] leading-[22px]">
            {j.prompt}
          </Text>
        </Group>

        <SectionTitle>Details</SectionTitle>
        <Group>
          <Row label="Repository" value={j.repo === NEW_REPOSITORY ? "New repository" : `${j.repo} @ ${j.baseBranch}`} icon="git-branch" />
          <Row label="Agent" value={`${isAgent(j.agent) ? agentLabels[j.agent] : j.agent} · ${modelLabel(j.agent, j.model)}`} icon="cpu" />
          <Row label="Trigger" value={scheduleLabel(j)} icon={j.triggerType === "incoming" ? "zap" : "repeat"} />
          {j.triggerType === "interval" && j.enabled ? (
            <Row label="Next run" value={new Date(j.nextRunAt).toLocaleString()} icon="calendar" />
          ) : null}
          <Row label="Open a PR" value={j.autoPR ? "Yes" : "No"} icon="git-pull-request" last />
        </Group>

        <SectionTitle>Runs</SectionTitle>
        <Group>
          {runs.data?.length ? (
            runs.data.map((r, i) => <RunRow key={r.id} run={r} last={i === runs.data!.length - 1} />)
          ) : (
            <Text className="text-[13px] text-muted-foreground p-3.5">{runs.isLoading ? "Loading…" : "No runs yet."}</Text>
          )}
        </Group>
      </ScrollView>
    </>
  )
}

function RunRow({ run, last }: { run: ScheduledJobRun; last: boolean }) {
  return (
    <Pressable
      disabled={!run.chatId}
      onPress={() => run.chatId && router.push({ pathname: "/chat/[id]", params: { id: run.chatId } })}
      className={cn("flex-row items-center gap-2 px-3.5 py-3 active:bg-accent", !last && "border-b border-border")}
    >
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <RunStatusBadge status={run.status} />
          <Text className="text-sm">{timeAgo(run.startedAt)}</Text>
          {run.completedAt ? <Text className="text-[13px] text-muted-foreground">· {durationLabel(run.completedAt - run.startedAt)}</Text> : null}
        </View>
        {run.error ? (
          <Text numberOfLines={2} className="mt-1 text-sm text-destructive">
            {run.error}
          </Text>
        ) : null}
        {run.prUrl ? (
          <Pressable onPress={() => void Linking.openURL(run.prUrl!)} hitSlop={6} className="mt-1.5 flex-row items-center gap-1.5">
            <Glyph name="git-pull-request" className="size-[13px] text-primary" />
            <Text className="text-sm text-primary">PR #{run.prNumber}</Text>
          </Pressable>
        ) : null}
      </View>
      {run.chatId ? <Glyph name="chevron-right" className="size-[18px] text-muted-foreground" /> : null}
    </Pressable>
  )
}
