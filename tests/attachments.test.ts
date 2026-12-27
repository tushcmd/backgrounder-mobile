import assert from "node:assert/strict"
import { test } from "node:test"
import { addAttachments, formatSize, MAX_FILES, MAX_TOTAL_BYTES, normalizeAttachment, type Attachment } from "../src/lib/attachments"

const file = (n: number, size = 1000): Attachment => ({ uri: `file:///f${n}.png`, name: `f${n}.png`, mimeType: "image/png", size })

test("adds new files and skips ones already there", () => {
  const first = addAttachments([], [file(1), file(2)])
  assert.equal(first.items.length, 2)
  const again = addAttachments(first.items, [file(2), file(3)])
  assert.deepEqual(again.items.map((a) => a.name), ["f1.png", "f2.png", "f3.png"])
  assert.equal(again.error, null)
})

test("stops at the file count limit", () => {
  const many = Array.from({ length: MAX_FILES + 3 }, (_, i) => file(i, 10))
  const { items, error } = addAttachments([], many)
  assert.equal(items.length, MAX_FILES)
  assert.match(error ?? "", /up to 20/)
})

test("leaves out a file that would pass the size limit but keeps the rest", () => {
  const big = file(1, MAX_TOTAL_BYTES)
  const small = file(2, 100)
  const { items, error } = addAttachments([file(0, 500)], [big, small])
  assert.deepEqual(items.map((a) => a.name), ["f0.png", "f2.png"])
  assert.match(error ?? "", /limited to 4\.0 MB/)
  assert.match(error ?? "", /f1\.png/)
})

test("files with an unknown size are accepted", () => {
  const { items, error } = addAttachments([], [{ uri: "file:///x", name: "x", mimeType: "text/plain" }])
  assert.equal(items.length, 1)
  assert.equal(error, null)
})

test("normalizeAttachment fills in missing names and types", () => {
  const a = normalizeAttachment({ uri: "file:///cache/My%20Shot.jpg?x=1" }, 0)
  assert.equal(a.name, "My Shot.jpg")
  assert.equal(a.mimeType, "application/octet-stream")
  assert.equal(normalizeAttachment({ uri: "" }, 2).name, "file-3")
})

test("formatSize", () => {
  assert.equal(formatSize(512), "512 B")
  assert.equal(formatSize(2048), "2 KB")
  assert.equal(formatSize(1.5 * 1024 * 1024), "1.5 MB")
})
