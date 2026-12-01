import { Feather } from "@expo/vector-icons"
import { router } from "expo-router"
import { FlatList, Pressable, RefreshControl, StyleSheet, Switch, Text, View } from "react-native"
import { Centered, EmptyState, RunStatusBadge } from "@/components/ui"
import { useJobs, useToggleJob } from "@/hooks/queries"
import { scheduleLabel, timeAgo } from "@/lib/format"
import { useTheme } from "@/lib/theme"
import type { ScheduledJob } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { agentLabels, isAgent } from "@/lib/vendor/agents"

export default function JobsTab() {
  const theme = useTheme()
  const { data, isLoading, isRefetching, refetch, error } = useJobs()

  if (isLoading) return <Centered />

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(j) => j.id}
      renderItem={({ item }) => <JobRow job={item} />}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={theme.mutedForeground} />}
      ItemSeparatorComponent={() => <View style={[styles.sep, { backgroundColor: theme.border }]} />}
      contentContainerStyle={!data?.length ? styles.grow : undefined}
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
  const theme = useTheme()
  const toggle = useToggleJob()
  const repo = job.repo === NEW_REPOSITORY ? "New repository" : job.repo
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.accent : theme.background }]}
    >
      <View style={styles.main}>
        <View style={styles.titleRow}>
          <Text numberOfLines={1} style={[styles.title, { color: job.enabled ? theme.foreground : theme.mutedForeground }]}>
            {job.name}
          </Text>
          {job.lastRun ? <RunStatusBadge status={job.lastRun.status} /> : null}
        </View>
        <Text numberOfLines={1} style={[styles.meta, { color: theme.mutedForeground }]}>
          {repo} · {isAgent(job.agent) ? agentLabels[job.agent] : job.agent}
        </Text>
        <View style={styles.metaRow}>
          <Feather name={job.triggerType === "incoming" ? "zap" : "repeat"} size={12} color={theme.mutedForeground} />
          <Text numberOfLines={1} style={[styles.meta, { color: theme.mutedForeground }]}>
            {scheduleLabel(job)}
            {job.lastRun ? ` · last run ${timeAgo(job.lastRun.startedAt)}` : " · never run"}
          </Text>
        </View>
      </View>
      <Switch
        value={job.enabled}
        onValueChange={(enabled) => toggle.mutate({ id: job.id, enabled })}
        trackColor={{ true: theme.primary, false: theme.input }}
        accessibilityLabel={job.enabled ? "Disable job" : "Enable job"}
      />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  main: { flex: 1, gap: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flexShrink: 1, fontSize: 16, fontWeight: "600" },
  meta: { fontSize: 13, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
})
