// Adapted from jamesmurdza/background-agents (Apache-2.0).
// Copyright 2026 James Murdza and Daytona Platforms Inc. Modified by Muturi David.
// Subset of jamesmurdza/background-agents packages/common/src/agents.ts:
// the agent list, labels, credential flags and the "can this user run this
// model?" check, ported as-is so the pickers lock the same models the web does.

import {
  agentModels,
  defaultAgentModel,
  SHARED_CLAUDE_POOL_EXCLUDED_MODELS,
  SHARED_GEMINI_POOL_PRO_MODELS,
  SHARED_OPENCODE_ALLOWED,
  type ModelOption,
} from "./agent-models"

export { agentModels, defaultAgentModel, type ModelOption }

export type Agent =
  | "claude-code"
  | "opencode"
  | "codex"
  | "command-code"
  | "copilot"
  | "droid"
  | "eliza"
  | "gemini"
  | "goose"
  | "kilo"
  | "kimi"
  | "pi"

export const ALL_AGENTS: Agent[] = [
  "claude-code",
  "opencode",
  "kilo",
  "gemini",
  "droid",
  "command-code",
  "pi",
  "codex",
  "copilot",
  "goose",
  "kimi",
  "eliza",
]

export const agentLabels: Record<Agent, string> = {
  "claude-code": "Claude Code",
  opencode: "OpenCode",
  codex: "Codex",
  "command-code": "Command Code",
  copilot: "GitHub Copilot",
  droid: "Factory Droid",
  eliza: "Eliza",
  gemini: "Gemini",
  goose: "Goose",
  kilo: "Kilo",
  kimi: "Kimi Code",
  pi: "Pi",
}

export type ProviderId =
  | "anthropic"
  | "commandcode"
  | "github"
  | "openai"
  | "opencode"
  | "gemini"
  | "kilo"
  | "kimi"
  | "factory"
  | "netlify"

export type CredentialId =
  | "ANTHROPIC_API_KEY"
  | "CLAUDE_CODE_CREDENTIALS"
  | "CODEX_CREDENTIALS"
  | "COMMAND_CODE_API_KEY"
  | "COPILOT_GITHUB_TOKEN"
  | "OPENAI_API_KEY"
  | "OPENCODE_API_KEY"
  | "GEMINI_API_KEY"
  | "KILO_API_KEY"
  | "KIMI_API_KEY"
  | "FACTORY_API_KEY"
  | "NETLIFY_OAUTH_TOKEN"

export type CredentialFlags = Partial<Record<CredentialId, boolean>> & {
  CLAUDE_SHARED_POOL_AVAILABLE?: boolean
  SHARED_BALANCE_EXHAUSTED?: boolean
  OPENCODE_API_KEY_SHARED?: boolean
  OPENCODE_API_KEY_USER?: boolean
  GEMINI_API_KEY_SHARED?: boolean
  GEMINI_API_KEY_USER?: boolean
}

const PROVIDER_ENV: Record<ProviderId, CredentialId[]> = {
  anthropic: ["ANTHROPIC_API_KEY"],
  commandcode: ["COMMAND_CODE_API_KEY"],
  github: ["COPILOT_GITHUB_TOKEN"],
  openai: ["OPENAI_API_KEY"],
  opencode: ["OPENCODE_API_KEY"],
  gemini: ["GEMINI_API_KEY"],
  kilo: ["KILO_API_KEY"],
  kimi: ["KIMI_API_KEY"],
  factory: ["FACTORY_API_KEY"],
  netlify: [],
}

export function isAgent(value: string | null | undefined): value is Agent {
  return !!value && (ALL_AGENTS as string[]).includes(value)
}

export function hasCredentialsForModel(
  model: ModelOption,
  flags: CredentialFlags | null | undefined,
  agent?: Agent
): boolean {
  if (!model.requiresKey || model.requiresKey === "none") return true
  if (model.requiresKey === "anthropic") {
    if (agent !== "claude-code") return !!flags?.ANTHROPIC_API_KEY
    if (SHARED_CLAUDE_POOL_EXCLUDED_MODELS.has(model.value)) {
      return !!flags?.ANTHROPIC_API_KEY || !!flags?.CLAUDE_CODE_CREDENTIALS
    }
    if (flags?.SHARED_BALANCE_EXHAUSTED) {
      return !!flags?.ANTHROPIC_API_KEY || !!flags?.CLAUDE_CODE_CREDENTIALS
    }
    return !!(flags?.ANTHROPIC_API_KEY || flags?.CLAUDE_CODE_CREDENTIALS || flags?.CLAUDE_SHARED_POOL_AVAILABLE)
  }
  if (model.requiresKey === "opencode") {
    if (flags?.OPENCODE_API_KEY_USER) return true
    if (flags?.OPENCODE_API_KEY_SHARED) {
      if (flags?.SHARED_BALANCE_EXHAUSTED) return false
      return SHARED_OPENCODE_ALLOWED.has(model.value)
    }
    return false
  }
  if (model.requiresKey === "gemini") {
    if (flags?.GEMINI_API_KEY_SHARED && !flags?.GEMINI_API_KEY_USER) {
      if (flags?.SHARED_BALANCE_EXHAUSTED) return false
      return !SHARED_GEMINI_POOL_PRO_MODELS.has(model.value)
    }
    return !!flags?.GEMINI_API_KEY
  }
  if (model.requiresKey === "openai") {
    if (agent !== "codex") return !!flags?.OPENAI_API_KEY
    if (model.value === "gpt-5.5") return !!flags?.OPENAI_API_KEY && !flags?.CODEX_CREDENTIALS
    return !!(flags?.OPENAI_API_KEY || flags?.CODEX_CREDENTIALS)
  }
  return PROVIDER_ENV[model.requiresKey].some((id) => flags?.[id])
}

/** An agent is usable when at least one of its models is. */
export function agentIsReady(agent: Agent, flags: CredentialFlags | null | undefined): boolean {
  return (agentModels[agent] ?? []).some((m) => hasCredentialsForModel(m, flags, agent))
}

/**
 * The web client's model resolution: the saved default if it belongs to this
 * agent and is usable, else the agent's default if usable, else its first
 * usable model, else the agent's default anyway.
 */
export function resolveModelForAgent(
  agent: Agent,
  flags: CredentialFlags | null | undefined,
  preferred?: string | null
): string {
  const models = agentModels[agent] ?? []
  const usable = (value: string) => {
    const m = models.find((x) => x.value === value)
    return !!m && hasCredentialsForModel(m, flags, agent)
  }
  if (preferred && usable(preferred)) return preferred
  const fallback = defaultAgentModel[agent]
  if (usable(fallback)) return fallback
  return models.find((m) => hasCredentialsForModel(m, flags, agent))?.value ?? fallback
}

export function modelLabel(agent: string, model: string | null | undefined): string {
  if (!model) return "Default"
  const found = isAgent(agent) ? agentModels[agent]?.find((m) => m.value === model) : undefined
  return found?.label ?? model
}
