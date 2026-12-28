// Push notification logic with no native imports, so it can be unit tested.
// The real expo-notifications, expo-device and SecureStore are wired in by
// pushNative.ts; everything here takes them as parameters.
//
// Server contract (POST/DELETE /api/user/push-subscriptions):
//   register   {"kind":"expo","endpoint":"ExponentPushToken[...]"}  -> {ok:true}, 400 if malformed
//   unregister {"endpoint":"<token>"}  -> 200 even if gone, 403 if the token now belongs to someone else

export type PermissionState = "granted" | "denied" | "undetermined"

export interface PushPermission {
  state: PermissionState
  /** False once the OS will no longer show the permission prompt. */
  canAskAgain: boolean
}

export interface PushApi {
  register(token: string): Promise<void>
  unregister(token: string): Promise<void>
}

export interface TokenStore {
  get(): Promise<string | null>
  set(token: string): Promise<void>
  clear(): Promise<void>
}

export interface NotificationsAdapter {
  /** Push tokens only exist on physical devices. */
  isPhysicalDevice(): boolean
  getPermission(): Promise<PushPermission>
  requestPermission(): Promise<PushPermission>
  /** Creates the Android channel; a no-op elsewhere. Must run before asking for permission. */
  ensureChannel(): Promise<void>
  getPushToken(): Promise<string>
}

export interface PushDeps {
  api: PushApi
  store: TokenStore
  notifications: NotificationsAdapter
}

export type PushFailure = "not-device" | "denied" | "token" | "unsupported-server" | "rejected" | "network"

export type RegisterResult = { ok: true; token: string } | { ok: false; reason: PushFailure; message: string }

const MESSAGES: Record<PushFailure, string> = {
  "not-device": "Push notifications need a physical phone.",
  denied: "Notifications are turned off for Backgrounder in your phone's settings.",
  token: "Couldn't get a push token from your phone. Try again in a moment.",
  "unsupported-server": "This server doesn't support push notifications yet.",
  rejected: "The server didn't accept this phone for notifications.",
  network: "Couldn't reach the server. Check your connection and try again.",
}

const fail = (reason: PushFailure): RegisterResult => ({ ok: false, reason, message: MESSAGES[reason] })

function statusOf(e: unknown): number | null {
  const status = (e as { status?: unknown } | null)?.status
  return typeof status === "number" ? status : null
}

/** Maps a failed register call to a reason the person can act on. */
export function classifyRegisterError(e: unknown): PushFailure {
  const status = statusOf(e)
  if (status === null) return "network"
  // 400/404 is what a server without the Expo push update answers.
  if (status === 400 || status === 404) return "unsupported-server"
  return "rejected"
}

/**
 * Turns notifications on: channel, permission (asked here, never at launch),
 * token, then the server. The token is saved locally only after the server
 * accepted it, so a failure leaves nothing behind.
 */
export async function registerForPush({ api, store, notifications }: PushDeps): Promise<RegisterResult> {
  if (!notifications.isPhysicalDevice()) return fail("not-device")

  let token: string
  try {
    await notifications.ensureChannel()
    let permission = await notifications.getPermission()
    if (permission.state !== "granted" && permission.canAskAgain) permission = await notifications.requestPermission()
    if (permission.state !== "granted") return fail("denied")
    token = await notifications.getPushToken()
  } catch {
    return fail("token")
  }

  try {
    await api.register(token)
  } catch (e) {
    return fail(classifyRegisterError(e))
  }
  await store.set(token)
  return { ok: true, token }
}

/**
 * Tells the server to stop sending to this phone, then forgets the token.
 * Never throws and never waits longer than `timeoutMs` for the server, so it
 * is safe to run before sign-out.
 */
export async function unregisterPush({ api, store }: Pick<PushDeps, "api" | "store">, timeoutMs = 3000): Promise<void> {
  let token: string | null = null
  try {
    token = await store.get()
  } catch {
    // fall through: nothing to unregister
  }
  if (token) {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        // 403 means another account owns this token now, so there is nothing of ours to remove.
        api.unregister(token).catch((e: unknown) => {
          if (statusOf(e) !== 403) throw e
        }),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, timeoutMs)
        }),
      ])
    } catch {
      // best effort
    } finally {
      if (timer) clearTimeout(timer)
    }
  }
  try {
    await store.clear()
  } catch {
    // best effort
  }
}

/**
 * Expo can hand out a new token. If the toggle is on (we hold a token), swap
 * the server's copy; if it's off, do nothing. Never throws.
 */
export async function handleTokenChange({ api, store }: Pick<PushDeps, "api" | "store">, newToken: string): Promise<boolean> {
  try {
    const current = await store.get()
    if (!current || current === newToken) return false
    await api.register(newToken)
    await store.set(newToken)
    // Best effort; the old token is dead anyway and the server prunes it.
    api.unregister(current).catch(() => {})
    return true
  } catch {
    return false
  }
}

/** The toggle is on only if the OS allows notifications and we registered a token. */
export function pushEnabled(permission: PermissionState, storedToken: string | null): boolean {
  return permission === "granted" && !!storedToken
}

/** The chat to open for a notification's data, or null for anything unusable. */
export function parseChatId(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null
  const chatId = (data as { chatId?: unknown }).chatId
  if (typeof chatId !== "string") return null
  const id = chatId.trim()
  // Chat ids are cuid-like; refuse anything that could break out of the route.
  return /^[A-Za-z0-9_-]{1,100}$/.test(id) ? id : null
}

/** Whether to show a foreground banner: not when that chat is already on screen. */
export function shouldShowBanner(data: unknown, activeChatId: string | null): boolean {
  const chatId = parseChatId(data)
  return !(chatId && chatId === activeChatId)
}
