import { Redirect, Tabs, router } from "expo-router"
import { View } from "react-native"
import { Centered, IconButton } from "@/components/ui"
import { Glyph } from "@/components/icons"
import { useAuth } from "@/lib/auth"
import { useCSSVariable } from "uniwind"

export default function TabsLayout() {
  const { state } = useAuth()
  const [background, foreground, primary, mutedForeground, border] = useCSSVariable([
    "--color-background",
    "--color-foreground",
    "--color-primary",
    "--color-muted-foreground",
    "--color-border",
  ]) as string[]

  if (state.status === "loading") return <Centered />
  if (state.status === "signedOut") return <Redirect href="/sign-in" />

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: background },
        headerTintColor: foreground,
        headerShadowVisible: false,
        tabBarActiveTintColor: primary,
        tabBarInactiveTintColor: mutedForeground,
        tabBarStyle: { backgroundColor: background, borderTopColor: border },
        sceneStyle: { backgroundColor: background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Chats",
          headerRight: () => (
            <View className="px-4">
              <IconButton icon="plus" label="New chat" className="text-primary" onPress={() => router.push("/new-chat")} />
            </View>
          ),
          tabBarIcon: ({ color, size }) => <Glyph name="message-square" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: "Jobs",
          tabBarIcon: ({ color, size }) => <Glyph name="clock" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Glyph name="settings" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  )
}
