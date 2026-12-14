import Constants, { ExecutionEnvironment } from "expo-constants"
import { Redirect } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Platform, View } from "react-native"
import { SafeAreaView } from "@/components/safe-area"
import { Glyph } from "@/components/icons"
import { Input } from "@/components/rn/input"
import { Button } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import { useAuth } from "@/lib/auth"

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
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-center px-6">
        <View className="items-center">
          <Image source={require("../../assets/splash-icon.png")} className="size-28 dark:hidden" resizeMode="contain" />
          <Image source={require("../../assets/splash-icon-dark.png")} className="hidden size-28 dark:flex" resizeMode="contain" />
          <Text className="mt-2 text-2xl font-bold">Background Agents</Text>
          <Text className="mt-1 text-center text-sm text-muted-foreground">Check on your coding agents from your phone.</Text>
        </View>

        <View className="mt-10 gap-2">
          <Text className="text-sm font-medium">Server URL</Text>
          <Input
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="https://your-deployment.vercel.app"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Button onPress={onSignIn} disabled={busy || !serverUrl.trim()} className="mt-3">
            {busy ? (
              <ActivityIndicator colorClassName="accent-primary-foreground" />
            ) : (
              <>
                <Glyph name="log-in" className="size-4" />
                <Text>Sign in with GitHub</Text>
              </>
            )}
          </Button>
          {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
          <Text className="mt-2 text-center text-xs text-muted-foreground">
            {"By signing in you agree to our "}
            <Text className="text-xs text-foreground underline" onPress={() => void Linking.openURL("https://backgrounder.dev/privacy")}>
              Privacy Policy
            </Text>
            .
          </Text>
        </View>

        {ANDROID_EXPO_GO ? (
          <Text className="mt-6 rounded-lg border border-border p-3 text-sm text-muted-foreground">
            {"Sign-in can't return to Expo Go on Android. Use a development build: eas build --profile development --platform android"}
          </Text>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
