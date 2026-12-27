// Message attachments: the limits and rules, kept free of native modules so
// they can be unit tested. The limits match the web app, which stays under
// Vercel's 4.5 MB request cap by capping the combined size at 4 MB.

export interface Attachment {
  uri: string
  name: string
  mimeType: string
  /** Bytes, when the picker reports it. */
  size?: number
}

export const MAX_FILES = 20
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Fills in a name and type when the picker left them out. */
export function normalizeAttachment(a: Partial<Attachment> & { uri: string }, index: number): Attachment {
  const fromUri = decodeURIComponent(a.uri.split("/").pop() ?? "").split("?")[0]
  return {
    uri: a.uri,
    name: a.name?.trim() || fromUri || `file-${index + 1}`,
    mimeType: a.mimeType || "application/octet-stream",
    size: a.size,
  }
}

/**
 * Adds files to the pending list. Files already there (same uri) are skipped.
 * Files that would pass the count or size limit are left out, with a message
 * the caller can show.
 */
export function addAttachments(existing: Attachment[], incoming: Attachment[]): { items: Attachment[]; error: string | null } {
  const items = [...existing]
  let total = items.reduce((sum, a) => sum + (a.size ?? 0), 0)
  let error: string | null = null
  for (const file of incoming) {
    if (items.some((a) => a.uri === file.uri)) continue
    if (items.length >= MAX_FILES) {
      error = `You can attach up to ${MAX_FILES} files to a message.`
      break
    }
    if (total + (file.size ?? 0) > MAX_TOTAL_BYTES) {
      error = `Attachments are limited to ${formatSize(MAX_TOTAL_BYTES)} in total. Left out: ${file.name}.`
      continue
    }
    total += file.size ?? 0
    items.push(file)
  }
  return { items, error }
}
