import { ApiError, type ApiClient } from "./api"
import type { ChatSummary, ConflictState } from "./types"

/** Every chat sandbox clones its repo here. */
const REPO_PATH = "/home/daytona/project"

export const NO_CONFLICT: ConflictState = { inRebase: false, inMerge: false, conflictedFiles: [] }

export type GitResult = { done: true; needsSync?: boolean } | { done: false; conflict: ConflictState }

type Action = "merge" | "rebase" | "abort-merge" | "abort-rebase" | "check-rebase-status"

/**
 * Runs a sandbox git action. An expired sandbox (410) is recreated and the call
 * retried once, as the web app does. A conflict left in the working tree is a
 * result, not an error.
 */
export async function gitAction(
  api: ApiClient,
  chat: ChatSummary,
  action: Action,
  extra: Record<string, unknown> = {}
): Promise<GitResult> {
  const [repoOwner, repoApiName] = chat.repo.split("/")
  const run = (sandboxId: string) =>
    api.sandboxGit<{ needsSync?: boolean }>({
      sandboxId,
      repoPath: REPO_PATH,
      action,
      repoOwner,
      repoApiName,
      currentBranch: chat.branch ?? undefined,
      chatId: chat.id,
      ...extra,
    })
  try {
    let res: { needsSync?: boolean }
    try {
      res = await run(chat.sandboxId!)
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 410)) throw e
      res = await run((await api.recreateSandbox(chat.id)).sandboxId)
    }
    return { done: true, needsSync: res.needsSync }
  } catch (e) {
    const body = e instanceof ApiError ? (e.body as { conflict?: boolean; inMerge?: boolean; conflictedFiles?: string[] }) : null
    if (e instanceof ApiError && e.status === 409 && body?.conflict) {
      const inMerge = !!body.inMerge
      return { done: false, conflict: { inMerge, inRebase: !inMerge, conflictedFiles: body.conflictedFiles ?? [] } }
    }
    throw e
  }
}

/** Passive check: the server answers "no conflict" rather than waking a sleeping sandbox. */
export function checkConflict(api: ApiClient, sandboxId: string): Promise<ConflictState> {
  return api.sandboxGit<ConflictState>({ sandboxId, repoPath: REPO_PATH, action: "check-rebase-status" })
}
