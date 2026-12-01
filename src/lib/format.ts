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

export function scheduleLabel(job: { triggerType: "interval" | "incoming"; intervalMinutes: number }): string {
  if (job.triggerType === "incoming") return "Webhook"
  const m = job.intervalMinutes
  if (m % 1440 === 0) return m === 1440 ? "Every day" : `Every ${m / 1440} days`
  if (m % 60 === 0) return m === 60 ? "Every hour" : `Every ${m / 60} hours`
  return `Every ${m} min`
}

export function durationLabel(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s`
  return `${Math.floor(m / 60)}h ${m % 60}m`
}
