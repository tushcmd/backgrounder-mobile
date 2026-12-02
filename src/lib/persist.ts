// Keeps the last chats/jobs/settings on disk so a bad signal (or a cold start
// offline) shows the last known data instead of an empty list. The file lives
// in the app's private document directory and is deleted on sign-out.
// expo-file-system is loaded lazily: if the installed build lacks it, the app
// simply runs without a disk cache.

import type { Persister } from "@tanstack/react-query-persist-client"
import { Platform } from "react-native"

const FILE_NAME = "query-cache.json"

type FsFile = { exists: boolean; create(): void; write(s: string): void; text(): Promise<string>; delete(): void }

function openFile(): FsFile | null {
  if (Platform.OS === "web") return null
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("expo-file-system") as { File: new (...a: unknown[]) => FsFile; Paths: { document: unknown } }
    return new fs.File(fs.Paths.document, FILE_NAME)
  } catch {
    return null
  }
}

const file = openFile()

export const persister: Persister | null = file
  ? {
      persistClient: async (client) => {
        try {
          if (!file.exists) file.create()
          file.write(JSON.stringify(client))
        } catch {}
      },
      restoreClient: async () => {
        try {
          return file.exists ? JSON.parse(await file.text()) : undefined
        } catch {
          return undefined
        }
      },
      removeClient: async () => {
        try {
          if (file.exists) file.delete()
        } catch {}
      },
    }
  : null

export function clearPersistedCache(): void {
  void persister?.removeClient()
}

/** Only the top-level lists are saved; per-chat messages and diffs stay in memory. */
export function shouldPersist(queryKey: readonly unknown[]): boolean {
  return queryKey.length === 1 && ["chats", "jobs", "settings"].includes(String(queryKey[0]))
}
