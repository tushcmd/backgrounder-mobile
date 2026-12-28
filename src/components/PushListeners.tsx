import * as Notifications from "expo-notifications"
import { useEffect, useRef } from "react"
import { useAuth } from "@/lib/auth"
import { openChat } from "@/lib/nav"
import { handleTokenChange, parseChatId } from "@/lib/push"
import { installForegroundHandler, pushApi, pushSupported, tokenStore } from "@/lib/pushNative"

if (pushSupported) installForegroundHandler()

/**
 * Renders nothing. Opens the chat when a notification is tapped, whether the
 * app was in the foreground, in the background, or not running (the last
 * response covers a cold start), and keeps the server's copy of the push token
 * current when Expo rotates it.
 */
export function PushListeners() {
  const { api, state } = useAuth()
  const handled = useRef<string | null>(null)
  // undefined while loading, null when the app wasn't opened from a notification
  const response = Notifications.useLastNotificationResponse()
  const signedIn = state.status === "signedIn"

  useEffect(() => {
    if (!signedIn || !response) return
    const id = response.notification.request.identifier
    if (handled.current === id) return
    handled.current = id
    // A missing or invalid chatId just leaves the app open on its current screen.
    const chatId = parseChatId(response.notification.request.content.data)
    if (chatId) openChat(chatId)
  }, [signedIn, response])

  useEffect(() => {
    if (!api) return
    const sub = Notifications.addPushTokenListener(({ data }) => {
      if (typeof data === "string") void handleTokenChange({ api: pushApi(api), store: tokenStore }, data)
    })
    return () => sub.remove()
  }, [api])

  return null
}
