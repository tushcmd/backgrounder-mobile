import { useCallback, useEffect, useState } from "react"
import { AppState } from "react-native"
import { useApi } from "@/lib/auth"
import { pushEnabled, registerForPush, unregisterPush, type PermissionState } from "@/lib/push"
import { notificationsAdapter, pushDeps, pushSupported, tokenStore } from "@/lib/pushNative"

async function readState() {
  if (!pushSupported) return null
  try {
    const [p, t] = await Promise.all([notificationsAdapter.getPermission(), tokenStore.get()])
    return { permission: p.state, canAskAgain: p.canAskAgain, token: t }
  } catch {
    return null // leave the last known state
  }
}

/**
 * The state of the "Push notifications" toggle for this phone. It comes from
 * the OS permission plus the token we registered, not from a flag of our own,
 * so it stays right if the person changes the permission in system settings.
 */
export function usePush() {
  const api = useApi()
  const [permission, setPermission] = useState<PermissionState>("undetermined")
  const [canAskAgain, setCanAskAgain] = useState(true)
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const current = await readState()
    if (!current) return
    setPermission(current.permission)
    setCanAskAgain(current.canAskAgain)
    setToken(current.token)
  }, [])

  useEffect(() => {
    let live = true
    void readState().then((current) => {
      if (!live || !current) return
      setPermission(current.permission)
      setCanAskAgain(current.canAskAgain)
      setToken(current.token)
    })
    const sub = AppState.addEventListener("change", (s) => s === "active" && void refresh())
    return () => {
      live = false
      sub.remove()
    }
  }, [refresh])

  const enable = useCallback(async () => {
    if (!api) return
    setBusy(true)
    setError(null)
    const result = await registerForPush(pushDeps(api))
    if (!result.ok) setError(result.message)
    await refresh()
    setBusy(false)
  }, [api, refresh])

  const disable = useCallback(async () => {
    if (!api) return
    setBusy(true)
    setError(null)
    const deps = pushDeps(api)
    await unregisterPush(deps)
    await refresh()
    setBusy(false)
  }, [api, refresh])

  return {
    supported: pushSupported,
    enabled: pushEnabled(permission, token),
    /** The OS permission was refused and can only be changed in system settings. */
    blocked: permission === "denied" && !canAskAgain,
    busy,
    error,
    enable,
    disable,
  }
}
