// The web app's mobile composer: a bordered card with the prompt, then a row of
// repo / branch / MCP chips and a row with agent, model, mode and send.

import type { Attachment } from "@/lib/attachments"
import { useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native"
import { Glyph, type IconName } from "@/components/icons"
import { PickerSheet, type PickerItem } from "@/components/PickerSheet"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/rn/text"
import { SafeAreaView } from "@/components/safe-area"
import { useSettings } from "@/hooks/queries"
import { tap } from "@/lib/haptics"
import { cn } from "@/lib/utils"
import {
  ALL_AGENTS,
  type Agent,
  agentIsReady,
  agentLabels,
  agentModels,
  hasCredentialsForModel,
  isAgent,
  modelLabel,
  resolveModelForAgent,
} from "@/lib/vendor/agents"

export function Composer({
  value,
  onChangeText,
  placeholder,
  onSend,
  canSend,
  sending,
  onStop,
  stopping,
  chips,
  agent,
  model,
  onAgentModel,
  planMode,
  onPlanMode,
  locked,
  attachments = [],
  onAttach,
  onRemoveAttachment,
}: {
  value: string
  onChangeText: (v: string) => void
  placeholder: string
  onSend: () => void
  canSend: boolean
  sending: boolean
  /** Set while an agent turn is running: the send button becomes Stop. */
  onStop?: () => void
  stopping?: boolean
  chips: React.ReactNode
  agent: string | null
  model: string | null
  onAgentModel: (agent: Agent, model: string) => void
  planMode: boolean
  onPlanMode: (on: boolean) => void
  /** Agent, model and mode can't change mid-turn. */
  locked?: boolean
  attachments?: Attachment[]
  /** Opens the Photos / Files chooser. Omit to hide the paperclip. */
  onAttach?: () => void
  onRemoveAttachment?: (uri: string) => void
}) {
  const settings = useSettings()
  const flags = settings.data?.credentialFlags
  const [sheet, setSheet] = useState<null | "agent" | "model">(null)
  const known = isAgent(agent) ? agent : null

  const agentItems: PickerItem[] = ALL_AGENTS.filter((a) => a !== "eliza" || settings.data?.settings.elizaEnabled).map((a) => {
    const ready = agentIsReady(a, flags)
    return { key: a, label: agentLabels[a], ready, disabled: !ready, disabledReason: "Add an API key on desktop" }
  })
  const modelItems: PickerItem[] = known
    ? (agentModels[known] ?? []).map((m) => ({
        key: m.value,
        label: m.label,
        disabled: !hasCredentialsForModel(m, flags, known),
        disabledReason: "Add the provider's key on desktop",
      }))
    : []

  return (
    <SafeAreaView edges={["bottom"]} className="bg-background">
      <View className="w-full max-w-[768px] self-center px-3 pb-2 pt-1">
        <View className="rounded-xl border border-border bg-card">
          <Input
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            multiline
            textAlignVertical="top"
            className="h-auto max-h-[140px] min-h-[52px] border-0 bg-transparent px-3 py-2.5 text-base shadow-none dark:bg-transparent"
          />
          {attachments.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5 px-2 pb-1.5">
              {attachments.map((a) => (
                <View key={a.uri} className="h-8 max-w-[200px] flex-row items-center gap-1.5 rounded-md bg-muted pl-2 pr-1">
                  <Glyph name="file-text" className="size-3.5 text-muted-foreground" />
                  <Text numberOfLines={1} className="shrink text-xs">
                    {a.name}
                  </Text>
                  <Pressable onPress={() => onRemoveAttachment?.(a.uri)} accessibilityLabel={`Remove ${a.name}`} className="size-6 items-center justify-center rounded active:bg-accent">
                    <Glyph name="x" className="size-3.5 text-muted-foreground" />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}
          <View className="flex-row items-center gap-1 px-2 pb-1">{chips}</View>
          <View className="flex-row items-center gap-1 border-t border-border/50 px-2 py-1.5">
            {onAttach && !onStop ? (
              <Pressable onPress={onAttach} accessibilityLabel="Attach files" className="size-9 items-center justify-center rounded-md active:bg-accent">
                <Glyph name="paperclip" className="size-4 text-muted-foreground" />
              </Pressable>
            ) : null}
            <Chip icon="cpu" label={known ? agentLabels[known] : agent ?? "Agent"} onPress={locked ? undefined : () => setSheet("agent")} chevron />
            <Chip
              icon="layers"
              label={known ? modelLabel(known, model) : model ?? "Model"}
              onPress={locked || !known ? undefined : () => setSheet("model")}
              chevron
            />
            <View className="flex-1" />
            <Chip
              icon={planMode ? "list-checks" : "pencil"}
              label={planMode ? "Plan" : "Edit"}
              fixed
              onPress={
                locked
                  ? undefined
                  : () => {
                      tap()
                      onPlanMode(!planMode)
                    }
              }
            />
            <Pressable
              onPress={onStop ?? onSend}
              disabled={onStop ? stopping : !canSend}
              accessibilityLabel={onStop ? "Stop agent" : "Send"}
              className={cn(
                "size-9 items-center justify-center rounded-md",
                onStop ? "bg-destructive" : "bg-primary",
                (onStop ? stopping : !canSend) && "opacity-40"
              )}
            >
              {sending ? (
                <ActivityIndicator colorClassName="accent-primary-foreground" />
              ) : (
                <Glyph name={onStop ? "square" : "arrow-up"} className={cn("size-4", onStop ? "text-white" : "text-primary-foreground")} />
              )}
            </Pressable>
          </View>
        </View>
      </View>

      <PickerSheet
        visible={sheet === "agent"}
        title="Select Agent"
        items={agentItems}
        selectedKey={agent}
        onSelect={(key) => isAgent(key) && onAgentModel(key, resolveModelForAgent(key, flags))}
        onClose={() => setSheet(null)}
      />
      <PickerSheet
        visible={sheet === "model"}
        title="Select Model"
        items={modelItems}
        selectedKey={model}
        onSelect={(key) => known && onAgentModel(known, key)}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  )
}

export function Chip({
  icon,
  label,
  onPress,
  chevron,
  fixed,
}: {
  icon: IconName
  label: string
  onPress?: () => void
  chevron?: boolean
  /** Never squeeze this chip; its neighbours truncate instead. */
  fixed?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={cn("h-9 flex-row items-center gap-1.5 rounded-md px-1.5 active:bg-accent", fixed ? "shrink-0" : "shrink")}
    >
      <Glyph name={icon} className="size-4 text-muted-foreground" />
      <Text numberOfLines={1} className="shrink text-sm text-muted-foreground">
        {label}
      </Text>
      {chevron && onPress ? <Glyph name="chevron-down" className="size-3.5 text-muted-foreground" /> : null}
    </Pressable>
  )
}
