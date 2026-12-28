import Constants from "expo-constants"
import { useState } from "react"
import { Linking, Pressable, ScrollView, View } from "react-native"
import { Alert } from "@/lib/alert"
import { Switch } from "@/components/rn/switch"
import { Group, refreshControl, Row, SectionTitle, Text } from "@/components/ui"
import { SignedIn } from "@/components/signed-in"
import { ChoiceDialog } from "@/components/ChoiceDialog"
import { Glyph, type IconName } from "@/components/icons"
import { PickerSheet, type PickerItem } from "@/components/PickerSheet"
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
import { useCredits, useSessionUser, useSettings, useUpdateSettings } from "@/hooks/queries"
import { usePullRefresh } from "@/hooks/usePullRefresh"
import { usePush } from "@/hooks/usePush"
import { useAuth } from "@/lib/auth"
import { tap, warn } from "@/lib/haptics"
import { THEME_LABELS, type ThemePref, useThemePref } from "@/lib/theme-pref"
import type { UserSettings } from "@/lib/types"
import { PAGE, cn } from "@/lib/utils"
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

const THEME_OPTIONS: { key: ThemePref; icon: IconName }[] = [
  { key: "system", icon: "monitor" },
  { key: "light", icon: "sun" },
  { key: "dark", icon: "moon" },
]

const PR_DESCRIPTIONS: { key: UserSettings["defaultPrDescriptionType"]; label: string }[] = [
  { key: "short", label: "Short summary" },
  { key: "long", label: "Detailed" },
  { key: "commits", label: "List of commits" },
  { key: "none", label: "No description" },
]

export default function SettingsScreen() {
  return (
    <SignedIn>
      <Settings />
    </SignedIn>
  )
}

const PRIVACY_URL = "https://backgrounder.dev/privacy"
const DOCS_URL = "https://docs.backgrounder.dev"
const LICENSES_URL = "https://github.com/tushcmd/backgrounder-mobile/blob/main/NOTICE"

