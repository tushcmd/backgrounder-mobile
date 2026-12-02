import Constants from "expo-constants"
import { useState } from "react"
import { Alert, RefreshControl, ScrollView, View } from "react-native"
import { Group, Row, SectionTitle, Text } from "@/components/ui"
import { PickerSheet, type PickerItem } from "@/components/PickerSheet"
import { useCredits, useSessionUser, useSettings, useUpdateSettings } from "@/hooks/queries"
import { useAuth } from "@/lib/auth"
import type { UserSettings } from "@/lib/types"
import { cn } from "@/lib/utils"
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/rn/alert-dialog"

const PR_DESCRIPTIONS: { key: UserSettings["defaultPrDescriptionType"]; label: string }[] = [
  { key: "short", label: "Short summary" },
  { key: "long", label: "Detailed" },
  { key: "commits", label: "List of commits" },
  { key: "none", label: "No description" },
]

export default function SettingsTab() {
  const { state, signOut } = useAuth()
  const user = useSessionUser()
  const settings = useSettings()
  const credits = useCredits()
  const update = useUpdateSettings()
  const [picker, setPicker] = useState<null | "agent" | "model" | "pr">(null)
  const [showSignOutDialog, setShowSignOutDialog] = useState(false)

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

  const refreshing = settings.isRefetching || credits.isRefetching
  const balance = credits.data?.balanceUsd ?? settings.data?.creditBalanceUsd

  return (
    <ScrollView
      contentContainerClassName="p-4 pb-12"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColorClassName="accent-muted-foreground"
          onRefresh={() => {
            void settings.refetch()
            void credits.refetch()
            void user.refetch()
          }}
        />
      }
    >
      <SectionTitle>Account</SectionTitle>
      <Group>
        <Row label="Signed in as" value={user.data?.name ?? user.data?.email ?? "…"} icon="user" />
        <Row label="Server" value={serverUrl.replace(/^https?:\/\//, "")} icon="server" last />
      </Group>

      {settings.data?.creditsMode !== "none" ? (
        <>
          <SectionTitle>Credits</SectionTitle>
          <Group className="gap-1 p-4">
            <Text className={cn("text-[32px] font-bold tabular-nums", (balance ?? 0) < 0 && "text-destructive")}>
              {balance == null ? "…" : formatUsd(balance)}
            </Text>
            <Text className="text-[13px] text-muted-foreground">Shared balance for free agent usage</Text>
            {credits.data?.transactions.slice(0, 5).map((tx) => (
              <View key={tx.id} className="mt-2.5 flex-row items-center gap-3 border-t border-border pt-2.5">
                <Text numberOfLines={1} className="flex-1 text-sm">
                  {tx.description ?? tx.type}
                </Text>
                <Text className={cn("text-sm tabular-nums", tx.amountUsd < 0 ? "text-muted-foreground" : "text-primary")}>
                  {tx.amountUsd > 0 ? "+" : ""}
                  {formatUsd(tx.amountUsd)}
                </Text>
              </View>
            ))}
          </Group>
        </>
      ) : null}

      <SectionTitle>New chats</SectionTitle>
      <Group>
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
      </Group>
      <Text className="text-[13px] text-muted-foreground mx-1 mt-2">API keys and agent credentials are managed on the web app.</Text>

      <SectionTitle>Session</SectionTitle>
      <Group>
        <Row
          label="Sign out"
          icon="log-out"
          destructive
          onPress={() => setShowSignOutDialog(true)}
          last
        />
      </Group>

      <Text className="text-[13px] text-muted-foreground mt-8 text-center">Background Agents mobile {Constants.expoConfig?.version ?? ""}</Text>

      <PickerSheet
        visible={picker === "agent"}
        title="Default agent"
        items={agentItems}
        selectedKey={agent}
        onClose={() => setPicker(null)}
        onSelect={(key) => {
          if (!isAgent(key)) return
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

      <AlertDialog open={showSignOutDialog} onOpenChange={setShowSignOutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>You&apos;ll need to sign in with GitHub again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onPress={() => setShowSignOutDialog(false)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onPress={() => { void signOut(); setShowSignOutDialog(false); }}>
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScrollView>
  )
}

function formatUsd(value: number): string {
  const sign = value < 0 ? "-" : ""
  return `${sign}$${Math.abs(value).toFixed(2)}`
}