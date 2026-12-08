import assert from "node:assert/strict"
import { test } from "node:test"
import { ALL_REPOSITORIES, DEFAULT_VISIBILITY, isVisible, sortChats, treeRows } from "../src/lib/chat-tree"
import type { ChatSummary } from "../src/lib/types"

const chat = (id: string, patch: Partial<ChatSummary> = {}) =>
  ({ id, repo: "o/r", messageCount: 1, archived: false, pinned: false, lastActiveAt: 0, ...patch }) as ChatSummary

test("hides empty drafts and archived chats, keeps branches", () => {
  const show = (c: ChatSummary) => isVisible(c, ALL_REPOSITORIES, DEFAULT_VISIBILITY)
  assert.equal(show(chat("a", { messageCount: 0 })), false)
  assert.equal(show(chat("b", { messageCount: 0, parentChatId: "a" })), true)
  assert.equal(show(chat("c", { archived: true })), false)
  assert.equal(isVisible(chat("d"), "o/other", DEFAULT_VISIBILITY), false)
})

test("nests branches under their parent and honours collapse", () => {
  const list = [chat("child", { parentChatId: "root" }), chat("root"), chat("orphan", { parentChatId: "gone" })]
  assert.deepEqual(
    treeRows(list, new Set()).map((r) => [r.chat.id, r.depth]),
    [["root", 0], ["child", 1], ["orphan", 0]]
  )
  assert.deepEqual(treeRows(list, new Set(["root"])).map((r) => r.chat.id), ["root", "orphan"])
})

test("sorts pinned first, then most recent", () => {
  const list = [chat("old"), chat("new", { lastActiveAt: 5 }), chat("pin", { pinned: true })]
  assert.deepEqual(sortChats(list).map((c) => c.id), ["pin", "new", "old"])
})
