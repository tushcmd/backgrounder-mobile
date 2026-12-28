// Merge, Rebase, Pull Request and Squash dialogs, following the web app's
// git-dialogs: pick the other branch, confirm, and the server posts the result
// into the chat.

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ActivityIndicator, Linking, Pressable, View } from "react-native"
import { Alert } from "@/lib/alert"
import type { GitCommand } from "@/components/CommandsSheet"
import { Glyph } from "@/components/icons"
import { PickerSheet } from "@/components/PickerSheet"
import { Button } from "@/components/rn/button"
import { Checkbox } from "@/components/rn/checkbox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/rn/dialog"
import { Text } from "@/components/rn/text"
import { chatKey, chatsKey, useBranches, useChats, useSettings } from "@/hooks/queries"
import { useApi } from "@/lib/auth"
import { chatTitle } from "@/lib/chat-tree"
import { gitAction } from "@/lib/git"
import { success } from "@/lib/haptics"
import type { ChatDetail, ConflictState, UserSettings } from "@/lib/types"

const COPY: Record<GitCommand, { title: string; source: string; target: string; action: string }> = {
  merge: { title: "Merge Branch", source: "From chat", target: "Into chat", action: "Merge" },
  rebase: { title: "Rebase Branch", source: "Rebase", target: "Onto branch", action: "Rebase" },
  pr: { title: "Create Pull Request", source: "From chat", target: "Into branch", action: "Create PR" },
  squash: { title: "Squash Commits", source: "Branch", target: "Since", action: "Squash" },
}

const PR_TYPES: { key: UserSettings["defaultPrDescriptionType"]; label: string }[] = [
  { key: "short", label: "Short" },
  { key: "long", label: "Long" },
  { key: "commits", label: "Commits" },
  { key: "none", label: "None" },
]

