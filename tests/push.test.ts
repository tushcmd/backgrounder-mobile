import assert from "node:assert/strict"
import { test } from "node:test"
import {
  classifyRegisterError,
  handleTokenChange,
  parseChatId,
  pushEnabled,
  registerForPush,
  shouldShowBanner,
  unregisterPush,
  type NotificationsAdapter,
  type PushApi,
  type PushPermission,
  type TokenStore,
} from "../src/lib/push"

const TOKEN = "ExponentPushToken[abc123]"

class FakeStore implements TokenStore {
  constructor(public value: string | null = null) {}
  calls: string[] = []
  async get() {
    return this.value
  }
  async set(t: string) {
    this.calls.push(`set:${t}`)
    this.value = t
  }
  async clear() {
    this.calls.push("clear")
    this.value = null
  }
}

function fakeApi(opts: { registerError?: unknown; unregisterError?: unknown; hang?: boolean } = {}) {
  const calls: string[] = []
  const api: PushApi = {
    async register(t) {
      calls.push(`register:${t}`)
      if (opts.registerError) throw opts.registerError
    },
    async unregister(t) {
      calls.push(`unregister:${t}`)
      if (opts.hang) return new Promise<void>(() => {})
      if (opts.unregisterError) throw opts.unregisterError
    },
  }
  return { api, calls }
}

function fakeNotifications(over: Partial<NotificationsAdapter> & { initial?: PushPermission; afterRequest?: PushPermission } = {}) {
  const calls: string[] = []
  const initial = over.initial ?? { state: "undetermined", canAskAgain: true }
  const afterRequest = over.afterRequest ?? { state: "granted", canAskAgain: true }
  const n: NotificationsAdapter = {
    isPhysicalDevice: over.isPhysicalDevice ?? (() => true),
    async getPermission() {
      calls.push("getPermission")
      return initial
    },
    async requestPermission() {
      calls.push("requestPermission")
      return afterRequest
    },
    async ensureChannel() {
      calls.push("ensureChannel")
    },
    getPushToken: over.getPushToken ?? (async () => TOKEN),
  }
  return { n, calls }
}

const err = (status?: number) => Object.assign(new Error("x"), status === undefined ? {} : { status })

test("register: creates the channel, asks permission, registers and saves the token", async () => {
  const { api, calls } = fakeApi()
  const store = new FakeStore()
  const { n, calls: nCalls } = fakeNotifications()
  const result = await registerForPush({ api, store, notifications: n })
  assert.deepEqual(result, { ok: true, token: TOKEN })
  assert.deepEqual(calls, [`register:${TOKEN}`])
  assert.equal(store.value, TOKEN)
  assert.deepEqual(nCalls, ["ensureChannel", "getPermission", "requestPermission"])
})

test("register: does not prompt when permission is already granted", async () => {
  const { n, calls } = fakeNotifications({ initial: { state: "granted", canAskAgain: true } })
  const result = await registerForPush({ api: fakeApi().api, store: new FakeStore(), notifications: n })
  assert.equal(result.ok, true)
  assert.ok(!calls.includes("requestPermission"))
})

test("register: permission denied saves nothing and never calls the server", async () => {
  const { api, calls } = fakeApi()
  const store = new FakeStore()
  const { n } = fakeNotifications({ afterRequest: { state: "denied", canAskAgain: false } })
  const result = await registerForPush({ api, store, notifications: n })
  assert.equal(result.ok, false)
  assert.equal(!result.ok && result.reason, "denied")
  assert.deepEqual(calls, [])
  assert.equal(store.value, null)
})

test("register: permanently denied is not asked again", async () => {
  const { n, calls } = fakeNotifications({ initial: { state: "denied", canAskAgain: false } })
  const result = await registerForPush({ api: fakeApi().api, store: new FakeStore(), notifications: n })
  assert.equal(!result.ok && result.reason, "denied")
  assert.ok(!calls.includes("requestPermission"))
})

test("register: not a physical device", async () => {
  const { n, calls } = fakeNotifications({ isPhysicalDevice: () => false })
  const result = await registerForPush({ api: fakeApi().api, store: new FakeStore(), notifications: n })
  assert.equal(!result.ok && result.reason, "not-device")
  assert.deepEqual(calls, [])
})

test("register: a token failure is reported and nothing is saved", async () => {
  const store = new FakeStore()
  const { n } = fakeNotifications({
    getPushToken: async () => {
      throw new Error("no play services")
    },
  })
  const result = await registerForPush({ api: fakeApi().api, store, notifications: n })
  assert.equal(!result.ok && result.reason, "token")
  assert.equal(store.value, null)
})

