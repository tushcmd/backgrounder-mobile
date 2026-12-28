// The chat the person is looking at right now, so a notification for it isn't
// shown as a banner on top of it.

let current: string | null = null

export function setActiveChat(id: string | null) {
  current = id
}

export function getActiveChat(): string | null {
  return current
}
