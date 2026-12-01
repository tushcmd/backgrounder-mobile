import Constants from "expo-constants"
import { useState } from "react"
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"
import { PickerSheet, type PickerItem } from "@/components/PickerSheet"
import { Card, Muted, Row, SectionTitle } from "@/components/ui"
import { useCredits, useSessionUser, useSettings, useUpdateSettings } from "@/hooks/queries"
import { useAuth } from "@/lib/auth"
import { useTheme } from "@/lib/theme"
import type { UserSettings } from "@/lib/types"
import {
  ALL_AGENTS,
  agentIsReady,
  agentLabels,
  agentModels,
  hasCredentialsForModel,
  isAgent,
  modelLabel,
  resolveModelForAgent,
} from "@/lib/vendor/agents"

const PR_DESCRIPTIONS: { key: UserSettings["defaultPrDescriptionType"]; label: string }[] = [
  { key: "short", label: "Short summary" },
  { key: "long", label: "Detailed" },
  { key: "commits", label: "List of commits" },
  { key: "none", label: "No description" },
]

export default function SettingsTab() {
  const theme = useTheme()
  const { state, signOut } = useAuth()
  const user = useSessionUser()
  const settings = useSettings()
  const credits = useCredits()
  const update = useUpdateSettings()
  const [picker, setPicker] = useState<null | "agent" | "model" | "pr">(null)

  const s = settings.data?.settings
  const flags = settings.data?.credentialFlags
  const agent = isAgent(s?.defaultAgent) ? s.defaultAgent : "opencode"
  const serverUrl = state.status === "signedIn" ? state.serverUrl : ""

  const save = (patch: Partial<UserSettings>) =>
    update.mutate(patch, { onError: (e) => Alert.alert("Couldn't save", e.message) })

  const agentItems: PickerItem[] = ALL_AGENTS.filter((a) => a !== "eliza" || s?.elizaEnabled).map((a) => ({
    key: a,
    label: agentLabels[a],
    ready: agentIsReady(a, flags),
    sublabel: agentIsReady(a, flags) ? "Ready" : "Needs an API key on the web app",
  }))
  const modelItems: PickerItem[] = (agentModels[agent] ?? []).map((m) => ({
    key: m.value,
    label: m.label,
    disabled: !hasCredentialsForModel(m, flags, agent),
    disabledReason: "Add the provider's key on the web app",
  }))

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "You'll need to sign in with GitHub again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ])

  const refreshing = settings.isRefetching || credits.isRefetching
  const balance = credits.data?.balanceUsd ?? settings.data?.creditBalanceUsd

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={theme.mutedForeground}
          onRefresh={() => {
            void settings.refetch()
            void credits.refetch()
            void user.refetch()
          }}
        />
      }
    >
      <SectionTitle>Account</SectionTitle>
      <Card>
        <Row label="Signed in as" value={user.data?.name ?? user.data?.email ?? "…"} icon="github" />
        <Row label="Server" value={serverUrl.replace(/^https?:\/\//, "")} icon="server" last />
      </Card>

      {settings.data?.creditsMode !== "none" ? (
        <>
          <SectionTitle>Credits</SectionTitle>
          <Card style={styles.creditsCard}>
            <Text style={[styles.balance, { color: (balance ?? 0) < 0 ? theme.destructive : theme.foreground }]}>
              {balance == null ? "…" : formatUsd(balance)}
            </Text>
            <Muted>Shared balance for free agent usage</Muted>
            {credits.data?.transactions.slice(0, 5).map((tx) => (
              <View key={tx.id} style={[styles.tx, { borderTopColor: theme.border }]}>
                <Text numberOfLines={1} style={[styles.txLabel, { color: theme.foreground }]}>
                  {tx.description ?? tx.type}
                </Text>
                <Text style={{ color: tx.amountUsd < 0 ? theme.mutedForeground : theme.primary, fontVariant: ["tabular-nums"] }}>
                  {tx.amountUsd > 0 ? "+" : ""}
                  {formatUsd(tx.amountUsd)}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>New chats</SectionTitle>
      <Card>
        <Row label="Default agent" value={agentLabels[agent]} icon="cpu" onPress={() => setPicker("agent")} />
        <Row
          label="Default model"
          value={modelLabel(agent, resolveModelForAgent(agent, flags, s?.defaultModel))}
          icon="layers"
          onPress={() => setPicker("model")}
        />
        <Row
          label="PR description"
          value={PR_DESCRIPTIONS.find((p) => p.key === s?.defaultPrDescriptionType)?.label ?? "Short summary"}
          icon="git-pull-request"
          onPress={() => setPicker("pr")}
          last
        />
      </Card>
      <Muted style={styles.hint}>API keys and agent credentials are managed on the web app.</Muted>

      <SectionTitle>Session</SectionTitle>
      <Card>
        <Row label="Sign out" icon="log-out" destructive onPress={confirmSignOut} last />
      </Card>

      <Muted style={styles.version}>Background Agents mobile {Constants.expoConfig?.version ?? ""}</Muted>

      <PickerSheet
        visible={picker === "agent"}
        title="Default agent"
        items={agentItems}
        selectedKey={agent}
        onClose={() => setPicker(null)}
        onSelect={(key) => {
          if (!isAgent(key)) return
          // Saved as a pair, like the web app does.
          save({ defaultAgent: key, defaultModel: resolveModelForAgent(key, flags) })
        }}
      />
      <PickerSheet
        visible={picker === "model"}
        title={`Default model · ${agentLabels[agent]}`}
        items={modelItems}
        selectedKey={resolveModelForAgent(agent, flags, s?.defaultModel)}
        onClose={() => setPicker(null)}
        onSelect={(key) => save({ defaultAgent: agent, defaultModel: key })}
      />
      <PickerSheet
        visible={picker === "pr"}
        title="PR description"
        items={PR_DESCRIPTIONS.map((p) => ({ key: p.key, label: p.label }))}
        selectedKey={s?.defaultPrDescriptionType ?? "short"}
        onClose={() => setPicker(null)}
        onSelect={(key) => save({ defaultPrDescriptionType: key as UserSettings["defaultPrDescriptionType"] })}
      />
    </ScrollView>
  )
}

function formatUsd(value: number): string {
  const sign = value < 0 ? "-" : ""
  return `${sign}$${Math.abs(value).toFixed(2)}`
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48 },
  creditsCard: { padding: 16, gap: 4 },
  balance: { fontSize: 32, fontWeight: "700", fontVariant: ["tabular-nums"] },
  tx: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    marginTop: 10,
  },
  txLabel: { flex: 1, fontSize: 14 },
  hint: { marginTop: 8, marginHorizontal: 4 },
  version: { textAlign: "center", marginTop: 32 },
})
