import Constants, { ExecutionEnvironment } from "expo-constants"
import { Redirect } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useAuth } from "@/lib/auth"
import { useTheme } from "@/lib/theme"

const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL ?? ""

// Expo Go on Android can't receive the background-agents:// redirect, so the
// browser finishes sign-in but the app never hears back.
const ANDROID_EXPO_GO =
  Platform.OS === "android" && Constants.executionEnvironment === ExecutionEnvironment.StoreClient

export default function SignIn() {
  const { state, signIn } = useAuth()
  const theme = useTheme()
  // Prefill with the last server used; the user's edits win once they type.
  const [editedUrl, setServerUrl] = useState<string | null>(null)
  const serverUrl = editedUrl ?? (state.status === "signedOut" && state.serverUrl ? state.serverUrl : DEFAULT_SERVER)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (state.status === "signedIn") return <Redirect href="/" />

  const onSignIn = async () => {
    setBusy(true)
    setError(null)
    try {
      await signIn(serverUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.flex, styles.center]}>
        <View style={styles.card}>
          <Text style={[styles.title, { color: theme.foreground }]}>Background Agents</Text>
          <Text style={[styles.subtitle, { color: theme.mutedForeground }]}>
            Check on your coding agents from your phone.
          </Text>

          <Text style={[styles.label, { color: theme.mutedForeground }]}>Server URL</Text>
          <TextInput
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="https://your-deployment.vercel.app"
            placeholderTextColor={theme.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[styles.input, { color: theme.foreground, borderColor: theme.border, backgroundColor: theme.muted }]}
          />

          <Pressable
            onPress={onSignIn}
            disabled={busy || !serverUrl.trim()}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.primary, opacity: busy || !serverUrl.trim() ? 0.5 : pressed ? 0.85 : 1 },
            ]}
          >
            {busy ? <ActivityIndicator color={theme.primaryForeground} /> : (
              <Text style={[styles.buttonText, { color: theme.primaryForeground }]}>Sign in with GitHub</Text>
            )}
          </Pressable>

          {error ? <Text style={[styles.error, { color: theme.destructive }]}>{error}</Text> : null}

          {ANDROID_EXPO_GO ? (
            <Text style={[styles.note, { color: theme.mutedForeground, borderColor: theme.border }]}>
              {"Sign-in can't return to Expo Go on Android. Use a development build: eas build --profile development --platform android"}
            </Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { justifyContent: "center", paddingHorizontal: 24 },
  card: { gap: 12 },
  title: { fontSize: 28, fontWeight: "700" },
  subtitle: { fontSize: 15, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "600" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  button: { borderRadius: 10, paddingVertical: 14, alignItems: "center", marginTop: 8 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  error: { fontSize: 14 },
  note: { fontSize: 13, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 8 },
})
