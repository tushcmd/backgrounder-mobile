// Adapted from jamesmurdza/background-agents (Apache-2.0).
// Copyright 2026 James Murdza and Daytona Platforms Inc. Modified by Muturi David.
// Ported from the web app (packages/web/lib/chat-tree.ts) so the sidebar shows
// the same chats, in the same tree, under the same filters.

import { NEW_REPOSITORY, type ChatSummary } from "./types"

export const ALL_REPOSITORIES = "__all__"

export interface Visibility {
  active: boolean
  scheduled: boolean
  archived: boolean
}

export const DEFAULT_VISIBILITY: Visibility = { active: true, scheduled: true, archived: false }

export function sortChats(chats: ChatSummary[]): ChatSummary[] {
  return [...chats].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.lastActiveAt - a.lastActiveAt)
}

export function chatTitle(chat: ChatSummary): string {
  return chat.displayName || chat.scheduledJobRun?.jobName || "Untitled"
}

export function repoName(repo: string): string {
  if (repo === ALL_REPOSITORIES) return "All repositories"
  if (repo === NEW_REPOSITORY) return "No repository"
  return repo.slice(repo.lastIndexOf("/") + 1)
}

/** Empty chats are abandoned drafts unless they were branched or have a sandbox. */
export function isRealChat(chat: ChatSummary): boolean {
  return chat.messageCount > 0 || !!chat.parentChatId || !!chat.sandboxId
}

export function isVisible(chat: ChatSummary, repo: string, show: Visibility): boolean {
  if (!isRealChat(chat)) return false
  const scheduled = !!chat.scheduledJobRun
  const byToggle =
    (show.active && !scheduled && !chat.archived) || (show.scheduled && scheduled) || (show.archived && chat.archived)
  return byToggle && (repo === ALL_REPOSITORIES || chat.repo === repo)
}

export interface TreeRow {
  chat: ChatSummary
  depth: number
  hasChildren: boolean
}

/** Flattens the branch tree for a list, skipping children of collapsed chats. */
export function treeRows(chats: ChatSummary[], collapsed: ReadonlySet<string>): TreeRow[] {
  const ids = new Set(chats.map((c) => c.id))
  const children = new Map<string, ChatSummary[]>()
  const roots: ChatSummary[] = []
  for (const chat of chats) {
    const parent = chat.parentChatId
    if (parent && ids.has(parent)) children.set(parent, [...(children.get(parent) ?? []), chat])
    else roots.push(chat)
  }
  const rows: TreeRow[] = []
  const walk = (chat: ChatSummary, depth: number) => {
    const kids = children.get(chat.id) ?? []
    rows.push({ chat, depth, hasChildren: kids.length > 0 })
    if (!collapsed.has(chat.id)) for (const kid of kids) walk(kid, depth + 1)
  }
  for (const root of roots) walk(root, 0)
  return rows
}
