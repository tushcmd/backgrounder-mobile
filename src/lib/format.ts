export function timeAgo(ms: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000))
  if (s < 60) return "just now"
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

const PHASE_LABELS: Record<string, string> = {
  cleaning: "Wrapping up",
  usage: "Recording usage",
  pushing: "Pushing to GitHub",
  checking: "Checking the branch",
}

export function phaseLabel(phase: string): string {
  return PHASE_LABELS[phase] ?? "Finishing"
}
