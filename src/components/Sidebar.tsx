// The web app's mobile sidebar: actions, repository filter, chat tree with a
// per-row menu, and the profile footer.

import { router } from "expo-router"
import { useEffect, useMemo, useState } from "react"
import { ActivityIndicator, BackHandler, FlatList, Linking, Pressable, View } from "react-native"
import { Alert } from "@/lib/alert"
import Animated, { FadeIn, FadeOut, SlideInLeft, SlideOutLeft } from "react-native-reanimated"
import { DeleteDialog, RenameDialog } from "@/components/ChatDialogs"
import { Glyph, IconButton, type IconName } from "@/components/icons"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/rn/dropdown-menu"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/rn/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/rn/avatar"
import { Text } from "@/components/rn/text"
import { SafeAreaView } from "@/components/safe-area"
import { refreshControl, StaleBanner } from "@/components/ui"
import { ChatListSkeleton } from "@/components/skeletons"
import { useBranchChat, useChats, useSessionUser, useUpdateChat } from "@/hooks/queries"
import { useMenuInsets } from "@/hooks/useMenuInsets"
import { usePullRefresh } from "@/hooks/usePullRefresh"
import {
  ALL_REPOSITORIES,
  chatTitle,
  DEFAULT_VISIBILITY,
  isRealChat,
  isVisible,
  repoName,
  treeRows,
  type TreeRow,
  type Visibility,
} from "@/lib/chat-tree"
import { useAuth } from "@/lib/auth"
import { tap, warn } from "@/lib/haptics"
import { openChat, openNewChat } from "@/lib/nav"
import { NEW_REPOSITORY, type ChatSummary, type SessionUser } from "@/lib/types"
import { cn } from "@/lib/utils"

const VISIBILITY_LABELS: Record<keyof Visibility, string> = {
  active: "Active chats",
  scheduled: "Scheduled",
  archived: "Archived",
}

export function Sidebar({
  open,
  onClose,
  onSearch,
  currentChatId,
  onCurrentDeleted,
  onHelp,
}: {
  open: boolean
  onClose: () => void
  onSearch: () => void
  currentChatId?: string
  onCurrentDeleted: () => void
  onHelp: () => void
}) {
  const chats = useChats()
  const pull = usePullRefresh(chats.refetch)
  const user = useSessionUser()
  const update = useUpdateChat()
  const branch = useBranchChat()
  const [repo, setRepo] = useState(ALL_REPOSITORIES)
  const [show, setShow] = useState(DEFAULT_VISIBILITY)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [renaming, setRenaming] = useState<ChatSummary | null>(null)
  const [deleting, setDeleting] = useState<ChatSummary | null>(null)

  useEffect(() => {
    if (!open) return
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose()
      return true
    })
    return () => sub.remove()
  }, [open, onClose])

  const rows = useMemo(
    () => treeRows((chats.data ?? []).filter((c) => isVisible(c, repo, show)), collapsed),
    [chats.data, repo, show, collapsed]
  )
  const repos = useMemo(
    () => [...new Set((chats.data ?? []).filter(isRealChat).map((c) => c.repo))].sort(),
    [chats.data]
  )

  const go = (fn: () => void) => {
    onClose()
    fn()
  }
  const patch = (id: string, p: Parameters<typeof update.mutate>[0]["patch"]) =>
    update.mutate({ id, patch: p }, { onError: (e) => Alert.alert("Couldn't update the chat", e.message) })

  return (
    <>
      {open ? (
        <View className="absolute inset-0 z-40">
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} className="absolute inset-0 bg-black/50">
            <Pressable accessibilityLabel="Close menu" className="flex-1" onPress={onClose} />
          </Animated.View>
          <Animated.View
            entering={SlideInLeft.duration(250)}
            exiting={SlideOutLeft.duration(200)}
            className="h-full w-[280px] border-r border-border bg-background"
          >
            <SafeAreaView edges={["top", "bottom"]} className="flex-1">
              <View className="flex-row items-center justify-between px-4 py-2">
                <Text className="text-base font-semibold">Backgrounder</Text>
                <IconButton icon="x" label="Close menu" className="text-muted-foreground" onPress={onClose} />
              </View>

              <View className="px-3 py-1">
                <NavRow icon="square-pen" label="New Chat" onPress={() => go(openNewChat)} />
                <NavRow icon="clock" label="Triggers" onPress={() => go(() => router.push("/triggers"))} />
                <NavRow icon="search" label="Search Chats" onPress={() => go(onSearch)} />
              </View>

              <View className="px-3 pb-1">
                <RepoFilter repo={repo} setRepo={setRepo} show={show} setShow={setShow} repos={repos} />
              </View>

              {chats.error && chats.data ? <StaleBanner updatedAt={chats.dataUpdatedAt} onRetry={() => void chats.refetch()} /> : null}

              <FlatList
                data={rows}
                keyExtractor={(r) => r.chat.id}
                refreshControl={refreshControl(pull)}
                contentContainerClassName="px-3 py-1"
                ListEmptyComponent={
                  chats.isLoading ? (
                    <ChatListSkeleton />
                  ) : (
                    <Text className="px-3 py-4 text-sm text-muted-foreground">{chats.error ? chats.error.message : "No chats"}</Text>
                  )
                }
                renderItem={({ item }) => (
                  <ChatRow
                    row={item}
                    active={item.chat.id === currentChatId}
                    expanded={!collapsed.has(item.chat.id)}
                    onToggle={() =>
                      setCollapsed((s) => {
                        const next = new Set(s)
                        if (!next.delete(item.chat.id)) next.add(item.chat.id)
                        return next
                      })
                    }
                    onPress={() => go(() => item.chat.id !== currentChatId && openChat(item.chat.id))}
                    onRename={() => setRenaming(item.chat)}
                    onPin={() => patch(item.chat.id, { pinned: !item.chat.pinned })}
                    onBranch={() =>
                      branch.mutate(item.chat, {
                        onSuccess: (c) => go(() => openChat(c.id)),
                        onError: (e) => Alert.alert("Couldn't branch", e.message),
                      })
                    }
                    onArchive={() => patch(item.chat.id, { archived: !item.chat.archived })}
                    onDelete={() => setDeleting(item.chat)}
                  />
                )}
              />

              <AccountMenu
                user={user.data}
                onSettings={() => go(() => router.push("/settings"))}
                onHelp={() => go(onHelp)}
              />
            </SafeAreaView>
          </Animated.View>
        </View>
      ) : null}

      <RenameDialog chat={renaming} onClose={() => setRenaming(null)} />
      <DeleteDialog
        chat={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(ids) => currentChatId && ids.includes(currentChatId) && onCurrentDeleted()}
      />
    </>
  )
}

function NavRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap()
        onPress()
      }}
      className="flex-row items-center gap-3 rounded-lg px-3 py-3 active:bg-accent"
    >
      <Glyph name={icon} className="size-5 text-muted-foreground" />
      <Text className="text-base">{label}</Text>
    </Pressable>
  )
}

function RepoFilter({
  repo,
  setRepo,
  show,
  setShow,
  repos,
}: {
  repo: string
  setRepo: (r: string) => void
  show: Visibility
  setShow: (v: Visibility) => void
  repos: string[]
}) {
  const insets = useMenuInsets()
  const options = [ALL_REPOSITORIES, ...repos]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Pressable className="flex-row items-center justify-between rounded-lg px-3 py-2 active:bg-accent">
          <Text numberOfLines={1} className="flex-1 text-sm text-muted-foreground">
            {repoName(repo)}
          </Text>
          <Glyph name="chevron-down" className="size-4 text-muted-foreground" />
        </Pressable>
      </DropdownMenuTrigger>
      <DropdownMenuContent insets={insets} className="w-64">
        {(Object.keys(VISIBILITY_LABELS) as (keyof Visibility)[]).map((key) => (
          <DropdownMenuCheckboxItem
            key={key}
            checked={show[key]}
            onCheckedChange={(v) => setShow({ ...show, [key]: v })}
            closeOnPress={false}
          >
            <Text>{VISIBILITY_LABELS[key]}</Text>
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <FlatList
          className="max-h-64"
          data={options}
          keyExtractor={(r) => r}
          renderItem={({ item }) => (
            <DropdownMenuItem onPress={() => setRepo(item)}>
              <View className="size-4">{item === repo ? <Glyph name="check" className="size-4" /> : null}</View>
              <Text numberOfLines={1} className="flex-1">
                {item === NEW_REPOSITORY || item === ALL_REPOSITORIES ? repoName(item) : item}
              </Text>
            </DropdownMenuItem>
          )}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ChatRow({
  row: { chat, depth, hasChildren },
  active,
  expanded,
  onToggle,
  onPress,
  onRename,
  onPin,
  onBranch,
  onArchive,
  onDelete,
}: {
  row: TreeRow
  active: boolean
  expanded: boolean
  onToggle: () => void
  onPress: () => void
  onRename: () => void
  onPin: () => void
  onBranch: () => void
  onArchive: () => void
  onDelete: () => void
}) {
  const insets = useMenuInsets()
  const running = !!chat.activeAssistantMessageId
  return (
    <View className={cn("flex-row items-center rounded-md", active && "bg-accent")}>
      {/* Indent per branch level; spacers avoid a runtime-built class name. */}
      {Array.from({ length: Math.min(depth, 4) }, (_, i) => (
        <View key={i} className="w-5" />
      ))}
      {hasChildren ? (
        <Pressable onPress={onToggle} hitSlop={8} className="pl-2" accessibilityLabel={expanded ? "Collapse branches" : "Expand branches"}>
          <Glyph name={expanded ? "chevron-down" : "chevron-right"} className="size-3.5" />
        </Pressable>
      ) : null}
      <Pressable onPress={onPress} className="flex-1 flex-row items-center gap-2 py-2.5 pl-3 active:opacity-60">
        <Text numberOfLines={1} className="flex-1 text-sm">
          {chatTitle(chat)}
        </Text>
        {running ? (
          <ActivityIndicator size="small" />
        ) : chat.pinned ? (
          <Glyph name="pin" className="size-3 text-muted-foreground" />
        ) : chat.scheduledJobRun ? (
          <Glyph name={chat.scheduledJobRun.triggerType === "incoming" ? "webhook" : "calendar"} className="size-3 text-muted-foreground" />
        ) : null}
      </Pressable>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Pressable hitSlop={6} className="p-2.5 active:opacity-60" accessibilityLabel="Chat options">
            <Glyph name="more-horizontal" className="size-4 text-muted-foreground" />
          </Pressable>
        </DropdownMenuTrigger>
        <DropdownMenuContent insets={insets} className="w-44" align="end">
          <MenuItem icon="pencil" label="Rename" onPress={onRename} />
          <MenuItem icon={chat.pinned ? "pin-off" : "pin"} label={chat.pinned ? "Unpin" : "Pin"} onPress={onPin} />
          {chat.repo !== NEW_REPOSITORY ? <MenuItem icon="git-branch" label="Branch chat" onPress={onBranch} /> : null}
          <MenuItem
            icon={chat.archived ? "archive-restore" : "archive"}
            label={chat.archived ? "Unarchive" : "Archive"}
            onPress={onArchive}
          />
          <MenuItem icon="trash" label="Delete" onPress={onDelete} destructive />
        </DropdownMenuContent>
      </DropdownMenu>
    </View>
  )
}

export function MenuItem({
  icon,
  label,
  onPress,
  destructive,
}: {
  icon: IconName
  label: string
  onPress: () => void
  destructive?: boolean
}) {
  return (
    <DropdownMenuItem onPress={onPress} variant={destructive ? "destructive" : "default"}>
      <Glyph name={icon} className={cn("size-4", destructive && "text-destructive")} />
      <Text>{label}</Text>
    </DropdownMenuItem>
  )
}

const DOCS_URL = "https://docs.backgrounder.dev"

/** Web's avatar popup: Settings, Help, Docs, Sign out. */
function AccountMenu({
  user,
  onSettings,
  onHelp,
}: {
  user: SessionUser | null | undefined
  onSettings: () => void
  onHelp: () => void
}) {
  const { signOut } = useAuth()
  const insets = useMenuInsets()
  const [confirming, setConfirming] = useState(false)
  const name = user?.name ?? "Account"
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Pressable className="flex-row items-center gap-3 border-t border-border px-4 py-3 active:bg-accent">
            <Avatar alt={name} className="size-10">
              {user?.image ? <AvatarImage source={{ uri: user.image }} /> : null}
              <AvatarFallback>
                <Text className="text-sm font-medium text-muted-foreground">{name.slice(0, 1).toUpperCase()}</Text>
              </AvatarFallback>
            </Avatar>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-sm font-medium">
                {name}
              </Text>
              {user?.email ? (
                <Text numberOfLines={1} className="text-xs text-muted-foreground">
                  {user.email}
                </Text>
              ) : null}
            </View>
            <Glyph name="chevron-up" className="size-[18px] text-muted-foreground" />
          </Pressable>
        </DropdownMenuTrigger>
        <DropdownMenuContent insets={insets} side="top" className="w-56">
          <DropdownMenuItem onPress={onSettings}>
            <Glyph name="settings" className="size-4 text-foreground" />
            <Text>Settings</Text>
          </DropdownMenuItem>
          <DropdownMenuItem onPress={onHelp}>
            <Glyph name="help" className="size-4 text-foreground" />
            <Text>Help</Text>
          </DropdownMenuItem>
          <DropdownMenuItem onPress={() => void Linking.openURL(DOCS_URL)}>
            <Glyph name="book-open" className="size-4 text-foreground" />
            <Text>Docs</Text>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onPress={() => setConfirming(true)}>
            <Glyph name="log-out" className="size-4 text-destructive" />
            <Text>Sign out</Text>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>{"You'll need to sign in with GitHub again."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive"
              onPress={() => {
                warn()
                void signOut()
              }}
            >
              <Text>Sign out</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
