import { router } from "expo-router"
import { FlatList, Pressable, View } from "react-native"
import { EmptyState, refreshControl, RunStatusBadge, StaleBanner, Text } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { SignedIn } from "@/components/signed-in"
import { Switch } from "@/components/rn/switch"
import { useJobs, useToggleJob } from "@/hooks/queries"
import { usePullRefresh } from "@/hooks/usePullRefresh"
import { scheduleLabel, timeAgo } from "@/lib/format"
import type { ScheduledJob } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { PAGE, cn } from "@/lib/utils"
import { agentLabels, isAgent } from "@/lib/vendor/agents"
import { RowsSkeleton } from "@/components/skeletons"

export default function TriggersScreen() {
  return (
    <SignedIn>
      <Triggers />
    </SignedIn>
  )
}

function Triggers() {
  const { data, isLoading, refetch, error, dataUpdatedAt } = useJobs()
  const pull = usePullRefresh(refetch)

  if (isLoading) return <RowsSkeleton />

  return (
    <>
    {error && data ? <StaleBanner updatedAt={dataUpdatedAt} onRetry={() => void refetch()} /> : null}
    <FlatList
      data={data ?? []}
      keyExtractor={(j) => j.id}
      renderItem={({ item }) => <JobRow job={item} />}
      refreshControl={refreshControl(pull)}
      ItemSeparatorComponent={() => <View className="h-hairline ml-4 bg-border" />}
      contentContainerClassName={cn(PAGE, !data?.length && "grow")}
      ListEmptyComponent={
        <EmptyState
          icon={error ? "alert-circle" : "clock"}
          title={error ? "Couldn't load triggers" : "No triggers yet"}
          body={error ? error.message : "Create scheduled or webhook-triggered jobs on the web app. They'll show up here."}
        />
      }
    />
    </>
  )
}

function JobRow({ job }: { job: ScheduledJob }) {
  const toggle = useToggleJob()
  const repo = job.repo === NEW_REPOSITORY ? "New repository" : job.repo
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })}
      className="flex-row items-center gap-3 px-4 py-3.5 active:bg-accent"
    >
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className={cn("shrink text-base font-semibold", !job.enabled && "text-muted-foreground")}>
            {job.name}
          </Text>
          {job.lastRun ? <RunStatusBadge status={job.lastRun.status} /> : null}
        </View>
        <Text numberOfLines={1} className="shrink text-sm text-muted-foreground">
          {repo} · {isAgent(job.agent) ? agentLabels[job.agent] : job.agent}
        </Text>
        <View className="flex-row items-center gap-1.5">
          <Glyph name={job.triggerType === "incoming" ? "zap" : "repeat"} className="size-3 text-muted-foreground" />
          <Text numberOfLines={1} className="shrink text-sm text-muted-foreground">
            {scheduleLabel(job)}
            {job.lastRun ? ` · last run ${timeAgo(job.lastRun.startedAt)}` : " · never run"}
          </Text>
        </View>
      </View>
      <Switch
        checked={job.enabled}
        onCheckedChange={(enabled) => toggle.mutate({ id: job.id, enabled })}
        accessibilityLabel={job.enabled ? "Disable job" : "Enable job"}
      />
    </Pressable>
  )
}
