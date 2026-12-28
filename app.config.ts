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

  const arm64Only: [string, Record<string, unknown>][] =
    process.env.EAS_BUILD_PROFILE === "preview"
      ? [["expo-build-properties", { android: { buildArchs: ["arm64-v8a"] } }]]
      : []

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
      // The shareable preview APK ships only the 64-bit ARM code (nearly every
      // phone), about half the size. Other profiles keep every architecture:
      // production's app bundle is split per device by Google Play anyway, and
      // "preview-universal" is the big APK for emulators and old phones.
      ...arm64Only,
    ],
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  }
}
