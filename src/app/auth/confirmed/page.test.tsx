import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const router = { push: vi.fn() }
const search = new URLSearchParams("redirect=%2Fauth%2Fsandbox")
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => search }))

const getSession = vi.fn()
const invoke = vi.fn()
vi.mock("@/lib/supabase/client", () => {
  const query = {
    select: () => query,
    eq: () => query,
    is: () => query,
    limit: () => Promise.resolve({ data: [] }),
  }
  return {
    supabase: {
      auth: { getSession: () => getSession(), initialize: () => Promise.resolve({ error: null }) },
      from: () => query,
      functions: { invoke: (name: string) => invoke(name) },
    },
  }
})
vi.mock("@/hooks/useOnboardingStatus", () => ({
  useOnboardingStatus: () => ({ data: { needsOnboarding: true, isMember: false }, isLoading: false }),
}))
const acceptInvite = vi.fn()
vi.mock("@/hooks/useProject", () => ({ useAcceptProjectInvite: () => ({ mutateAsync: acceptInvite }) }))
const enterProject = vi.fn()
vi.mock("@/hooks/useEnterProject", () => ({ useEnterProject: () => enterProject }))
vi.mock("@/hooks/useGuestPresence", () => ({ useGuestSignInPresence: vi.fn() }))
vi.mock("@/lib/organizations", () => ({ ensureUserOrganization: vi.fn() }))
vi.mock("@/lib/guest-adoption", () => ({
  runGuestAdoptionFlow: async () => ({ status: "none" }),
  adoptionLandingForRedirect: () => null,
}))
vi.mock("@/lib/guest-adoption-toast", () => ({ notifyGuestAdoptionResult: vi.fn() }))

import AuthConfirmedPage from "./page"

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthConfirmedPage />
    </QueryClientProvider>,
  )

describe("/auth/confirmed for a sandbox sign-in", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    invoke.mockResolvedValue({ data: { success: true, invite: { token: "t1" } } })
    acceptInvite.mockResolvedValue({ project_id: "p1" })
    enterProject.mockResolvedValue("helper")
  })

  it.each(["google", "github"])("sends a new %s account to the sandbox, not the wizard or an invite", async (provider) => {
    getSession.mockResolvedValue({
      data: { session: { user: { id: "u1", app_metadata: { providers: [provider] } } } },
    })
    renderPage()

    await waitFor(() => expect(router.push).toHaveBeenCalled())
    expect(router.push.mock.calls).toEqual([["/auth/sandbox"]])
    expect(acceptInvite).not.toHaveBeenCalled()
  })

  it("returns to the sandbox sign-in page when the sign-in did not land", async () => {
    getSession.mockResolvedValue({ data: { session: null } })
    renderPage()

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/auth/sandbox"))
  })
})
