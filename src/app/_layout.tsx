import "../global.css"

import { PortalHost } from "@rn-primitives/portal"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { type ReactNode, useEffect, useState } from "react"
import { Platform } from "react-native"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { useCSSVariable, useUniwind } from "uniwind"
import { AlertHost } from "@/components/AlertHost"
import { PushListeners } from "@/components/PushListeners"
import { AuthProvider } from "@/lib/auth"
import { wireQueryFocus } from "@/lib/focus"
import { persister, shouldPersist } from "@/lib/persist"
import { restoreThemePref } from "@/lib/theme-pref"

// A deep link into any screen still has the new-chat screen underneath.
export const unstable_settings = { initialRouteName: "index" }

const DAY = 24 * 60 * 60 * 1000

function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  if (!persister) return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister,
        maxAge: DAY,
        buster: "1",
        dehydrateOptions: {
          shouldDehydrateQuery: (q) => q.state.status === "success" && shouldPersist(q.queryKey),
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  )
}

export default function RootLayout() {
  useEffect(wireQueryFocus, [])
  useEffect(() => void restoreThemePref(), [])
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // gcTime must cover the persisted maxAge, or restored data is dropped.
        defaultOptions: { queries: { retry: 1, staleTime: 5_000, gcTime: DAY } },
      })
  )
  const { theme } = useUniwind()
  const [background, foreground] = useCSSVariable(["--color-background", "--color-foreground"]) as string[]

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
      <Providers client={queryClient}>
        <AuthProvider>
          <StatusBar style={theme === "dark" ? "light" : "dark"} />
          {Platform.OS !== "web" ? <PushListeners /> : null}
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: background },
              headerTintColor: foreground,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: background },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="triggers" options={{ title: "Triggers" }} />
            <Stack.Screen name="settings" options={{ title: "Settings" }} />
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
            <Stack.Screen name="auth" options={{ headerShown: false }} />
            <Stack.Screen name="chat/[id]/index" options={{ headerShown: false }} />
            <Stack.Screen name="chat/[id]/env" options={{ title: "Environment variables" }} />
            <Stack.Screen name="chat/[id]/skills" options={{ title: "Skills" }} />
            <Stack.Screen name="chat/[id]/changes" options={{ title: "Changes" }} />
            <Stack.Screen name="job/[id]" options={{ title: "Job" }} />
          </Stack>
          <PortalHost />
          <AlertHost />
        </AuthProvider>
      </Providers>
      </KeyboardProvider>
    </SafeAreaProvider>
  )
}
