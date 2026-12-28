// The web app's MobileCommandsMenu: git commands, then Share chat.

import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ScrollView, Share, View } from "react-native"
import { Alert } from "@/lib/alert"
import { BottomSheet, SheetRow } from "@/components/BottomSheet"
import { Button } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import { chatKey, useBranchChat } from "@/hooks/queries"
import { useApi } from "@/lib/auth"
import { chatTitle } from "@/lib/chat-tree"
import { openChat } from "@/lib/nav"
import { NEW_REPOSITORY, type ChatDetail, type ConflictState } from "@/lib/types"
import { RowsSkeleton } from "@/components/skeletons"

export type GitCommand = "merge" | "rebase" | "pr" | "squash"

export function CommandsSheet({
  visible,
  onClose,
  chat,
  conflict,
  onGit,
  onAbort,
}: {
  visible: boolean
  onClose: () => void
  chat: ChatDetail
  conflict: ConflictState
  onGit: (command: GitCommand) => void
  onAbort: () => void
}) {
  const api = useApi()
  const queryClient = useQueryClient()
  const branch = useBranchChat()
  const [sharing, setSharing] = useState(false)
  const [busy, setBusy] = useState(false)
  const hasRepo = chat.repo !== NEW_REPOSITORY
  const inConflict = conflict.inMerge || conflict.inRebase
  const blocked = chat.activeAssistantMessageId
    ? "Wait for the agent to finish"
    : !chat.branch || !chat.sandboxId
      ? "Send a message first"
      : null
  const url = chat.shareId ? `${api.baseUrl}/share/${chat.shareId}` : null

  const close = () => {
    setSharing(false)
    onClose()
  }
  const pick = (command: GitCommand) => {
    close()
    onGit(command)
  }
  const setShareId = (shareId: string | null) => {
    queryClient.setQueryData<ChatDetail>(chatKey(chat.id), (c) => (c ? { ...c, shareId } : c))
  }
  const withBusy = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      Alert.alert("Sharing failed", e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  // Like the web app, opening the share panel creates the link straight away.
  const openShare = () => {
    setSharing(true)
    if (!chat.shareId) void withBusy(async () => setShareId((await api.shareChat(chat.id)).shareId))
  }

  return (
    <BottomSheet visible={visible} title={sharing ? "Share chat" : "Commands"} onClose={close}>
      <ScrollView contentContainerClassName="py-2">
        {sharing ? (
          <View className="gap-3 px-4 pb-2">
            {url ? (
              <>
                <Text className="text-sm text-muted-foreground">
                  Anyone with this link can view this chat read-only, including new messages.
                </Text>
                <Text selectable className="rounded-md border border-border bg-muted p-3 text-sm">
                  {url}
                </Text>
                <Button onPress={() => void Share.share({ message: url, title: chatTitle(chat) })}>
                  <Text>Share link</Text>
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onPress={() =>
                    void withBusy(async () => {
                      await api.unshareChat(chat.id)
                      setShareId(null)
                      setSharing(false)
                    })
                  }
                >
                  <Text className="text-destructive">Stop sharing</Text>
                </Button>
              </>
            ) : busy ? (
              <RowsSkeleton count={2} />
            ) : (
              <Button variant="outline" onPress={openShare}>
                <Text>Try again</Text>
              </Button>
            )}
          </View>
        ) : (
          <>
            {hasRepo ? (
              <>
                <Heading>Git Commands</Heading>
                {inConflict ? (
                  <SheetRow
                    icon="x-circle"
                    label="Abort"
                    description="Abort the current merge or rebase"
                    destructive
                    onPress={() => {
                      close()
                      onAbort()
                    }}
                  />
                ) : (
                  <>
                    <SheetRow icon="git-merge" label="Merge" description={blocked ?? "Merge this branch into another"} disabled={!!blocked} onPress={() => pick("merge")} />
                    <SheetRow icon="git-branch" label="Rebase" description={blocked ?? "Rebase this branch onto another"} disabled={!!blocked} onPress={() => pick("rebase")} />
                    <SheetRow icon="git-pull-request" label="Pull Request" description={blocked ?? "Create a pull request"} disabled={!!blocked} onPress={() => pick("pr")} />
                    <SheetRow icon="git-commit" label="Squash" description={blocked ?? "Squash commits into one"} disabled={!!blocked} onPress={() => pick("squash")} />
                    <SheetRow
                      icon="git-branch-plus"
                      label="Branch"
                      description="Create a new chat from here"
                      disabled={branch.isPending}
                      onPress={() =>
                        branch.mutate(chat, {
                          onSuccess: (c) => {
                            close()
                            openChat(c.id)
                          },
                          onError: (e) => Alert.alert("Couldn't branch", e.message),
                        })
                      }
                    />
                  </>
                )}
              </>
            ) : null}
            <Heading>Actions</Heading>
            <SheetRow
              icon="share"
              label="Share chat"
              description={chat.shareId ? "Public link is active" : "Create a public read-only link"}
              onPress={openShare}
            />
          </>
        )}
      </ScrollView>
    </BottomSheet>
  )
}

function Heading({ children }: { children: string }) {
  return <Text className="px-4 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">{children}</Text>
}
