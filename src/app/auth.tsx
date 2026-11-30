import { Redirect, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { ActivityIndicator, View } from "react-native"
import { useAuth } from "@/lib/auth"

// background-agents://auth?token=…&state=… can arrive as a normal deep link
// (notably on Android) instead of through openAuthSessionAsync's result.
export default function AuthRedirect() {
  const params = useLocalSearchParams()
  const { completeSignIn } = useAuth()
  const [done, setDone] = useState(false)

  useEffect(() => {
    void completeSignIn(params).finally(() => setDone(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!done) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    )
  }
  return <Redirect href="/" />
}
