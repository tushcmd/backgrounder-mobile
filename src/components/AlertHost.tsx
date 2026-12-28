import { useSyncExternalStore } from "react"
import { Modal, Pressable, View } from "react-native"
import { Button } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import { type AlertButton, currentAlert, dismissAlert, subscribeAlerts } from "@/lib/alert"

/** Draws the alerts raised through `@/lib/alert`. Mounted once, in the root layout. */
export function AlertHost() {
  const alert = useSyncExternalStore(subscribeAlerts, currentAlert, currentAlert)
  const stacked = (alert?.buttons.length ?? 0) > 2
  return (
    <Modal visible={!!alert} transparent animationType="fade" statusBarTranslucent onRequestClose={() => dismissAlert()}>
      <Pressable onPress={() => dismissAlert()} className="flex-1 items-center justify-center bg-black/50 p-6">
        <Pressable onPress={() => {}} className="w-full max-w-sm gap-4 rounded-xl border border-border bg-card p-5">
          <View className="gap-2">
            <Text className="text-lg font-semibold">{alert?.title}</Text>
            {alert?.message ? <Text className="text-[15px] text-muted-foreground">{alert.message}</Text> : null}
          </View>
          <View className={stacked ? "gap-2" : "flex-row justify-end gap-2"}>
            {alert?.buttons.map((b, i) => (
              <Button
                key={i}
                variant={variantFor(b)}
                className={stacked ? "w-full" : "min-w-20"}
                onPress={() => dismissAlert(b)}
              >
                <Text>{b.text ?? "OK"}</Text>
              </Button>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const variantFor = (b: AlertButton) => (b.style === "destructive" ? "destructive" : b.style === "cancel" ? "outline" : "default")
