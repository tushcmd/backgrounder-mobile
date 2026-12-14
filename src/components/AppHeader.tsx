// The web app's MobileHeader: menu, chat title dropdown, credit balance, help
// and the commands button.

import { router } from "expo-router"
import { Linking, Pressable, View } from "react-native"
import { Glyph, IconButton } from "@/components/icons"
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/rn/dropdown-menu"
import { Text } from "@/components/rn/text"
import { SafeAreaView } from "@/components/safe-area"
import { MenuItem } from "@/components/Sidebar"
import { useSettings } from "@/hooks/queries"
import { useMenuInsets } from "@/hooks/useMenuInsets"
import { useApi } from "@/lib/auth"
import { chatTitle } from "@/lib/chat-tree"
import { desktopOnly } from "@/lib/desktop"
import { NEW_REPOSITORY, type ChatSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

const LOW_BALANCE_USD = 0.5

export function AppHeader({
  chat,
  onMenu,
  onHelp,
  onCommands,
  onRename,
  onDelete,
}: {
  chat?: ChatSummary
  onMenu: () => void
  onHelp: () => void
  onCommands?: () => void
  onRename?: () => void
  onDelete?: () => void
}) {
  const api = useApi()
  const insets = useMenuInsets()
  const hasRepo = !!chat && chat.repo !== NEW_REPOSITORY
  const go = (pathname: "/chat/[id]/changes" | "/chat/[id]/env" | "/chat/[id]/skills") =>
    chat && router.push({ pathname, params: { id: chat.id } })

  return (
    <SafeAreaView edges={["top"]} className="bg-background">
      <View className="h-12 flex-row items-center gap-3 px-4">
        <IconButton icon="menu" label="Open menu" className="size-5" onPress={onMenu} />
        <View className="flex-1 flex-row">
          {chat ? (
            <DropdownMenu className="shrink">
              <DropdownMenuTrigger asChild>
                <Pressable className="flex-row items-center gap-1 rounded-md py-1 active:bg-accent">
                  <Text numberOfLines={1} className="shrink text-base font-semibold">
                    {chatTitle(chat)}
                  </Text>
                  <Glyph name="chevron-down" className="size-4 text-muted-foreground" />
                </Pressable>
              </DropdownMenuTrigger>
              <DropdownMenuContent insets={insets} className="w-56" align="start">
                <MenuItem icon="pencil" label="Rename" onPress={() => onRename?.()} />
                {hasRepo ? (
                  <MenuItem
                    icon="external-link"
                    label="Open in GitHub"
                    onPress={() =>
                      void Linking.openURL(`https://github.com/${chat.repo}${chat.branch ? `/tree/${chat.branch}` : ""}`)
                    }
                  />
                ) : null}
                {chat.sandboxId ? <MenuItem icon="file-diff" label="View changes" onPress={() => go("/chat/[id]/changes")} /> : null}
                {hasRepo ? (
                  // Netlify's OAuth flow is a desktop task; share the link instead of opening the mobile browser.
                  <MenuItem icon="rocket" label="Deploy to Netlify" onPress={() => desktopOnly("Deploy to Netlify", `${api.baseUrl}/chat/${chat.id}`)} />
                ) : null}
                <MenuItem icon="variable" label="Environment variables" onPress={() => go("/chat/[id]/env")} />
                {hasRepo ? <MenuItem icon="zap" label="Skills" onPress={() => go("/chat/[id]/skills")} /> : null}
                <DropdownMenuSeparator />
                <MenuItem icon="trash" label="Delete" destructive onPress={() => onDelete?.()} />
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Text numberOfLines={1} className="text-base font-semibold">
              Background Agents
            </Text>
          )}
        </View>
        <CreditPill />
        <IconButton icon="help" label="Help" className="size-5" onPress={onHelp} />
        {onCommands ? <IconButton icon="more-vertical" label="Commands" className="size-5" onPress={onCommands} /> : null}
      </View>
    </SafeAreaView>
  )
}

function CreditPill() {
  const { data } = useSettings()
  const value = data?.availableCreditsUsd
  if (value === undefined) return null
  const gated = data?.creditsMode === "balance"
  const negative = gated && value < 0
  const low = gated && !negative && value < LOW_BALANCE_USD
  return (
    <Pressable
      onPress={() => router.push("/settings")}
      accessibilityLabel="Credits remaining"
      className="flex-row items-center gap-1 rounded-md px-1 py-1 active:bg-accent"
    >
      {negative || low ? (
        <Glyph name="triangle-alert" className={cn("size-3.5", negative ? "text-destructive" : "text-warning")} />
      ) : null}
      <Text
        className={cn(
          "text-sm font-medium tabular-nums",
          negative ? "text-destructive" : low ? "text-warning" : "text-muted-foreground"
        )}
      >
        {value < 0 ? "-" : ""}${Math.abs(value).toFixed(2)}
      </Text>
    </Pressable>
  )
}
