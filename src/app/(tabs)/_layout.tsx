import { Feather } from "@expo/vector-icons"
import { Redirect, Tabs, router } from "expo-router"
import { View } from "react-native"
import { Centered, IconButton } from "@/components/ui"
import { useAuth } from "@/lib/auth"
import { useTheme } from "@/lib/theme"

export default function TabsLayout() {
  const { state } = useAuth()
  const theme = useTheme()

  if (state.status === "loading") return <Centered />
  if (state.status === "signedOut") return <Redirect href="/sign-in" />

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.foreground,
        headerShadowVisible: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.mutedForeground,
        tabBarStyle: { backgroundColor: theme.background, borderTopColor: theme.border },
        sceneStyle: { backgroundColor: theme.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Chats",
          headerRight: () => (
            <View style={{ paddingHorizontal: 16 }}>
              <IconButton icon="plus" label="New chat" color={theme.primary} onPress={() => router.push("/new-chat")} />
            </View>
          ),
          tabBarIcon: ({ color, size }) => <Feather name="message-square" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: "Jobs",
          tabBarIcon: ({ color, size }) => <Feather name="clock" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Feather name="settings" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  )
}
