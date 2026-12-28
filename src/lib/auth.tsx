import { useQueryClient } from "@tanstack/react-query"
import * as Crypto from "expo-crypto"
import * as Linking from "expo-linking"
import * as WebBrowser from "expo-web-browser"
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"
import { ApiClient, normalizeServerUrl } from "./api"
import { clearPersistedCache } from "./persist"
import { unregisterPush } from "./push"
import { pushApi, pushSupported, tokenStore } from "./pushNative"
import { deleteItem, getItem, setItem } from "./storage"

// Sign-in reuses the server's desktop flow, so no server changes are needed:
//   1. Open {server}/auth/electron-start?state=<random> in an auth session.
//   2. The page runs GitHub OAuth, mints a 30-day NextAuth JWT via
//      /api/auth/electron-token and redirects to
//      background-agents://auth?token=<jwt>&state=<random>.
//   3. We check the state matches (stops a forged deep link planting a session)
//      and keep the token in SecureStore.

export const AUTH_REDIRECT = "background-agents://auth"
const TOKEN_KEY = "session-token"
const SERVER_KEY = "server-url"

type AuthState =
  | { status: "loading" }
  | { status: "signedOut"; serverUrl: string | null }
  | { status: "signedIn"; serverUrl: string; token: string }

interface AuthContextValue {
  state: AuthState
  api: ApiClient | null
  signIn: (serverUrl: string) => Promise<void>
  /** Finish sign-in from a deep link's query params; returns true if accepted. */
  completeSignIn: (params: Record<string, unknown>) => Promise<boolean>
  /** `expired` is a 401 from the server: the session is already invalid, so skip telling the server to stop pushing. */
  signOut: (opts?: { expired?: boolean }) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" })
  const pending = useRef<{ state: string; serverUrl: string } | null>(null)

  useEffect(() => {
    ;(async () => {
      const [token, serverUrl] = await Promise.all([getItem(TOKEN_KEY), getItem(SERVER_KEY)])
      setState(
        token && serverUrl
          ? { status: "signedIn", serverUrl, token }
          : { status: "signedOut", serverUrl }
      )
    })()
  }, [])

  const queryClient = useQueryClient()
  const signOut = useCallback(async (opts?: { expired?: boolean }) => {
    if (pushSupported) {
      const current = state
      if (!opts?.expired && current.status === "signedIn") {
        // Stop this phone getting the account's notifications. Gives up after
        // a few seconds and never throws, so sign-out always completes.
        await unregisterPush({ api: pushApi(new ApiClient(current.serverUrl, current.token, () => {})), store: tokenStore })
      } else {
        await tokenStore.clear().catch(() => {})
      }
    }
    await deleteItem(TOKEN_KEY)
    // Don't leave the previous account's chats on screen or on disk.
    queryClient.clear()
    clearPersistedCache()
    setState((s) => ({
      status: "signedOut",
      serverUrl: s.status === "loading" ? null : s.serverUrl,
    }))
  }, [queryClient, state])

  const completeSignIn = useCallback(async (params: Record<string, unknown>) => {
    const flow = pending.current
    const token = typeof params.token === "string" ? params.token : null
    if (!flow || !token || params.state !== flow.state) return false
    pending.current = null
    await Promise.all([setItem(TOKEN_KEY, token), setItem(SERVER_KEY, flow.serverUrl)])
    setState({ status: "signedIn", serverUrl: flow.serverUrl, token })
    return true
  }, [])

  const signIn = useCallback(
    async (rawUrl: string) => {
      const serverUrl = normalizeServerUrl(rawUrl)
      if (!serverUrl) throw new Error("Enter your server URL.")
      const flowState = Crypto.randomUUID()
      pending.current = { state: flowState, serverUrl }
      await setItem(SERVER_KEY, serverUrl)

      const result = await WebBrowser.openAuthSessionAsync(
        `${serverUrl}/auth/electron-start?state=${encodeURIComponent(flowState)}`,
        AUTH_REDIRECT
      )
      if (result.type === "success") {
        const { queryParams } = Linking.parse(result.url)
        const ok = await completeSignIn(queryParams ?? {})
        if (!ok && pending.current) throw new Error("Sign-in response didn't match. Try again.")
      } else if (pending.current?.state === flowState) {
        // Android can deliver the redirect as a deep link instead (handled by
        // the /auth route), so only clear the flow if nothing completed it.
        setState((s) => (s.status === "signedIn" ? s : { status: "signedOut", serverUrl }))
      }
    },
    [completeSignIn]
  )

  const api = useMemo(
    () =>
      state.status === "signedIn"
        ? new ApiClient(state.serverUrl, state.token, () => void signOut({ expired: true }))
        : null,
    [state, signOut]
  )

  const value = useMemo(
    () => ({ state, api, signIn, completeSignIn, signOut }),
    [state, api, signIn, completeSignIn, signOut]
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
  return ctx
}

/** For screens that only render when signed in. */
export function useApi(): ApiClient {
  const { api } = useAuth()
  if (!api) throw new Error("Not signed in")
  return api
}
