import { Stack, router, useLocalSearchParams } from "expo-router"
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native"
import { Glyph } from "@/components/icons"
import { Button, Card, Centered, Muted, Row, RunStatusBadge, SectionTitle } from "@/components/ui"
import { useJob, useJobRuns, useRunJob, useToggleJob } from "@/hooks/queries"
import { durationLabel, scheduleLabel, timeAgo } from "@/lib/format"
import { useTheme } from "@/lib/theme"
import type { ScheduledJobRun } from "@/lib/types"
import { NEW_REPOSITORY } from "@/lib/types"
import { agentLabels, isAgent, modelLabel } from "@/lib/vendor/agents"

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const job = useJob(id)
  const runs = useJobRuns(id)
  const toggle = useToggleJob()
  const run = useRunJob()

  if (job.isLoading) return <Centered />
  if (!job.data) return <Centered><Text style={{ color: theme.destructive }}>{job.error?.message ?? "Job not found"}</Text></Centered>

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
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={job.isRefetching || runs.isRefetching}
            tintColor={theme.mutedForeground}
            onRefresh={() => {
              void job.refetch()
              void runs.refetch()
            }}
          />
        }
      >
        <View style={styles.actions}>
          <Button title={active ? "Running…" : "Run now"} icon="play" onPress={runNow} loading={run.isPending} disabled={active} style={styles.flex} />
          <View style={[styles.enabled, { borderColor: theme.border }]}>
            <Text style={{ color: theme.foreground }}>Enabled</Text>
            <Switch
              value={j.enabled}
              onValueChange={(enabled) => toggle.mutate({ id, enabled })}
              trackColor={{ true: theme.primary, false: theme.input }}
            />
          </View>
        </View>

        {j.consecutiveFailures > 0 ? (
          <Muted style={[styles.warning, { color: theme.destructive }]}>
            {j.consecutiveFailures} failed run{j.consecutiveFailures === 1 ? "" : "s"} in a row
          </Muted>
        ) : null}

        <SectionTitle>Prompt</SectionTitle>
        <Card style={styles.prompt}>
          <Text selectable style={{ color: theme.foreground, fontSize: 15, lineHeight: 22 }}>
            {j.prompt}
          </Text>
        </Card>

        <SectionTitle>Details</SectionTitle>
        <Card>
          <Row label="Repository" value={j.repo === NEW_REPOSITORY ? "New repository" : `${j.repo} @ ${j.baseBranch}`} icon="git-branch" />
          <Row label="Agent" value={`${isAgent(j.agent) ? agentLabels[j.agent] : j.agent} · ${modelLabel(j.agent, j.model)}`} icon="cpu" />
          <Row label="Trigger" value={scheduleLabel(j)} icon={j.triggerType === "incoming" ? "zap" : "repeat"} />
          {j.triggerType === "interval" && j.enabled ? (
            <Row label="Next run" value={new Date(j.nextRunAt).toLocaleString()} icon="calendar" />
          ) : null}
          <Row label="Open a PR" value={j.autoPR ? "Yes" : "No"} icon="git-pull-request" last />
        </Card>

        <SectionTitle>Runs</SectionTitle>
        <Card>
          {runs.data?.length ? (
            runs.data.map((r, i) => <RunRow key={r.id} run={r} last={i === runs.data!.length - 1} />)
          ) : (
            <Muted style={styles.noRuns}>{runs.isLoading ? "Loading…" : "No runs yet."}</Muted>
          )}
        </Card>
      </ScrollView>
    </>
  )
}

function RunRow({ run, last }: { run: ScheduledJobRun; last: boolean }) {
  const theme = useTheme()
  return (
    <Pressable
      disabled={!run.chatId}
      onPress={() => run.chatId && router.push({ pathname: "/chat/[id]", params: { id: run.chatId } })}
      style={({ pressed }) => [
        styles.run,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
        { backgroundColor: pressed ? theme.accent : "transparent" },
      ]}
    >
      <View style={styles.flex}>
        <View style={styles.runTop}>
          <RunStatusBadge status={run.status} />
          <Text style={{ color: theme.foreground, fontSize: 14 }}>{timeAgo(run.startedAt)}</Text>
          {run.completedAt ? (
            <Muted>· {durationLabel(run.completedAt - run.startedAt)}</Muted>
          ) : null}
        </View>
        {run.error ? (
          <Text numberOfLines={2} style={{ color: theme.destructive, fontSize: 13, marginTop: 4 }}>
            {run.error}
          </Text>
        ) : null}
        {run.prUrl ? (
          <Pressable onPress={() => void Linking.openURL(run.prUrl!)} hitSlop={6} style={styles.pr}>
            <Glyph name="git-pull-request" className="size-[13px] text-primary" />
            <Text style={{ color: theme.primary, fontSize: 13 }}>PR #{run.prNumber}</Text>
          </Pressable>
        ) : null}
      </View>
      {run.chatId ? <Glyph name="chevron-right" className="size-[18px] text-muted-foreground" /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 48 },
  actions: { flexDirection: "row", gap: 12, alignItems: "stretch" },
  enabled: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 12,
    paddingRight: 6,
  },
  warning: { marginTop: 12 },
  prompt: { padding: 14 },
  noRuns: { padding: 14 },
  run: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  runTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  pr: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
})
