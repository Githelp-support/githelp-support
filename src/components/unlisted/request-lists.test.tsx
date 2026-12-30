import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

const { approve, reject, withdraw, state } = vi.hoisted(() => ({
  approve: vi.fn(async () => ({})),
  reject: vi.fn(async () => ({})),
  withdraw: vi.fn(async () => ({ withdrawn: true })),
  state: { requests: {} as Record<string, unknown>, applications: {} as Record<string, unknown> },
}))
vi.mock("@/lib/supabase/client", () => ({ supabase: {} }))
vi.mock("@/hooks/useUnlisted", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useUnlisted")>()),
  useMySupportRequests: () => state.requests,
  useWithdrawRequest: () => ({ mutateAsync: withdraw, isPending: false }),
}))
vi.mock("@/hooks/useStaff", () => ({
  useHelperApplications: () => state.applications,
  useApproveApplication: () => ({ mutateAsync: approve, isPending: false }),
  useRejectApplication: () => ({ mutateAsync: reject, isPending: false }),
}))

import { MyRequests } from "./my-requests"
import { HelperApplications } from "@/components/staff/helper-applications"

const loaded = (data: unknown[]) => ({ data, isLoading: false, error: null, refetch: vi.fn() })

describe("MyRequests", () => {
  const request = { repo: "acme/dates", created_at: "2026-12-20T10:00:00Z", pledge_smallest_unit: 5000, ticket_id: "t1", status: "waiting" }

  it("links to the ticket and withdraws only waiting requests", () => {
    state.requests = loaded([request, { ...request, repo: "acme/other", ticket_id: null, status: "maintainers_joined" }])
    render(<MyRequests />)
    expect(screen.getByRole("link", { name: "Open ticket" }).getAttribute("href")).toBe("/support/chat?ticket=t1")
    fireEvent.click(screen.getByRole("button", { name: "Withdraw" }))
    expect(withdraw).toHaveBeenCalledWith("acme/dates")
  })

  it("offers a retry when loading fails", () => {
    const refetch = vi.fn()
    state.requests = { data: undefined, isLoading: false, error: new Error("offline"), refetch }
    render(<MyRequests />)
    expect(screen.getByText("offline")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(refetch).toHaveBeenCalled()
  })
})

describe("HelperApplications", () => {
  beforeEach(() => {
    state.applications = loaded([{
      id: "h1",
      repo: "acme/dates",
      user: { id: "u1", name: "Ada", email: null, avatar_url: null, github_login: null },
      motivation: "I fixed the parser.",
      evidence: { merged_prs: 8, commits: 31, profile_url: null },
      status: "pending",
      created_at: "2026-12-20T10:00:00Z",
    }])
  })

  it("shows the application before it can be approved, and rejects only with a reason", () => {
    render(<HelperApplications />)
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Review Ada" }))
    expect(screen.getByText("I fixed the parser.")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Reject" }))
    expect(reject).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Approve" }))
    expect(approve).toHaveBeenCalledWith({ id: "h1" })
  })
})
