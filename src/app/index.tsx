// The web app's welcome view: the app opens on an empty chat with the composer.

import { useAttachments } from "@/hooks/useAttachments"
import { useMemo, useState } from "react"
import { View } from "react-native"
import { Alert } from "@/lib/alert"
import { Chip, Composer } from "@/components/Composer"
import { PickerSheet, type PickerItem } from "@/components/PickerSheet"
import { Text } from "@/components/rn/text"
import { Shell } from "@/components/Shell"
import { SignedIn } from "@/components/signed-in"
import { useBranches, useCreateChat, useRepos, useSettings } from "@/hooks/queries"
import { success } from "@/lib/haptics"
import { openChat } from "@/lib/nav"
import { NEW_REPOSITORY } from "@/lib/types"
import { type Agent, agentIsReady, isAgent, resolveModelForAgent } from "@/lib/vendor/agents"

export default function HomeRoute() {
  return (
    <SignedIn>
      <NewChat />
    </SignedIn>
  )
}

function NewChat() {
  const settings = useSettings()
  const create = useCreateChat()
  const [picker, setPicker] = useState<null | "repo" | "branch">(null)
  const [repo, setRepo] = useState(NEW_REPOSITORY)
  const [baseBranch, setBaseBranch] = useState<string | null>(null)
  const [choice, setChoice] = useState<{ agent: Agent; model: string } | null>(null)
  const [planMode, setPlanMode] = useState(false)
  const [prompt, setPrompt] = useState("")
  const attach = useAttachments()

  const repos = useRepos(true)
  const hasRepo = repo !== NEW_REPOSITORY
  const branches = useBranches(hasRepo ? repo : null)
  const flags = settings.data?.credentialFlags
  const s = settings.data?.settings

  // Start from the user's saved defaults, like the web app; explicit picks win.
  const defaultAgent: Agent | null = !settings.data
    ? null
    : isAgent(s?.defaultAgent) && agentIsReady(s.defaultAgent, flags)
      ? s.defaultAgent
      : "opencode"
  const agent = choice?.agent ?? defaultAgent
  const model =
    choice?.model ?? (agent ? resolveModelForAgent(agent, flags, agent === s?.defaultAgent ? s?.defaultModel : null) : null)

  const allRepos = useMemo(() => repos.data?.pages.flatMap((p) => p.repos) ?? [], [repos.data])
  const repoItems: PickerItem[] = allRepos.map((r) => ({
    key: r.full_name,
    label: r.full_name,
    sublabel: [r.private ? "Private" : "Public", r.description].filter(Boolean).join(" · "),
  }))

  const selectRepo = (key: string) => {
    setRepo(key)
    setBaseBranch(key === NEW_REPOSITORY ? null : allRepos.find((r) => r.full_name === key)?.default_branch ?? "main")
  }

  const canSend = !!agent && !!model && (!!prompt.trim() || attach.items.length > 0) && !create.isPending
  const send = () => {
    if (!agent || !model) return
    success()
    create.mutate(
      { body: { repo, baseBranch: baseBranch ?? undefined, agent, model, planModeEnabled: planMode }, prompt: prompt.trim(), files: attach.items },
      {
        onSuccess: (chatId) => {
          setPrompt("")
          attach.clear()
          openChat(chatId)
        },
        onError: (e) => Alert.alert("Couldn't start the chat", e.message),
      }
    )
  }

  return (
    <Shell>
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-center text-2xl font-semibold">What do you want to build?</Text>
      </View>
      <Composer
        value={prompt}
        onChangeText={setPrompt}
        attachments={attach.items}
        onAttach={attach.choose}
        onRemoveAttachment={attach.remove}
        placeholder="Describe a task…"
        onSend={send}
        canSend={canSend}
        sending={create.isPending}
        agent={agent}
        model={model}
        onAgentModel={(a, m) => setChoice({ agent: a, model: m })}
        planMode={planMode}
        onPlanMode={setPlanMode}
        chips={
          <>
            <Chip icon="book" label={hasRepo ? repo.slice(repo.indexOf("/") + 1) : "Repository"} onPress={() => setPicker("repo")} chevron />
            {hasRepo ? <Chip icon="git-branch" label={baseBranch ?? "main"} onPress={() => setPicker("branch")} chevron /> : null}
          </>
        }
      />
      <PickerSheet
        visible={picker === "repo"}
        title="Select Repository"
        items={repoItems}
        header={[{ key: NEW_REPOSITORY, label: "No repository", sublabel: "Start without a GitHub repo" }]}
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
        title="Select Branch"
        items={(branches.data ?? []).map((b) => ({ key: b.name, label: b.name, sublabel: b.protected ? "Protected" : undefined }))}
        selectedKey={baseBranch}
        onSelect={setBaseBranch}
        onClose={() => setPicker(null)}
        loading={branches.isLoading}
        error={branches.error?.message}
        searchPlaceholder="Search branches"
      />
    </Shell>
  )
}
