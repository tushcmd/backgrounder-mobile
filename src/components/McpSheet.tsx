import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import * as WebBrowser from "expo-web-browser"
import { useState } from "react"
import { Image, ScrollView, View } from "react-native"
import { Alert } from "@/lib/alert"
import { BottomSheet } from "@/components/BottomSheet"
import { Chip } from "@/components/Composer"
import { Glyph } from "@/components/icons"
import { Button } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import { RowsSkeleton } from "@/components/skeletons"
import { ApiError, describeError } from "@/lib/api"
import { useApi } from "@/lib/auth"
import { MCP_INTEGRATIONS, type McpIntegration } from "@/lib/vendor/mcp"

// Not a deep link: the consent page ends on "You can close this window", so the
// auth session just resolves when the person closes the tab.
const NEVER_MATCHES = "backgrounder-mcp://done"

/**
 * The composer's MCP chip. Lists every integration with its state for this
 * chat; tapping connects (linking the account in the browser first if needed)
 * or disconnects.
 */
export function McpChip({ chatId }: { chatId: string }) {
  const api = useApi()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const key = ["mcp", chatId]
  const servers = useQuery({ queryKey: key, queryFn: () => api.listMcpServers(chatId) })
  const accounts = useQueries({
    queries: MCP_INTEGRATIONS.map((i) => ({
      queryKey: ["mcp-account", i.slug],
      queryFn: () => api.mcpAccount(i.slug),
      enabled: open,
      staleTime: 30_000,
    })),
  })
  const accountOf = (i: McpIntegration) => accounts[MCP_INTEGRATIONS.indexOf(i)]?.data
  const attached = new Map((servers.data ?? []).map((s) => [s.qualifiedName, s]))
  const count = servers.data?.length ?? 0

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({ queryKey: ["mcp-account"] }),
    ])
  }

  const link = async (i: McpIntegration): Promise<boolean> => {
    const account = await queryClient.fetchQuery({ queryKey: ["mcp-account", i.slug], queryFn: () => api.mcpAccount(i.slug), staleTime: 0 })
    if (account.connected) return true
    const url = account.installUrl ?? account.authUrl
    if (!url) throw new Error(`Can't link ${i.name} right now.`)
    try {
      await WebBrowser.openAuthSessionAsync(url, NEVER_MATCHES)
    } catch {
      // The raw error names native modules; say what happened instead.
      throw new Error(`Couldn't open the browser to link ${i.name}. Close any other browser sheet and try again.`)
    }
    const after = await queryClient.fetchQuery({ queryKey: ["mcp-account", i.slug], queryFn: () => api.mcpAccount(i.slug), staleTime: 0 })
    return after.connected
  }

  const toggle = useMutation({
    mutationFn: async (i: McpIntegration) => {
      const existing = attached.get(i.qualifiedName)
      if (existing) {
        await api.removeMcpServer(chatId, existing.id)
        return
      }
      if (!(await link(i))) return
      try {
        await api.attachMcpServer(chatId, i.attachPath)
      } catch (e) {
        // Linked in another session but the grant lapsed: link again once.
        if (e instanceof ApiError && e.status === 409 && (await link(i))) await api.attachMcpServer(chatId, i.attachPath)
        else throw e
      }
    },
    onMutate: (i) => setBusy(i.slug),
    onError: (e) => Alert.alert("Couldn't update", describeError(e)),
    onSettled: async () => {
      await refresh()
      setBusy(null)
    },
  })

  const unlink = useMutation({
    mutationFn: (i: McpIntegration) => api.unlinkMcpAccount(i.slug),
    onError: (e) => Alert.alert("Couldn't unlink", describeError(e)),
    onSettled: () => void refresh(),
  })

  const confirmUnlink = (i: McpIntegration) =>
    Alert.alert(`Unlink ${i.name}?`, `This disconnects ${i.name} from every chat and scheduled job.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Unlink", style: "destructive", onPress: () => unlink.mutate(i) },
    ])

  return (
    <>
      <Chip fixed icon="plug" label={count ? `MCP ${count}` : "MCP"} onPress={() => setOpen(true)} />
      <BottomSheet visible={open} title="MCP servers" onClose={() => setOpen(false)}>
        {servers.isLoading ? (
          <RowsSkeleton count={5} />
        ) : (
          <ScrollView contentContainerClassName="pb-2">
            {servers.error ? <Text className="p-4 text-destructive">{servers.error.message}</Text> : null}
            {MCP_INTEGRATIONS.map((i) => {
              const server = attached.get(i.qualifiedName)
              const linked = accountOf(i)?.connected
              const working = busy === i.slug
              return (
                <View key={i.slug} className="flex-row items-center gap-3 px-4 py-3">
                  {i.iconUrl ? (
                    <Image source={{ uri: i.iconUrl }} className="size-8 rounded-md bg-muted" />
                  ) : (
                    <View className="size-8 items-center justify-center rounded-md bg-muted">
                      <Glyph name="plug" className="size-4 text-muted-foreground" />
                    </View>
                  )}
                  <View className="flex-1">
                    <Text numberOfLines={1} className="text-base">
                      {i.name}
                    </Text>
                    <Text numberOfLines={2} className={server?.lastError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
                      {server ? (server.lastError ?? (server.status === "connected" ? "Connected to this chat" : server.status)) : i.description}
                    </Text>
                  </View>
                  <Button
                    size="sm"
                    variant={server ? "outline" : "default"}
                    disabled={working || toggle.isPending}
                    onPress={() => toggle.mutate(i)}
                  >
                    <Text>{working ? "…" : server ? "Remove" : linked ? "Add" : "Connect"}</Text>
                  </Button>
                  {linked ? (
                    <Button size="sm" variant="ghost" accessibilityLabel={`Unlink ${i.name}`} onPress={() => confirmUnlink(i)}>
                      <Glyph name="link-off" className="size-4 text-muted-foreground" />
                    </Button>
                  ) : null}
                </View>
              )
            })}
            <Text className="px-4 pt-2 text-xs text-muted-foreground">
              Connecting opens a browser tab to authorise your account. Close it when it says you can.
            </Text>
          </ScrollView>
        )}
      </BottomSheet>
    </>
  )
}
