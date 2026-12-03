// Light haptic feedback. expo-haptics is a native module; if the installed
// build lacks it, these calls quietly do nothing.
import { Platform } from "react-native"

type Haptics = typeof import("expo-haptics")
let mod: Haptics | null | undefined

function load(): Haptics | null {
  if (mod !== undefined) return mod
  if (Platform.OS === "web") return (mod = null)
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require("expo-haptics") as Haptics
  } catch {
    mod = null
  }
  return mod
}

const run = (fn: (h: Haptics) => Promise<void>) => {
  const h = load()
  if (h) fn(h).catch(() => {})
}

/** A tap on a chip, toggle or choice. */
export const tap = () => run((h) => h.selectionAsync())
/** An action went through (message sent, PR opened, pull-to-refresh). */
export const success = () => run((h) => h.notificationAsync(h.NotificationFeedbackType.Success))
/** Something failed or a destructive action was taken. */
export const warn = () => run((h) => h.notificationAsync(h.NotificationFeedbackType.Warning))
