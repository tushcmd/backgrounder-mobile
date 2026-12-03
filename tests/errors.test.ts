import assert from "node:assert/strict"
import { test } from "node:test"
import { ApiError, NETWORK_MESSAGE, describeError } from "../src/lib/api"

test("network failures get a friendly message", () => {
  assert.equal(describeError(new TypeError("Network request failed")), NETWORK_MESSAGE)
  assert.equal(describeError(new Error("fetch failed: java.net.UnknownHostException")), NETWORK_MESSAGE)
})

test("JSON error bodies are unwrapped, never shown raw", () => {
  assert.equal(describeError('{"error":"Sandbox is asleep"}'), "Sandbox is asleep")
  assert.equal(describeError('{"message":"Nope"}'), "Nope")
  assert.equal(describeError("<html>502 Bad Gateway</html>"), "Something went wrong.")
})

test("ApiError messages pass through", () => {
  assert.equal(describeError(new ApiError(409, "Asleep")), "Asleep")
})
