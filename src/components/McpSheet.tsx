import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ActivityIndicator, Alert, Linking, ScrollView, View } from "react-native"
import { BottomSheet, SheetRow } from "@/components/BottomSheet"
import { Chip } from "@/components/Composer"
import { Glyph, IconButton } from "@/components/icons"
import { Text } from "@/components/rn/text"
import { useApi } from "@/lib/auth"

/** The composer's MCP chip: see and disconnect servers; connecting needs the web app's OAuth. */
export function McpChip({ chatId }: { chatId: string }) {
  const api = useApi()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const key = ["mcp", chatId]
  const servers = useQuery({ queryKey: key, queryFn: () => api.listMcpServers(chatId) })
  const remove = useMutation({
    mutationFn: (id: string) => api.removeMcpServer(chatId, id),
    onError: (e) => Alert.alert("Couldn't disconnect", e.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  })
  const count = servers.data?.length ?? 0

  return (
    <>
      <Chip fixed icon="plug" label={count ? `MCP ${count}` : "MCP"} onPress={() => setOpen(true)} />
      <BottomSheet visible={open} title="MCP servers" onClose={() => setOpen(false)}>
        <ScrollView contentContainerClassName="pb-2">
          {servers.isLoading ? <ActivityIndicator className="p-4" /> : null}
          {servers.error ? <Text className="p-4 text-destructive">{servers.error.message}</Text> : null}
          {servers.data && !count ? <Text className="p-4 text-muted-foreground">No servers connected to this chat.</Text> : null}
          {servers.data?.map((s) => (
            <View key={s.id} className="flex-row items-center gap-3 px-4 py-3">
              <Glyph name="plug" className="size-5 text-muted-foreground" />
              <View className="flex-1">
                <Text className="text-base">{s.displayName || s.qualifiedName}</Text>
                <Text className="text-sm text-muted-foreground">{s.lastError ?? s.status}</Text>
              </View>
              <IconButton icon="trash" label="Disconnect" className="size-5 text-destructive" onPress={() => remove.mutate(s.id)} />
            </View>
          ))}
          <SheetRow
            icon="external-link"
            label="Connect a server"
            description="Opens this chat on the web app"
            onPress={() => void Linking.openURL(`${api.baseUrl}/chat/${chatId}`)}
          />
        </ScrollView>
      </BottomSheet>
    </>
  )
}