/** Mount only while open, so every opening starts from fresh choices. */
export function GitDialog({
  command,
  chat,
  onClose,
  onConflict,
}: {
  command: GitCommand
  chat: ChatDetail
  onClose: () => void
  onConflict: (conflict: ConflictState) => void
}) {
  const api = useApi()
  const queryClient = useQueryClient()
  const chats = useChats()
  const settings = useSettings()
  const branches = useBranches(chat.repo)
  const [owner, repo] = chat.repo.split("/")
  const [picked, setPicked] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [squashMerge, setSquashMerge] = useState(false)
  const [prType, setPrType] = useState<UserSettings["defaultPrDescriptionType"] | null>(null)
  const [busy, setBusy] = useState(false)

  const names = (branches.data ?? []).map((b) => b.name).filter((n) => n !== chat.branch)
  const target = command === "squash" ? chat.baseBranch : picked ?? (names.includes(chat.baseBranch) ? chat.baseBranch : names[0] ?? null)
  const chatOn = (branch: string) => chats.data?.find((c) => c.id !== chat.id && c.repo === chat.repo && c.branch === branch)
  const label = (branch: string) => {
    const other = chatOn(branch)
    return other ? chatTitle(other) : branch
  }

  const ahead = useQuery({
    queryKey: ["compare", chat.repo, chat.baseBranch, chat.branch],
    queryFn: async () => (await api.compare({ owner, repo, base: chat.baseBranch, head: chat.branch! })).ahead_by,
    enabled: command === "squash",
    staleTime: 0,
  })

  const merge = async (into: string) => {
    const other = chatOn(into)
    if (other?.activeAssistantMessageId) throw new Error(`"${chatTitle(other)}" is still running. Merge once it finishes.`)
    const res = await gitAction(api, chat, "merge", {
      targetBranch: into,
      squash: squashMerge,
      targetSandboxId: other?.sandboxId ?? null,
      sourceName: chatTitle(chat),
      targetName: label(into),
    })
    if (!res.done) return onConflict(res.conflict)
    // Same follow-ups as the web app.
    if (res.needsSync && other) await api.updateChat(other.id, { needsSync: true })
    if (!chat.parentChatId) await api.updateChat(chat.id, { baseBranch: into })
  }

  const run = async () => {
    if (!target || !chat.branch || !chat.sandboxId) return
    setBusy(true)
    try {
      if (command === "merge") await merge(target)
      else if (command === "rebase") {
        const res = await gitAction(api, chat, "rebase", { targetBranch: target })
        if (!res.done) onConflict(res.conflict)
      } else if (command === "pr") {
        const pr = await api.createPullRequest({
          owner,
          repo,
          head: chat.branch,
          base: target,
          chatId: chat.id,
          descriptionType: prType ?? settings.data?.settings.defaultPrDescriptionType,
        })
        Alert.alert(`PR #${pr.number} opened`, pr.title, [
          { text: "Close", style: "cancel" },
          { text: "Open on GitHub", onPress: () => void Linking.openURL(pr.url) },
        ])
      } else {
        const res = await api.squash({ owner, repo, head: chat.branch, base: target, sandboxId: chat.sandboxId, chatId: chat.id })
        if (res.warning) Alert.alert("Squashed", res.warning)
      }
      success()
    } catch (e) {
      Alert.alert(`${COPY[command].action} failed`, e instanceof Error ? e.message : String(e))
    } finally {
      void queryClient.invalidateQueries({ queryKey: chatKey(chat.id) })
      void queryClient.invalidateQueries({ queryKey: chatsKey })
      onClose()
    }
  }

  const tooFew = command === "squash" && (ahead.data ?? 0) < 2
  const copy = COPY[command]

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
        <DialogContent className="w-[340px]">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
          </DialogHeader>

          <Field label={copy.source} value={chatTitle(chat)} />
          <Field
            label={copy.target}
            value={target ? label(target) : branches.isLoading ? "Loading…" : "No other branches"}
            onPress={command === "squash" || !names.length ? undefined : () => setPicking(true)}
          />

          {command === "merge" ? (
            <Pressable onPress={() => setSquashMerge((v) => !v)} className="flex-row items-center gap-2">
              <Checkbox checked={squashMerge} onCheckedChange={setSquashMerge} />
              <Text className="text-base text-muted-foreground">Squash commits</Text>
            </Pressable>
          ) : null}

          {command === "pr" ? (
            <View className="gap-1.5">
              <Text className="text-sm text-muted-foreground">Description</Text>
              <View className="flex-row gap-2">
                {PR_TYPES.map((t) => {
                  const on = t.key === (prType ?? settings.data?.settings.defaultPrDescriptionType ?? "short")
                  return (
                    <Button key={t.key} size="sm" variant={on ? "default" : "outline"} className="px-2.5" onPress={() => setPrType(t.key)}>
                      <Text>{t.label}</Text>
                    </Button>
                  )
                })}
              </View>
            </View>
          ) : null}

          {command === "squash" ? (
            <Text className="text-sm text-muted-foreground">
              {ahead.isLoading
                ? "Counting commits…"
                : ahead.error
                  ? ahead.error.message
                  : tooFew
                    ? "You need at least 2 commits to squash."
                    : `${ahead.data} commits will become one. This rewrites the branch on GitHub.`}
            </Text>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onPress={onClose} disabled={busy}>
              <Text>Cancel</Text>
            </Button>
            <Button onPress={() => void run()} disabled={busy || !target || tooFew}>
              {busy ? <ActivityIndicator colorClassName="accent-primary-foreground" /> : <Text>{copy.action}</Text>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PickerSheet
        visible={picking}
        title={copy.target}
        items={names.map((n) => ({ key: n, label: label(n), sublabel: label(n) === n ? undefined : n }))}
        selectedKey={target}
        onSelect={setPicked}
        onClose={() => setPicking(false)}
        searchPlaceholder="Search branches"
      />
    </>
  )
}

function Field({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm text-muted-foreground">{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        className="h-11 flex-row items-center gap-2 rounded-md border border-border px-3 active:bg-accent"
      >
        <Text numberOfLines={1} className="flex-1 text-base">
          {value}
        </Text>
        {onPress ? <Glyph name="chevron-down" className="size-4 text-muted-foreground" /> : null}
      </Pressable>
    </View>
  )
}