test("register: server failures roll back and say why", async () => {
  const cases: Array<[unknown, string]> = [
    [err(400), "unsupported-server"],
    [err(404), "unsupported-server"],
    [err(403), "rejected"],
    [err(500), "rejected"],
    [err(), "network"],
  ]
  for (const [error, reason] of cases) {
    const store = new FakeStore()
    const result = await registerForPush({ api: fakeApi({ registerError: error }).api, store, notifications: fakeNotifications().n })
    assert.equal(result.ok, false)
    assert.equal(!result.ok && result.reason, reason)
    assert.equal(store.value, null, `nothing saved for ${reason}`)
  }
  assert.equal(classifyRegisterError(err(401)), "rejected")
})

test("unregister: sends the stored token and clears it", async () => {
  const { api, calls } = fakeApi()
  const store = new FakeStore(TOKEN)
  await unregisterPush({ api, store })
  assert.deepEqual(calls, [`unregister:${TOKEN}`])
  assert.equal(store.value, null)
})

test("unregister: no stored token means no request", async () => {
  const { api, calls } = fakeApi()
  await unregisterPush({ api, store: new FakeStore() })
  assert.deepEqual(calls, [])
})

test("unregister: never throws and still clears when the server fails", async () => {
  for (const error of [err(500), err(), err(403)]) {
    const store = new FakeStore(TOKEN)
    await assert.doesNotReject(unregisterPush({ api: fakeApi({ unregisterError: error }).api, store }))
    assert.equal(store.value, null)
  }
})

test("unregister: gives up after the timeout", async () => {
  const store = new FakeStore(TOKEN)
  const started = Date.now()
  await unregisterPush({ api: fakeApi({ hang: true }).api, store }, 50)
  assert.ok(Date.now() - started < 1000)
  assert.equal(store.value, null)
})

test("unregister: survives a store that throws", async () => {
  const store: TokenStore = {
    get: async () => {
      throw new Error("keystore")
    },
    set: async () => {},
    clear: async () => {
      throw new Error("keystore")
    },
  }
  await assert.doesNotReject(unregisterPush({ api: fakeApi().api, store }))
})

test("token change: swaps the registration only while the toggle is on", async () => {
  const on = new FakeStore(TOKEN)
  const a = fakeApi()
  assert.equal(await handleTokenChange({ api: a.api, store: on }, "ExponentPushToken[new]"), true)
  assert.equal(on.value, "ExponentPushToken[new]")
  assert.deepEqual(a.calls, ["register:ExponentPushToken[new]", `unregister:${TOKEN}`])

  const off = new FakeStore(null)
  const b = fakeApi()
  assert.equal(await handleTokenChange({ api: b.api, store: off }, "ExponentPushToken[new]"), false)
  assert.deepEqual(b.calls, [])
  assert.equal(off.value, null)
})

test("token change: same token or a failing server changes nothing", async () => {
  const same = new FakeStore(TOKEN)
  assert.equal(await handleTokenChange({ api: fakeApi().api, store: same }, TOKEN), false)
  const failing = new FakeStore(TOKEN)
  assert.equal(await handleTokenChange({ api: fakeApi({ registerError: err(500) }).api, store: failing }, "ExponentPushToken[new]"), false)
  assert.equal(failing.value, TOKEN)
})

test("pushEnabled needs permission and a stored token", () => {
  assert.equal(pushEnabled("granted", TOKEN), true)
  assert.equal(pushEnabled("granted", null), false)
  assert.equal(pushEnabled("denied", TOKEN), false)
  assert.equal(pushEnabled("undetermined", TOKEN), false)
})

test("parseChatId accepts a plain id and ignores everything else", () => {
  assert.equal(parseChatId({ chatId: "cm8abc_123-x" }), "cm8abc_123-x")
  assert.equal(parseChatId({ chatId: "  cm8abc  " }), "cm8abc")
  for (const bad of [null, undefined, "chat", 5, {}, { chatId: 5 }, { chatId: "" }, { chatId: "../settings" }, { chatId: "a/b" }, { chatId: "x".repeat(101) }]) {
    assert.equal(parseChatId(bad), null)
  }
})

test("foreground banner is hidden only for the chat on screen", () => {
  assert.equal(shouldShowBanner({ chatId: "c1" }, "c1"), false)
  assert.equal(shouldShowBanner({ chatId: "c1" }, "c2"), true)
  assert.equal(shouldShowBanner({ chatId: "c1" }, null), true)
  assert.equal(shouldShowBanner({}, "c1"), true)
})
