import { existsSync } from "node:fs"
import type { ConfigContext, ExpoConfig } from "expo/config"

// app.json holds the static config. This adds the Firebase config that Android
// needs for push notifications, without committing it:
//   - On EAS, it is the GOOGLE_SERVICES_JSON file variable (see README, "Push notifications").
//   - Locally, ./google-services.json if you have downloaded it (gitignored).
//   - Otherwise it is left out, so builds without push setup still work.
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ??
    (existsSync("./google-services.json")
      ? "./google-services.json"
      : undefined)

  return {
    ...config,
    // Always set in app.json; here only to satisfy the type.
    name: config.name ?? "Backgrounder",
    slug: config.slug ?? "background-agents-mobile",
    plugins: [
      ...(config.plugins ?? []).filter(
        (plugin) => plugin !== "expo-status-bar"
      ),
      "expo-status-bar",
    ],
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  }
}
