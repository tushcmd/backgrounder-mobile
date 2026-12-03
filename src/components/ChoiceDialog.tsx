import { Modal, Pressable, View } from "react-native"
import { Glyph } from "@/components/icons"
import { Text } from "@/components/rn/text"
import { cn } from "@/lib/utils"

export interface Choice {
  key: string
  label: string
  description?: string
}

/** A small centred dialog for picking one of a few options (no search, no full-screen page). */
export function ChoiceDialog({
  visible,
  title,
  choices,
  selectedKey,
  onSelect,
  onClose,
}: {
  visible: boolean
  title: string
  choices: Choice[]
  selectedKey?: string | null
  onSelect: (key: string) => void
  onClose: () => void
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} className="flex-1 items-center justify-center bg-black/50 p-6">
        <Pressable onPress={() => {}} className="w-full max-w-sm overflow-hidden rounded-xl border border-border bg-card">
          <Text className="px-4 pb-2 pt-4 text-base font-semibold">{title}</Text>
          {choices.map((c, i) => (
            <Pressable
              key={c.key}
              onPress={() => {
                onSelect(c.key)
                onClose()
              }}
              className={cn("flex-row items-center gap-3 px-4 py-3 active:bg-accent", i > 0 && "border-t border-border")}
            >
              <View className="flex-1">
                <Text className="text-[15px]">{c.label}</Text>
                {c.description ? <Text className="mt-0.5 text-xs text-muted-foreground">{c.description}</Text> : null}
              </View>
              {c.key === selectedKey ? <Glyph name="check" className="size-[18px] text-primary" /> : null}
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  )
}
