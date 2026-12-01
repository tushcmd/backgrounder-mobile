import Constants, { ExecutionEnvironment } from "expo-constants"
import { Redirect } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/ui"
import { useAuth } from "@/lib/auth"
import { cn } from "@/lib/utils"

const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SERVER_URL ?? ""

// Expo Go on Android can't receive the background-agents:// redirect, so the
// browser finishes sign-in but the app never hears back.
const ANDROID_EXPO_GO =
  Platform.OS === "android" && Constants.executionEnvironment === ExecutionEnvironment.StoreClient

export default function SignIn() {
  const { state, signIn } = useAuth()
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
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-center px-6">
        <View className="gap-3">
          <Text className="text-[28px] font-bold">Background Agents</Text>
          <Text className="mb-4 text-[15px] text-muted-foreground">Check on your coding agents from your phone.</Text>

          <Text className="text-xs font-semibold text-muted-foreground">Server URL</Text>
          <Input
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="https://your-deployment.vercel.app"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            className="h-auto rounded-[10px] bg-muted px-3.5 py-3 text-base"
          />

          <Pressable
            onPress={onSignIn}
            disabled={busy || !serverUrl.trim()}
            className={cn("mt-2 items-center rounded-[10px] bg-primary py-3.5", (busy || !serverUrl.trim()) && "opacity-50")}
          >
            {busy ? (
              <ActivityIndicator colorClassName="accent-primary-foreground" />
            ) : (
              <Text className="text-base font-semibold text-primary-foreground">Sign in with GitHub</Text>
            )}
          </Pressable>

          {error ? <Text className="text-sm text-destructive">{error}</Text> : null}

          {ANDROID_EXPO_GO ? (
            <Text className="mt-2 rounded-[10px] border border-border p-3 text-sm text-muted-foreground">
              {"Sign-in can't return to Expo Go on Android. Use a development build: eas build --profile development --platform android"}
            </Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
