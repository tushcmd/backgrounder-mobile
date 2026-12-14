import { useMemo, useState } from "react"
import { FlatList, Pressable, View } from "react-native"
import { BottomSheet } from "@/components/BottomSheet"
import { Glyph } from "@/components/icons"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/rn/text"
import { cn } from "@/lib/utils"
import { PickerSkeleton } from "@/components/skeletons"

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
 * Bottom-sheet list picker with search, used for repos, branches, agents and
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
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((i) => i.label.toLowerCase().includes(q) || i.sublabel?.toLowerCase().includes(q))
  }, [items, query])
  const data = query ? filtered : [...(header ?? []), ...filtered]
  // Short lists (agents, a few models) don't need a search box.
  const searchable = items.length > 8 || !!onEndReached

  const close = () => {
    setQuery("")
    onClose()
  }

  return (
    <BottomSheet visible={visible} title={title} onClose={close} tall={searchable}>
        {searchable ? (
        <View className="m-3 flex-row items-center gap-2 rounded-md bg-muted px-3">
          <Glyph name="search" className="size-4 text-muted-foreground" />
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            className="h-auto flex-1 border-0 bg-transparent px-0 py-2.5 text-[15px] shadow-none"
          />
        </View>
        ) : null}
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
                className="flex-row items-center gap-2.5 border-b border-border px-4 py-3 active:bg-accent"
              >
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    {item.ready ? <View className="size-2 rounded-full bg-primary" /> : null}
                    <Text numberOfLines={1} className={cn("shrink text-[15px]", item.disabled && "text-muted-foreground")}>
                      {item.label}
                    </Text>
                  </View>
                  {item.sublabel || (item.disabled && item.disabledReason) ? (
                    <Text numberOfLines={1} className="mt-0.5 text-xs text-muted-foreground">
                      {item.disabled && item.disabledReason ? item.disabledReason : item.sublabel}
                    </Text>
                  ) : null}
                </View>
                {item.disabled ? <Glyph name="lock" className="size-4 text-muted-foreground" /> : null}
                {selected ? <Glyph name="check" className="size-[18px] text-primary" /> : null}
              </Pressable>
            )
          }}
          ListFooterComponent={loading ? <PickerSkeleton /> : undefined}
          ListEmptyComponent={
            loading ? undefined : (
              <Text className={cn("mt-8 px-6 text-center", error ? "text-destructive" : "text-muted-foreground")}>
                {error ?? (query ? "No matches" : "Nothing here")}
              </Text>
            )
          }
        />
    </BottomSheet>
  )
}
