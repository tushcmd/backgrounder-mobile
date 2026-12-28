// A few things (Netlify, API keys, repo-wide variables, scheduled jobs) are
// meant to be done on desktop web. Rather than opening the mobile browser we
// say so and let the person send themselves the link.

import { Share } from "react-native"
import { Alert } from "@/lib/alert"

export function desktopOnly(what: string, url: string) {
  Alert.alert(what, "This is set up on desktop. Send yourself the link and open it on your computer.", [
    { text: "Not now", style: "cancel" },
    { text: "Share link", onPress: () => void Share.share({ message: url }) },
  ])
}