function Settings() {
  const { state, signOut } = useAuth()
  const user = useSessionUser()
  const settings = useSettings()
  const credits = useCredits()
  const update = useUpdateSettings()
  const [picker, setPicker] = useState<null | "agent" | "model" | "pr">(null)
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)
  const [themePref, setThemePref] = useThemePref()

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
    sublabel: agentIsReady(a, flags) ? "Ready" : "Needs an API key (add on desktop)",
  }))
  const modelItems: PickerItem[] = (agentModels[agent] ?? []).map((m) => ({
    key: m.value,
    label: m.label,
    disabled: !hasCredentialsForModel(m, flags, agent),
    disabledReason: "Add the provider's key on desktop",
  }))

  const pull = usePullRefresh(() => Promise.all([settings.refetch(), credits.refetch(), user.refetch()]))
  const balance = credits.data?.balanceUsd ?? settings.data?.creditBalanceUsd

  return (
    <ScrollView
      contentContainerClassName={cn(PAGE, "p-4 pb-12")}
      refreshControl={refreshControl(pull)}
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
      <Text className="text-[13px] text-muted-foreground mx-1 mt-2">Add API keys and agent credentials on desktop.</Text>

      <SectionTitle>Git</SectionTitle>
      <Group>
        <View className="min-h-12 flex-row items-center gap-3 px-3.5 py-2.5">
          <Glyph name="git-branch" className="size-[18px] text-muted-foreground" />
          <View className="flex-1">
            <Text className="text-[15px]">Enable pre-push hooks</Text>
            <Text className="text-[13px] text-muted-foreground">Run pre-push hooks during autopush. When disabled, autopush uses --no-verify.</Text>
          </View>
          <Switch
            checked={s?.enablePrepushHooks ?? false}
            disabled={!s || update.isPending}
            onCheckedChange={(on) => {
              tap()
              save({ enablePrepushHooks: on })
            }}
          />
        </View>
      </Group>

      <PushSection />

      <SectionTitle>Appearance</SectionTitle>
      <Group>
        <View className="flex-row gap-2 p-2">
          {THEME_OPTIONS.map((o) => {
            const on = themePref === o.key
            return (
              <Pressable
                key={o.key}
                onPress={() => {
                  tap()
                  setThemePref(o.key)
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                className={cn("flex-1 items-center gap-1.5 rounded-lg border py-3", on ? "border-primary bg-primary/10" : "border-border")}
              >
                <Glyph name={o.icon} className={cn("size-5", on ? "text-primary" : "text-muted-foreground")} />
                <Text className={cn("text-[13px]", on && "font-semibold")}>{THEME_LABELS[o.key]}</Text>
              </Pressable>
            )
          })}
        </View>
      </Group>

      <SectionTitle>Session</SectionTitle>
      <Group>
        <Row label="Sign out" icon="log-out" destructive onPress={() => setConfirmingSignOut(true)} last />
      </Group>

      <SectionTitle>About</SectionTitle>
      <Group>
        <Row label="Version" value={Constants.expoConfig?.version ?? ""} icon="info" />
        <Row label="Privacy policy" icon="lock" onPress={() => void Linking.openURL(PRIVACY_URL)} />
        <Row label="Documentation" icon="book-open" onPress={() => void Linking.openURL(DOCS_URL)} />
        <Row label="Open-source licenses" icon="file-text" onPress={() => void Linking.openURL(LICENSES_URL)} last />
      </Group>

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
      <ChoiceDialog
        visible={picker === "pr"}
        title="PR description"
        choices={PR_DESCRIPTIONS.map((p) => ({ key: p.key, label: p.label }))}
        selectedKey={s?.defaultPrDescriptionType ?? "short"}
        onClose={() => setPicker(null)}
        onSelect={(key) => save({ defaultPrDescriptionType: key as UserSettings["defaultPrDescriptionType"] })}
      />

      <AlertDialog open={confirmingSignOut} onOpenChange={setConfirmingSignOut}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>{"You'll need to sign in with GitHub again."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction className="bg-destructive" onPress={() => {
                warn()
                void signOut()
              }}>
              <Text>Sign out</Text>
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

/** The "Push notifications" toggle. What gets sent follows the notification settings on your account. */
function PushSection() {
  const push = usePush()
  const settings = useSettings()
  const update = useUpdateSettings()
  if (!push.supported) return null
  const s = settings.data?.settings
  const save = (patch: Partial<UserSettings>) =>
    update.mutate(patch, { onError: (e) => Alert.alert("Couldn't save", e.message) })
  return (
    <>
      <SectionTitle>Notifications</SectionTitle>
      <Group>
        <View className="min-h-12 flex-row items-center gap-3 px-3.5 py-2.5">
          <Glyph name="bell" className="size-[18px] text-muted-foreground" />
          <View className="flex-1">
            <Text className="text-[15px]">Push notifications</Text>
            <Text className="text-[13px] text-muted-foreground">When an agent finishes or fails</Text>
          </View>
          <Switch
            checked={push.enabled}
            disabled={push.busy || push.blocked}
            onCheckedChange={(on) => {
              tap()
              void (on ? push.enable() : push.disable())
            }}
          />
        </View>
        <View className="min-h-12 flex-row items-center gap-3 border-t border-border px-3.5 py-2.5">
          <View className="size-[18px]" />
          <Text className="flex-1 text-[15px]">When an agent finishes</Text>
          <Switch
            checked={s?.notifyOnAgentFinished ?? true}
            disabled={!s || update.isPending}
            onCheckedChange={(on) => {
              tap()
              save({ notifyOnAgentFinished: on })
            }}
          />
        </View>
        <View className="min-h-12 flex-row items-center gap-3 border-t border-border px-3.5 py-2.5">
          <View className="size-[18px]" />
          <Text className="flex-1 text-[15px]">When an agent commits</Text>
          <Switch
            checked={s?.notifyOnAgentCommitted ?? true}
            disabled={!s || update.isPending}
            onCheckedChange={(on) => {
              tap()
              save({ notifyOnAgentCommitted: on })
            }}
          />
        </View>
      </Group>
      <Text className="mx-1 mt-2 text-[13px] text-muted-foreground">These apply to your whole account, including the web app.</Text>
      {push.blocked ? (
        <View className="mx-1 mt-2 flex-row items-center gap-2">
          <Text className="flex-1 text-[13px] text-muted-foreground">{"Notifications are turned off for Backgrounder in your phone's settings."}</Text>
          <Pressable onPress={() => void Linking.openSettings()} className="rounded-md bg-muted px-3 py-1.5 active:bg-accent">
            <Text className="text-[13px] font-medium">Open settings</Text>
          </Pressable>
        </View>
      ) : push.error ? (
        <Text className="mx-1 mt-2 text-[13px] text-destructive">{push.error}</Text>
      ) : null}
    </>
  )
}
