import "../global.css"

import { PortalHost } from "@rn-primitives/portal"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useEffect, useState } from "react"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { AuthProvider } from "@/lib/auth"
import { wireQueryFocus } from "@/lib/focus"
import { useCSSVariable } from "uniwind"

export default function RootLayout() {
  useEffect(wireQueryFocus, [])
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 5_000 } },
      })
  )
  const [background, foreground] = useCSSVariable(["--color-background", "--color-foreground"]) as string[]

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="auto" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: background },
              headerTintColor: foreground,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
            <Stack.Screen name="auth" options={{ headerShown: false }} />
            <Stack.Screen name="chat/[id]/index" options={{ title: "" }} />
            <Stack.Screen name="chat/[id]/changes" options={{ title: "Changes" }} />
            <Stack.Screen name="job/[id]" options={{ title: "Job" }} />
            <Stack.Screen name="new-chat" options={{ title: "New chat", presentation: "modal" }} />
          </Stack>
          <PortalHost />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
