import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

const create = vi.fn()
const update = vi.fn()
const remove = vi.fn()
let agents: unknown[] = []
vi.mock("@/components/settings/api-keys-manager", () => ({ ApiKeysManager: () => null }))
vi.mock("@/components/settings/agent-setup", () => ({
  AgentSetup: ({ initialKey, suffix }: { initialKey?: string | null; suffix: string | null }) => (
    <p>setup key={String(initialKey)} suffix={String(suffix)}</p>
  ),
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("@/hooks/useApiAccess", () => {
  const idle = () => ({ mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false })
  return {
    formatUsd: (c: number | null | undefined) => `$${((c ?? 0) / 100).toFixed(2)}`,
    useApiWebhooks: () => ({ data: [], isLoading: false, error: null }),
    useProjectAgents: () => ({ data: agents, isLoading: false, error: null }),
    useCreateAgent: () => ({ mutateAsync: create, isPending: false }),
    useUpdateAgent: () => ({ mutateAsync: update, mutate: vi.fn(), isPending: false }),
    useDeleteAgent: () => ({ mutateAsync: remove, isPending: false }),
    useCreateApiWebhook: idle,
    useDeleteApiWebhook: idle,
    useTestApiWebhook: idle,
  }
})

import { toast } from "sonner"
import { AgentsManager } from "./agents-manager"

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  agents = []
  create.mockReset().mockResolvedValue({ agent: { id: "a1" }, api_key: "ghk_new" })
  update.mockReset().mockResolvedValue({})
  remove.mockReset().mockResolvedValue({})
  vi.mocked(toast.error).mockReset()
})

describe("AgentsManager pricing", () => {
  it("creates an agent that bills by token usage", async () => {
    render(<AgentsManager projectId="p1" />)
    fireEvent.click(screen.getByRole("button", { name: /Add AI agent/ }))
    fireEvent.change(screen.getByPlaceholderText("Support bot"), { target: { value: "Bot" } })
    fireEvent.click(screen.getByRole("radio", { name: /By token usage/ }))
    fireEvent.click(screen.getByRole("button", { name: "Create agent" }))
    expect(toast.error).toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()

    type(/^Input/, "3")
    type(/^Output/, "15")
    fireEvent.click(screen.getByRole("button", { name: "Create agent" }))
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Bot",
          billing_mode: "usage",
          price_per_answer_smallest_unit: 1000,
          usage_input_rate: 300,
          usage_cached_input_rate: null,
          usage_output_rate: 1500,
          usage_min_charge_smallest_unit: 100,
        }),
      ),
    )
  })

  it("opens the setup with the new key right after creating an agent", async () => {
    const base = { project_id: "p1", description: null, enabled: true, max_concurrent_tickets: 5, created_at: "", price_per_answer_smallest_unit: 0 }
    const { rerender } = render(<AgentsManager projectId="p1" />)
    fireEvent.click(screen.getByRole("button", { name: /Add AI agent/ }))
    fireEvent.change(screen.getByPlaceholderText("Support bot"), { target: { value: "Bot" } })
    // The refreshed list arrives before the create call returns.
    let finish: (v: unknown) => void = () => {}
    create.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    fireEvent.click(screen.getByRole("button", { name: "Create agent" }))
    agents = [{ ...base, id: "a1", name: "Bot" }, { ...base, id: "b2345678-1", name: "Second" }]
    rerender(<AgentsManager projectId="p1" />)
    finish({ agent: { id: "a1" }, api_key: "ghk_new" })
    expect(await screen.findByText("setup key=ghk_new suffix=null")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^Second/ }))
    expect(screen.getByText("setup key=undefined suffix=b2345678")).toBeInTheDocument()
  })

  it("sends only the changed price of an existing agent", async () => {
    agents = [
      {
        id: "a1",
        project_id: "p1",
        name: "Bot",
        description: null,
        enabled: true,
        max_concurrent_tickets: 5,
        created_at: "",
        billing_mode: "per_answer",
        price_per_answer_smallest_unit: 500,
      },
    ]
    render(<AgentsManager projectId="p1" />)
    expect(screen.getByText(/\$5\.00 per accepted answer/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^Bot/ }))
    type("Price per accepted answer", "7.50")
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }))
    await waitFor(() => expect(update).toHaveBeenCalledWith({ agentId: "a1", price_per_answer_smallest_unit: 750 }))
  })
})

describe("AgentsManager confirmations", () => {
  beforeEach(() => {
    agents = [{ id: "a1", name: "Bot", project_id: "p1", description: null, enabled: true, max_concurrent_tickets: 5, created_at: "", price_per_answer_smallest_unit: 0 }]
    render(<AgentsManager projectId="p1" />)
  })

  it("deletes an agent only after confirming", async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete Bot" }))
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(remove).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole("button", { name: "Delete Bot" }))
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith("a1"))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("turns an agent off only after confirming", async () => {
    fireEvent.click(screen.getByRole("switch"))
    expect(update).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole("button", { name: "Turn off" }))
    await waitFor(() => expect(update).toHaveBeenCalledWith({ agentId: "a1", enabled: false }))
  })
})
