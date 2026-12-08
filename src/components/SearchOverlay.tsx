import { useMemo, useState } from "react"
import { Modal, Pressable, SectionList, View } from "react-native"
import { Glyph, IconButton } from "@/components/icons"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/rn/text"
import { SafeAreaView } from "@/components/safe-area"
import { useChats } from "@/hooks/queries"
import { chatTitle, isRealChat, repoName } from "@/lib/chat-tree"
import { openChat } from "@/lib/nav"
import type { ChatSummary } from "@/lib/types"

const RECENT = 5

/** Full-screen search, grouped like the web palette: Recent, then the other chats. */
export function SearchOverlay({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data } = useChats()
  const [query, setQuery] = useState("")

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all = (data ?? []).filter(isRealChat).sort((a, b) => b.lastActiveAt - a.lastActiveAt)
    if (q) {
      const hits = all.filter((c) => [chatTitle(c), c.repo, c.branch].some((f) => f?.toLowerCase().includes(q)))
      return hits.length ? [{ title: "Chats", data: hits }] : []
    }
    return [
      { title: "Recent", data: all.slice(0, RECENT) },
      { title: "Chats", data: all.slice(RECENT) },
    ].filter((s) => s.data.length)
  }, [data, query])

  const close = () => {
    setQuery("")
    onClose()
  }

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={close}>
      <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-popover">
        <View className="flex-row items-center gap-2 border-b border-border px-4 py-2">
          <Glyph name="search" className="size-4 text-muted-foreground" />
          <Input
            value={query}
            onChangeText={setQuery}
            autoFocus
            placeholder="Search chats…"
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 border-0 bg-transparent px-1 shadow-none"
          />
          <IconButton icon="x" label="Close search" onPress={close} />
        </View>
        <SectionList
          sections={sections}
          keyExtractor={(c: ChatSummary) => c.id}
          keyboardShouldPersistTaps="handled"
          renderSectionHeader={({ section }) => (
            <Text className="bg-popover px-4 pb-1 pt-4 text-xs font-medium text-muted-foreground">{section.title}</Text>
          )}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                close()
                openChat(item.id)
              }}
              className="flex-row items-center gap-3 px-4 py-3 active:bg-accent"
            >
              <Glyph name="message-square" className="size-4 text-muted-foreground" />
              <Text numberOfLines={1} className="flex-1 text-sm">
                {chatTitle(item)}
              </Text>
              <Text numberOfLines={1} className="max-w-[40%] text-xs text-muted-foreground">
                {repoName(item.repo)}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={<Text className="mt-8 text-center text-muted-foreground">No results found.</Text>}
        />
      </SafeAreaView>
    </Modal>
  )
}
