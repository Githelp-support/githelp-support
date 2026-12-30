import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { StrictMode } from "react"

// Stable like the real hook (the page's effect depends on it).
const router = { push: vi.fn(), replace: vi.fn() }
vi.mock("next/navigation", () => ({ useRouter: () => router }))

const getSession = vi.fn()
vi.mock("@/lib/supabase/client", () => ({ supabase: { auth: { getSession: () => getSession() } } }))

const createSandbox = vi.fn()
const fetchOwnSandboxId = vi.fn()
vi.mock("@/hooks/useProject", () => ({
  useCreateSandboxProject: () => ({ mutateAsync: createSandbox }),
  fetchOwnSandboxId: () => fetchOwnSandboxId(),
}))
const enterProject = vi.fn()
vi.mock("@/hooks/useEnterProject", () => ({ useEnterProject: () => enterProject }))
vi.mock("@/hooks/useGuestPresence", () => ({ useGuestSignInPresence: vi.fn() }))
vi.mock("@/components/auth/sign-in-options", () => ({
  SignInOptions: ({ confirmPath }: { confirmPath: string }) => <div data-testid="options">{confirmPath}</div>,
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import SandboxSignInPage from "./page"

const renderPage = () =>
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <SandboxSignInPage />
      </QueryClientProvider>
    </StrictMode>,
  )

const signedIn = { data: { session: { user: { id: "u1" } } } }

describe("/auth/sandbox", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => {})
    getSession.mockResolvedValue(signedIn)
    fetchOwnSandboxId.mockResolvedValue(null)
    createSandbox.mockResolvedValue({ success: true, project: { project_id: "sandbox-1" } })
    enterProject.mockResolvedValue("admin")
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ["a signed-out visitor", null],
    ["an anonymous support guest", { user: { id: "g1", is_anonymous: true } }],
  ])("offers sign-in that returns here to %s", async (_name, session) => {
    getSession.mockResolvedValue({ data: { session } })
    renderPage()

    expect(await screen.findByTestId("options")).toHaveTextContent("/auth/confirmed?redirect=%2Fauth%2Fsandbox")
    expect(screen.getByText("Try the Githelp sandbox")).toBeInTheDocument()
    expect(createSandbox).not.toHaveBeenCalled()
  })

  it("creates one sandbox for a signed-in user and enters it as admin", async () => {
    renderPage()

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"))
    expect(createSandbox).toHaveBeenCalledTimes(1)
    expect(enterProject).toHaveBeenCalledWith("sandbox-1", "admin")
  })

  it("enters the sandbox the user already has", async () => {
    fetchOwnSandboxId.mockResolvedValue("existing")
    renderPage()

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"))
    expect(enterProject).toHaveBeenCalledWith("existing", "admin")
    expect(createSandbox).not.toHaveBeenCalled()
  })

  it("enters the sandbox another tab created meanwhile", async () => {
    fetchOwnSandboxId.mockResolvedValueOnce(null).mockResolvedValueOnce("other-tab")
    createSandbox.mockRejectedValue(new Error("You already have a sandbox project"))
    renderPage()

    await waitFor(() => expect(enterProject).toHaveBeenCalledWith("other-tab", "admin"))
  })

  it("shows the error and creates the sandbox on retry", async () => {
    createSandbox.mockRejectedValueOnce(new Error("Provisioning failed"))
    renderPage()

    expect(await screen.findByText("Provisioning failed")).toBeInTheDocument()
    expect(router.replace).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(enterProject).toHaveBeenCalledWith("sandbox-1", "admin"))
  })
})
