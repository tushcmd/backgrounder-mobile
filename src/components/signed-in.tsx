import { Redirect } from "expo-router"
import type { ReactNode } from "react"
import { Centered } from "@/components/ui"
import { useAuth } from "@/lib/auth"

/** Guards a screen: children may call useApi() safely, even if a 401 signs us out mid-screen. */
export function SignedIn({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  if (state.status === "loading") return <Centered />
  if (state.status === "signedOut") return <Redirect href="/sign-in" />
  return <>{children}</>
}
