import { router } from "expo-router"

// The new-chat screen is the root; a chat sits at most one level above it, so
// the Android back button always returns there instead of walking old chats.

export function openChat(id: string) {
  if (router.canDismiss()) router.dismissAll()
  router.push({ pathname: "/chat/[id]", params: { id } })
}

export function openNewChat() {
  if (router.canDismiss()) router.dismissAll()
  else router.replace("/")
}
