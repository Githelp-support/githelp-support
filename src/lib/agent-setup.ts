/**
 * Setting up a project's AI agent on GitHub Actions: the workflow file, and
 * links that open GitHub with everything filled in that can be. Secrets are
 * never put in a link or in the file.
 */
export const AGENT_ACTION = process.env.NEXT_PUBLIC_AGENT_ACTION ?? "Githelp-support/agent@v1"

export type AgentProvider = "anthropic" | "openai" | "gemini"

export const AGENT_PROVIDERS: Record<AgentProvider, { label: string; secret: string; keysUrl: string; needsModel: boolean }> = {
  anthropic: { label: "Claude", secret: "ANTHROPIC_API_KEY", keysUrl: "https://console.anthropic.com/settings/keys", needsModel: false },
  openai: { label: "OpenAI", secret: "OPENAI_API_KEY", keysUrl: "https://platform.openai.com/api-keys", needsModel: true },
  gemini: { label: "Gemini", secret: "GEMINI_API_KEY", keysUrl: "https://aistudio.google.com/apikey", needsModel: true },
}

export interface AgentWorkflowOptions {
  /** owner/name */
  repo: string
  mcpUrl: string
  provider: AgentProvider
  model: string
  /** Private repositories pay for run minutes: run less often, stop sooner. */
  isPrivate: boolean
  /** Tells a second agent's file and secret apart from the first one's; null for the first. */
  suffix: string | null
}

/** "owner/name" from a name or GitHub URL, or null. Only characters that are safe in links and YAML. */
export function parseRepo(value: string): string | null {
  const m = value.trim().match(/^(?:https:\/\/github\.com\/)?([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/)
  return m ? `${m[1]}/${m[2]}` : null
}

/** Model names: letters, digits and . _ : / - only. */
export const isModelName = (value: string) => /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/.test(value)

export const agentSecretName = (suffix: string | null) => `GITHELP_AGENT_KEY${suffix ? `_${suffix.toUpperCase()}` : ""}`
const workflowId = (suffix: string | null) => `githelp-agent${suffix ? `-${suffix}` : ""}`
export const agentWorkflowPath = (suffix: string | null) => `.github/workflows/${workflowId(suffix)}.yml`

export function agentWorkflow({ repo, mcpUrl, provider, model, isPrivate, suffix }: AgentWorkflowOptions): string {
  const id = workflowId(suffix)
  return `name: ${id}
on:
  schedule:
    - cron: "${isPrivate ? "7 * * * *" : "7,22,37,52 * * * *"}"
  workflow_dispatch:
  push:
    paths: [${agentWorkflowPath(suffix)}]
permissions:
  contents: read
concurrency: ${id}
jobs:
  answer:
    if: github.repository == '${repo}' && (github.event_name != 'push' || github.ref_name == github.event.repository.default_branch)
    runs-on: ubuntu-latest
    timeout-minutes: 45
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: ${AGENT_ACTION}
        with:
          githelp-url: ${mcpUrl}
          githelp-key: \${{ secrets.${agentSecretName(suffix)} }}
          provider: ${provider}
          ai-key: \${{ secrets.${AGENT_PROVIDERS[provider].secret} }}
${model ? `          model: "${model}"\n` : ""}${isPrivate ? "          idle-minutes: 1\n" : ""}`
}

export function agentGithubLinks(repo: string, branch: string, suffix: string | null, workflow: string) {
  const base = `https://github.com/${repo}`
  const query = new URLSearchParams({ filename: agentWorkflowPath(suffix), value: workflow })
  return {
    newSecret: `${base}/settings/secrets/actions/new`,
    newWorkflow: `${base}/new/${branch.split("/").map(encodeURIComponent).join("/")}?${query}`,
    runs: `${base}/actions/workflows/${workflowId(suffix)}.yml`,
  }
}

/** Result of the agent's own check when it starts (backend tool report_setup_check). */
export interface AgentSetupCheck {
  ok: boolean
  problem: string | null
  model: string | null
  sample_answer: string | null
  checked_at: string
}

const PROBLEMS: Record<string, string> = {
  ai_key_rejected: "Your AI provider didn't accept the key. Check the AI provider secret on GitHub.",
  ai_model_not_found: "Your AI provider doesn't know this model. Check the model name in the workflow file.",
  ai_quota: "Your AI provider refused the request because of a usage limit or missing credit. Check your account there.",
  ai_unavailable: "Your AI provider didn't answer. The agent tries again on its next run.",
  repository_unreadable: "The agent couldn't read the repository. Check that the workflow still has its checkout step.",
  configuration: "A setting is missing or wrong. OpenAI and Gemini need a model name.",
}

export const setupProblemText = (problem: string | null): string =>
  PROBLEMS[problem ?? ""] ?? "The agent's check failed. Its GitHub Actions log says why."
