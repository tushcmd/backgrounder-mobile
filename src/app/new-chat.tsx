import { router } from "expo-router"
import { useMemo, useState } from "react"
import { ActivityIndicator, Alert, ScrollView } from "react-native"
import { KeyboardAvoidingView } from "@/components/keyboard"
import { Button, Group, Row, SectionTitle, Text } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { PickerSheet, type PickerItem } from "@/components/PickerSheet"
import { Textarea } from "@/components/rn/textarea"
import { useBranches, useCreateChat, useRepos, useSettings } from "@/hooks/queries"
import { NEW_REPOSITORY } from "@/lib/types"
import { PAGE, cn } from "@/lib/utils"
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

type Picker = null | "repo" | "branch" | "agent" | "model"

export default function NewChatScreen() {
  const settings = useSettings()
  const create = useCreateChat()
  const [picker, setPicker] = useState<Picker>(null)

  const [repo, setRepo] = useState<string | null>(null)
  const [baseBranch, setBaseBranch] = useState<string | null>(null)
  const [agentChoice, setAgent] = useState<Agent | null>(null)
  const [modelChoice, setModel] = useState<string | null>(null)
  const [prompt, setPrompt] = useState("")

  const repos = useRepos(true)
  const branches = useBranches(repo && repo !== NEW_REPOSITORY ? repo : null)
  const flags = settings.data?.credentialFlags
  const s = settings.data?.settings

  // Start from the user's saved defaults, like the web app; explicit picks win.
  const defaultAgent: Agent | null = !settings.data
    ? null
    : isAgent(s?.defaultAgent) && agentIsReady(s.defaultAgent, flags)
      ? s.defaultAgent
      : "opencode"
  const agent = agentChoice ?? defaultAgent
  const model =
    modelChoice ?? (agent ? resolveModelForAgent(agent, flags, agent === s?.defaultAgent ? s?.defaultModel : null) : null)

  const allRepos = useMemo(() => repos.data?.pages.flatMap((p) => p.repos) ?? [], [repos.data])

  const repoItems: PickerItem[] = allRepos.map((r) => ({
    key: r.full_name,
    label: r.full_name,
    sublabel: [r.private ? "Private" : "Public", r.description].filter(Boolean).join(" · "),
  }))
  const branchItems: PickerItem[] = (branches.data ?? []).map((b) => ({
    key: b.name,
    label: b.name,
    sublabel: b.protected ? "Protected" : undefined,
  }))
  const agentItems: PickerItem[] = ALL_AGENTS.filter((a) => a !== "eliza" || s?.elizaEnabled).map((a) => {
    const ready = agentIsReady(a, flags)
    return { key: a, label: agentLabels[a], ready, disabled: !ready, disabledReason: "Add an API key on the web app" }
  })
  const modelItems: PickerItem[] = agent
    ? (agentModels[agent] ?? []).map((m) => ({
        key: m.value,
        label: m.label,
        disabled: !hasCredentialsForModel(m, flags, agent),
        disabledReason: "Add the provider's key on the web app",
      }))
    : []

  const selectRepo = (key: string) => {
    setRepo(key)
    const found = allRepos.find((r) => r.full_name === key)
    setBaseBranch(key === NEW_REPOSITORY ? null : found?.default_branch ?? "main")
  }

  const canStart = !!repo && !!agent && !!model && prompt.trim().length > 0 && !create.isPending

  const start = () => {
    if (!repo || !agent || !model) return
    create.mutate(
      {
        body: { repo, baseBranch: baseBranch ?? undefined, agent, model },
        prompt: prompt.trim(),
      },
      {
        onSuccess: (chatId) => {
          router.dismiss()
          router.push({ pathname: "/chat/[id]", params: { id: chatId } })
        },
        onError: (e) => Alert.alert("Couldn't start the chat", e.message),
      }
    )
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView contentContainerClassName={cn(PAGE, "p-4 pb-12")} keyboardShouldPersistTaps="handled">
        <SectionTitle>Where</SectionTitle>
        <Group>
          <Row
            label="Repository"
            value={repo === NEW_REPOSITORY ? "New repository" : repo ?? "Choose…"}
            icon="book"
            onPress={() => setPicker("repo")}
          />
          <Row
            label="Base branch"
            value={repo === NEW_REPOSITORY ? "—" : baseBranch ?? "—"}
            icon="git-branch"
            onPress={repo && repo !== NEW_REPOSITORY ? () => setPicker("branch") : undefined}
            last
          />
        </Group>

        <SectionTitle>Agent</SectionTitle>
        <Group>
          <Row label="Agent" value={agent ? agentLabels[agent] : "…"} icon="cpu" onPress={() => setPicker("agent")} />
          <Row
            label="Model"
            value={agent ? modelLabel(agent, model) : "…"}
            icon="layers"
            onPress={agent ? () => setPicker("model") : undefined}
            last
          />
        </Group>

        <SectionTitle>Task</SectionTitle>
        <Textarea
          value={prompt}
          onChangeText={setPrompt}
          placeholder="What should the agent do?"
          className="h-auto min-h-[140px] rounded-lg bg-card p-3.5 text-[15px] leading-[22px]"
        />
        <Text className="text-[13px] text-muted-foreground mx-1 mt-2">The agent works on a new branch in its own sandbox.</Text>

        <Button onPress={start} disabled={!canStart} className="mt-6">
          {create.isPending ? (
            <ActivityIndicator colorClassName="accent-primary-foreground" />
          ) : (
            <>
              <Glyph name="play" className="size-4" />
              <Text>Start agent</Text>
            </>
          )}
        </Button>
      </ScrollView>

      <PickerSheet
        visible={picker === "repo"}
        title="Repository"
        items={repoItems}
        header={[{ key: NEW_REPOSITORY, label: "New repository", sublabel: "Start without a GitHub repo" }]}
        selectedKey={repo}
        onSelect={selectRepo}
        onClose={() => setPicker(null)}
        loading={repos.isLoading || repos.isFetchingNextPage}
        error={repos.error?.message}
        onEndReached={() => repos.hasNextPage && !repos.isFetchingNextPage && void repos.fetchNextPage()}
        searchPlaceholder="Search repositories"
      />
      <PickerSheet
        visible={picker === "branch"}
        title="Base branch"
        items={branchItems}
        selectedKey={baseBranch}
        onSelect={setBaseBranch}
        onClose={() => setPicker(null)}
        loading={branches.isLoading}
        error={branches.error?.message}
        searchPlaceholder="Search branches"
      />
      <PickerSheet
        visible={picker === "agent"}
        title="Agent"
        items={agentItems}
        selectedKey={agent}
        onSelect={(key) => {
          if (!isAgent(key)) return
          setAgent(key)
          setModel(null)
        }}
        onClose={() => setPicker(null)}
      />
      <PickerSheet
        visible={picker === "model"}
        title={agent ? `Model · ${agentLabels[agent]}` : "Model"}
        items={modelItems}
        selectedKey={model}
        onSelect={setModel}
        onClose={() => setPicker(null)}
      />
    </KeyboardAvoidingView>
  )
}
