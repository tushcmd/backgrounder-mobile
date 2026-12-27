// Adapted from jamesmurdza/background-agents (Apache-2.0).
// Copyright 2026 James Murdza and Daytona Platforms Inc. Modified by Muturi David.
// MCP integrations offered in the connect sheet. Copied from the web app's
// packages/mcp/src/vendors/list.ts (not published as a package); keep in sync.

export interface McpIntegration {
  /** Route segment: /api/mcp/connect/<slug> and /api/chats/:id/mcp-servers/<path>. */
  slug: string
  name: string
  description: string
  iconUrl?: string
  /** McpServerConnection.qualifiedName for this integration. */
  qualifiedName: string
  /** Path under /api/chats/:id/mcp-servers/ that attaches it. */
  attachPath: string
}

export const MCP_INTEGRATIONS: readonly McpIntegration[] = [
  { slug: "github", name: "GitHub", description: "Repos, issues and pull requests", qualifiedName: "github/github", attachPath: "github" },
  { slug: "gmail", name: "Gmail", description: "Read and draft email", qualifiedName: "google/gmail", attachPath: "gmail" },
  { slug: "linear", name: "Linear", description: "Issues, projects and cycles in Linear", iconUrl: "https://linear.app/favicon.ico", qualifiedName: "linear/linear", attachPath: "vendor/linear" },
  { slug: "notion", name: "Notion", description: "Search, read and edit Notion pages", iconUrl: "https://www.notion.so/images/favicon.ico", qualifiedName: "notion/notion", attachPath: "vendor/notion" },
  { slug: "sentry", name: "Sentry", description: "Errors, issues and releases in Sentry", iconUrl: "https://sentry.io/favicon.ico", qualifiedName: "sentry/sentry", attachPath: "vendor/sentry" },
  { slug: "atlassian", name: "Atlassian", description: "Jira issues and Confluence pages", iconUrl: "https://www.atlassian.com/favicon.ico", qualifiedName: "atlassian/atlassian", attachPath: "vendor/atlassian" },
  { slug: "supabase", name: "Supabase", description: "Projects, databases and edge functions in Supabase", iconUrl: "https://supabase.com/favicon/favicon.ico", qualifiedName: "supabase/supabase", attachPath: "vendor/supabase" },
  { slug: "neon", name: "Neon", description: "Neon Postgres projects, branches and SQL", iconUrl: "https://neon.tech/favicon/favicon.png", qualifiedName: "neon/neon", attachPath: "vendor/neon" },
  { slug: "cloudflare", name: "Cloudflare", description: "Workers, KV, R2 and D1 in your Cloudflare account", iconUrl: "https://www.cloudflare.com/favicon.ico", qualifiedName: "cloudflare/cloudflare", attachPath: "vendor/cloudflare" },
  { slug: "huggingface", name: "Hugging Face", description: "Search models, datasets and Spaces on Hugging Face", iconUrl: "https://huggingface.co/favicon.ico", qualifiedName: "huggingface/huggingface", attachPath: "vendor/huggingface" },
  { slug: "monday", name: "monday.com", description: "Boards and items in monday.com", iconUrl: "https://monday.com/favicon.ico", qualifiedName: "monday/monday", attachPath: "vendor/monday" },
  { slug: "exa", name: "Exa", description: "Web search and page fetching via Exa", iconUrl: "https://exa.ai/images/favicon-32x32.png", qualifiedName: "exa/exa", attachPath: "vendor/exa" },
  { slug: "paddle", name: "Paddle", description: "Billing, subscriptions and customers in Paddle", iconUrl: "https://www.paddle.com/favicon.ico", qualifiedName: "paddle/paddle", attachPath: "vendor/paddle" },
  { slug: "context7", name: "Context7", description: "Up-to-date library documentation", iconUrl: "https://context7.com/favicon.ico", qualifiedName: "context7/context7", attachPath: "vendor/context7" },
  { slug: "vercel", name: "Vercel", description: "Projects, deployments and logs in Vercel", iconUrl: "https://mcp.vercel.com/icons/vercel-light.svg", qualifiedName: "vercel/vercel", attachPath: "vendor/vercel" },
]
