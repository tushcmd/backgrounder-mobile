// The web app's MobileBottomSheet: dimmed backdrop, rounded panel, title and close.

import type { ReactNode } from "react"
import { Modal, Pressable, View } from "react-native"
import { Glyph, IconButton } from "@/components/icons"
import { KeyboardAvoidingView } from "@/components/keyboard"
import { SafeAreaView } from "@/components/safe-area"
import { Text } from "@/components/rn/text"
import { cn } from "@/lib/utils"

export function BottomSheet({
  visible,
  title,
  onClose,
  children,
  tall,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: ReactNode
  /** Fixed height, for long or searchable lists. Otherwise it fits its content. */
  tall?: boolean
}) {
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView className="flex-1 justify-end bg-black/50" behavior="padding">
        <Pressable accessibilityLabel="Close" className="flex-1" onPress={onClose} />
        <SafeAreaView
          edges={["bottom"]}
          className={cn(
            "w-full max-w-[768px] self-center rounded-t-2xl border-t border-border bg-popover",
            tall ? "h-[75%]" : "max-h-[85%]"
          )}
        >
          <View className="items-center pt-2">
            <View className="h-1 w-10 rounded-full bg-border" />
          </View>
          <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
            <Text className="text-base font-semibold">{title}</Text>
            <IconButton icon="x" label="Close" onPress={onClose} />
          </View>
          {children}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** A large touch row inside a sheet. */
export function SheetRow({
  icon,
  label,
  description,
  onPress,
  disabled,
  destructive,
}: {
  icon: Parameters<typeof Glyph>[0]["name"]
  label: string
  description?: string
  onPress: () => void
  disabled?: boolean
  destructive?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={cn("flex-row items-center gap-3 px-4 py-3.5 active:bg-accent", disabled && "opacity-40")}
    >
      <Glyph name={icon} className={cn("size-5", destructive ? "text-destructive" : "text-muted-foreground")} />
      <View className="flex-1">
        <Text className={cn("text-base font-medium", destructive && "text-destructive")}>{label}</Text>
        {description ? <Text className="text-sm text-muted-foreground">{description}</Text> : null}
      </View>
    </Pressable>
  )
}
