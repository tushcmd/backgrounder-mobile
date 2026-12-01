import { Feather } from "@expo/vector-icons"
import { useMemo, useState } from "react"
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { radius, useTheme } from "@/lib/theme"

export interface PickerItem {
  key: string
  label: string
  sublabel?: string
  /** Shown but not selectable (e.g. a model that needs an API key). */
  disabled?: boolean
  disabledReason?: string
  /** A small green dot, e.g. "ready to use". */
  ready?: boolean
}

/**
 * Full-screen list picker with search, used for repos, branches, agents and
 * models. Filtering is local; pass onEndReached to page in more items.
 */
export function PickerSheet({
  visible,
  title,
  items,
  selectedKey,
  onSelect,
  onClose,
  loading,
  error,
  onEndReached,
  searchPlaceholder = "Search",
  header,
}: {
  visible: boolean
  title: string
  items: PickerItem[]
  selectedKey?: string | null
  onSelect: (key: string) => void
  onClose: () => void
  loading?: boolean
  error?: string | null
  onEndReached?: () => void
  searchPlaceholder?: string
  header?: PickerItem[]
}) {
  const t = useTheme()
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((i) => i.label.toLowerCase().includes(q) || i.sublabel?.toLowerCase().includes(q))
  }, [items, query])
  const data = query ? filtered : [...(header ?? []), ...filtered]

  const close = () => {
    setQuery("")
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={[styles.flex, { backgroundColor: t.background }]} edges={["top", "bottom"]}>
        <View style={[styles.header, { borderBottomColor: t.border }]}>
          <Text style={[styles.title, { color: t.foreground }]}>{title}</Text>
          <Pressable onPress={close} hitSlop={10} accessibilityLabel="Close">
            <Feather name="x" size={22} color={t.foreground} />
          </Pressable>
        </View>
        <View style={[styles.search, { backgroundColor: t.muted }]}>
          <Feather name="search" size={16} color={t.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            placeholderTextColor={t.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: t.foreground }]}
          />
        </View>
        <FlatList
          data={data}
          keyExtractor={(i) => i.key}
          keyboardShouldPersistTaps="handled"
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          renderItem={({ item }) => {
            const selected = item.key === selectedKey
            return (
              <Pressable
                disabled={item.disabled}
                onPress={() => {
                  onSelect(item.key)
                  close()
                }}
                style={({ pressed }) => [
                  styles.item,
                  { borderBottomColor: t.border, backgroundColor: pressed ? t.accent : "transparent" },
                ]}
              >
                <View style={styles.flex}>
                  <View style={styles.labelRow}>
                    {item.ready ? <View style={[styles.dot, { backgroundColor: t.primary }]} /> : null}
                    <Text
                      numberOfLines={1}
                      style={[styles.label, { color: item.disabled ? t.mutedForeground : t.foreground }]}
                    >
                      {item.label}
                    </Text>
                  </View>
                  {item.sublabel || (item.disabled && item.disabledReason) ? (
                    <Text numberOfLines={1} style={[styles.sublabel, { color: t.mutedForeground }]}>
                      {item.disabled && item.disabledReason ? item.disabledReason : item.sublabel}
                    </Text>
                  ) : null}
                </View>
                {item.disabled ? <Feather name="lock" size={16} color={t.mutedForeground} /> : null}
                {selected ? <Feather name="check" size={18} color={t.primary} /> : null}
              </Pressable>
            )
          }}
          ListFooterComponent={loading ? <ActivityIndicator style={styles.footer} /> : undefined}
          ListEmptyComponent={
            loading ? undefined : (
              <Text style={[styles.empty, { color: error ? t.destructive : t.mutedForeground }]}>
                {error ?? (query ? "No matches" : "Nothing here")}
              </Text>
            )
          }
        />
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 17, fontWeight: "600" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 15, flexShrink: 1 },
  sublabel: { fontSize: 12, marginTop: 2 },
  footer: { padding: 16 },
  empty: { textAlign: "center", marginTop: 32, paddingHorizontal: 24 },
})
