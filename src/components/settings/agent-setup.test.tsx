import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const createKey = vi.fn()
const polling = vi.fn()
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("@/components/settings/api-keys-manager", () => ({
  CopyBlock: ({ label, value }: { label: string; value: string }) => <pre aria-label={label}>{value}</pre>,
}))
vi.mock("@/hooks/useProject", () => ({ useGetProjectRepo: () => ({ data: "acme/dates", isLoading: false }) }))
vi.mock("@/hooks/useApiAccess", () => ({
  mcpServerUrl: () => "https://x/mcp",
  useAgentCheckPolling: (...args: unknown[]) => polling(...args),
  useCreateApiKey: () => ({ mutateAsync: createKey, isPending: false }),
}))

import { AgentSetup } from "./agent-setup"
import type { ProjectAgent } from "@/hooks/useApiAccess"

const agent = { id: "a1", project_id: "p1", name: "Bot" } as ProjectAgent
const show = (extra: Partial<ProjectAgent> = {}, key?: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AgentSetup agent={{ ...agent, ...extra }} suffix={null} initialKey={key} />
    </QueryClientProvider>,
  )
const fileLink = () => screen.findByRole("link", { name: /Open the file/ })

beforeEach(() => {
  createKey.mockReset().mockResolvedValue({ plaintext_key: "ghk_made" })
  polling.mockReset()
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ default_branch: "trunk", private: false }))))
})

describe("AgentSetup", () => {
  it("prefills the workflow on the default branch and keeps the key out of the link", async () => {
    show({}, "ghk_secret")
    expect(screen.getByLabelText("First secret: value")).toHaveTextContent("ghk_secret")
    const href = (await fileLink()).getAttribute("href")!
    expect(href).toContain("/acme/dates/new/trunk?")
    expect(href).not.toContain("ghk_secret")
    expect(polling).toHaveBeenLastCalledWith("p1", true)
  })

  it("asks for a model where the provider needs one", async () => {
    show()
    await fileLink()
    fireEvent.click(screen.getByRole("radio", { name: "OpenAI" }))
    expect(screen.queryByRole("link", { name: /Open the file/ })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("Model name"), { target: { value: "some-model" } })
    expect((await fileLink()).getAttribute("href")).toContain("some-model")
  })

  it("makes a new key when the first one is gone", async () => {
    show()
    fireEvent.click(screen.getByRole("button", { name: "Create key" }))
    await waitFor(() => expect(screen.getByLabelText("First secret: value")).toHaveTextContent("ghk_made"))
  })

  it("shows the agent's own check", () => {
    const check = { ok: true, problem: null, model: "m", sample_answer: "Parses dates.", checked_at: "" }
    const { unmount } = show({ last_check: check })
    expect(screen.getByRole("status")).toHaveTextContent("It works (m)")
    expect(polling).toHaveBeenLastCalledWith("p1", false)
    unmount()
    show({ last_check: { ...check, ok: false, problem: "ai_key_rejected", sample_answer: null } })
    expect(screen.getByRole("status")).toHaveTextContent("didn't accept the key")
  })
})
