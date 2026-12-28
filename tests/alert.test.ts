import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { Alert, currentAlert, dismissAlert, resetAlerts, subscribeAlerts } from "../src/lib/alert"

beforeEach(resetAlerts)

test("an alert with no buttons gets an OK", () => {
  Alert.alert("Couldn't send", "Try again")
  assert.deepEqual(currentAlert()?.buttons, [{ text: "OK" }])
  assert.equal(currentAlert()?.message, "Try again")
})

test("alerts wait their turn", () => {
  Alert.alert("First")
  Alert.alert("Second")
  assert.equal(currentAlert()?.title, "First")
  dismissAlert()
  assert.equal(currentAlert()?.title, "Second")
  dismissAlert()
  assert.equal(currentAlert(), null)
})

test("a button's action runs after the alert is gone, and plain dismissal runs none", () => {
  let pressed = 0
  let openWhenPressed: boolean | null = null
  const confirm = {
    text: "Delete",
    style: "destructive" as const,
    onPress: () => {
      pressed++
      openWhenPressed = currentAlert() !== null
    },
  }
  Alert.alert("Delete?", undefined, [{ text: "Cancel", style: "cancel" }, confirm])
  dismissAlert()
  assert.equal(pressed, 0)
  Alert.alert("Delete?", undefined, [confirm])
  dismissAlert(confirm)
  assert.equal(pressed, 1)
  assert.equal(openWhenPressed, false)
})

test("an action can raise the next alert", () => {
  Alert.alert("Opened", undefined, [{ text: "Next", onPress: () => Alert.alert("Follow-up") }])
  dismissAlert(currentAlert()!.buttons[0])
  assert.equal(currentAlert()?.title, "Follow-up")
})

test("listeners hear about changes", () => {
  let calls = 0
  const off = subscribeAlerts(() => calls++)
  Alert.alert("One")
  dismissAlert()
  off()
  Alert.alert("Two")
  assert.equal(calls, 2)
})
