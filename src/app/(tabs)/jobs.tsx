import { router } from "expo-router"
import { FlatList, Pressable, RefreshControl, View } from "react-native"
import { Centered, EmptyState, RunStatusBadge, Text } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { Switch } from "@/components/rn/switch"
import { useJobs, useToggleJob } from "@/hooks/queries"
import { scheduleLabel, timeAgo } from "@/lib/format"
import type { ScheduledJob } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { cn } from "@/lib/utils"
import { agentLabels, isAgent } from "@/lib/vendor/agents"

export default function JobsTab() {
  const { data, isLoading, isRefetching, refetch, error } = useJobs()

  if (isLoading) return <Centered />

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(j) => j.id}
      renderItem={({ item }) => <JobRow job={item} />}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColorClassName="accent-muted-foreground" />}
      ItemSeparatorComponent={() => <View className="h-hairline ml-4 bg-border" />}
      contentContainerClassName={!data?.length ? "grow" : undefined}
      ListEmptyComponent={
        <EmptyState
          icon={error ? "alert-circle" : "clock"}
          title={error ? "Couldn't load jobs" : "No scheduled jobs"}
          body={error ? error.message : "Create scheduled or webhook-triggered jobs on the web app. They'll show up here."}
        />
      }
    />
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
