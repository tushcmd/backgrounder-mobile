import { focusManager } from "@tanstack/react-query"
import { AppState, Platform } from "react-native"

/**
 * React Query refetches stale data when the window regains focus, but React
 * Native has no window. Map app foreground/background to focus, so lists
 * refresh when you come back to the app. Returns an unsubscribe function.
 */
export function wireQueryFocus() {
  const sub = AppState.addEventListener("change", (status) => {
    if (Platform.OS !== "web") focusManager.setFocused(status === "active")
  })
  return () => sub.remove()
}
