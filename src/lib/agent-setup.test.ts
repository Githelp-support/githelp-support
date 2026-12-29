import { describe, expect, it } from "vitest"
import { agentGithubLinks, agentWorkflow, isModelName, parseRepo } from "./agent-setup"

const options = {
  repo: "acme/dates",
  mcpUrl: "https://x.supabase.co/functions/v1/mcp",
  provider: "anthropic" as const,
  model: "",
  isPrivate: false,
  suffix: null,
}

describe("agent setup", () => {
  it("writes a read-only workflow that takes its keys from secrets", () => {
    const yml = agentWorkflow(options)
    expect(yml).toContain("permissions:\n  contents: read\n")
    expect(yml).toContain("persist-credentials: false")
    expect(yml).toContain("githelp-key: ${{ secrets.GITHELP_AGENT_KEY }}")
    expect(yml).toContain("ai-key: ${{ secrets.ANTHROPIC_API_KEY }}")
    expect(yml).toContain("github.repository == 'acme/dates'")
    expect(yml).not.toContain("model:")
  })

  it("keeps a second agent apart, and runs private repositories less often", () => {
    const yml = agentWorkflow({ ...options, provider: "openai", model: "some-model", isPrivate: true, suffix: "ab12cd34" })
    expect(yml).toContain("name: githelp-agent-ab12cd34")
    expect(yml).toContain("secrets.GITHELP_AGENT_KEY_AB12CD34")
    expect(yml).toContain('cron: "7 * * * *"')
    expect(yml).toContain('          model: "some-model"\n          idle-minutes: 1\n')
  })

  it("links to the prefilled file", () => {
    const links = agentGithubLinks("acme/dates", "release/1.x", null, "a: b\n")
    const url = new URL(links.newWorkflow)
    expect(url.pathname).toBe("/acme/dates/new/release/1.x")
    expect(url.searchParams.get("filename")).toBe(".github/workflows/githelp-agent.yml")
    expect(url.searchParams.get("value")).toBe("a: b\n")
  })

  it("accepts only plain repository and model names", () => {
    expect(parseRepo("https://github.com/acme/dates.git")).toBe("acme/dates")
    expect(parseRepo("acme/dates' || true")).toBeNull()
    expect(isModelName("vendor/model-1.5")).toBe(true)
    expect(isModelName('x"\n  run: evil')).toBe(false)
  })
})
