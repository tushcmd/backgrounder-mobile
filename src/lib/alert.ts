// An in-app replacement for React Native's Alert. Same call shape, so
// `Alert.alert(title, message, buttons)` works as before, but the dialog is
// drawn by <AlertHost /> in the app's own style instead of the system's.
// Kept free of native modules so the queue can be unit tested.

export interface AlertButton {
  text?: string
  style?: "default" | "cancel" | "destructive"
  onPress?: () => void
}

export interface AlertRequest {
  id: number
  title: string
  message?: string
  buttons: AlertButton[]
}

let nextId = 1
let queue: AlertRequest[] = []
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())

/** The alert on screen, or null. Alerts raised while one is open wait their turn. */
export function currentAlert(): AlertRequest | null {
  return queue[0] ?? null
}

export function subscribeAlerts(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Closes the alert on screen. The tapped button's action runs after it is gone. */
export function dismissAlert(button?: AlertButton) {
  if (!queue.length) return
  queue = queue.slice(1)
  emit()
  button?.onPress?.()
}

export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    queue = [...queue, { id: nextId++, title, message, buttons: buttons?.length ? buttons : [{ text: "OK" }] }]
    emit()
  },
}

/** For tests. */
export function resetAlerts() {
  queue = []
  emit()
}
