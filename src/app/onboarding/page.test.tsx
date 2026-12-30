import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const push = vi.fn()
const replace = vi.fn()
// Stable reference: the page lists the router as an effect dependency.
const router = { push, replace }
let searchParams = new URLSearchParams()
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => searchParams,
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
  },
}))

const createSandbox = vi.fn()
const useHasSandbox = vi.fn()
vi.mock("@/hooks/useProject", () => ({
  PROJECT_SEARCH_MIN_LENGTH: 3,
  useCreateProject: () => ({ mutateAsync: vi.fn() }),
  useCreateProjectFromGitHub: () => ({ mutateAsync: vi.fn() }),
  useCreateSandboxProject: () => ({ mutateAsync: createSandbox }),
  useHasSandbox: () => useHasSandbox(),
  useListUserGithubRepos: () => ({ data: [], isLoading: false }),
  useSearchProjects: () => ({ data: [], isFetching: false }),
}))

const completeOnboarding = vi.fn()
const useOnboardingStatus = vi.fn()
vi.mock("@/hooks/useOnboardingStatus", () => ({
  useCompleteOnboarding: () => ({ mutateAsync: completeOnboarding }),
  useOnboardingStatus: () => useOnboardingStatus(),
}))

const enterProject = vi.fn()
vi.mock("@/hooks/useEnterProject", () => ({ useEnterProject: () => enterProject }))

const switchRole = vi.fn()
vi.mock("@/contexts/user-context", () => ({
  useUser: () => ({ user: { id: "user-1", email: "user@example.com" }, switchRole }),
}))

const toastError = vi.fn()
const toastSuccess = vi.fn()
vi.mock("sonner", () => ({
  toast: {
    error: (message: string) => toastError(message),
    success: (message: string) => toastSuccess(message),
  },
}))

import OnboardingPage from "./page"

const WELCOME_TITLE = "Welcome to Githelp! How will you use it?"
const ADD_ROLE_TITLE = "Add a new role"

const screens = [
  { name: "welcome", query: "", title: WELCOME_TITLE, roles: ["Admin", "Helper", "User"], isMember: false },
  { name: "add a new role", query: "new=1", title: ADD_ROLE_TITLE, roles: ["Admin", "Helper"], isMember: true },
]

/** Renders the page and lets the session check in its mount effect settle. */
async function renderPage({ query = "", isMember = false } = {}) {
  searchParams = new URLSearchParams(query)
  useOnboardingStatus.mockReturnValue({
    data: {
      needsOnboarding: !isMember,
      isMember,
      onboardingCompleted: isMember,
      hasPendingRequest: false,
      needsWaiting: false,
    },
    isLoading: false,
  })
  await act(async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <OnboardingPage />
      </QueryClientProvider>,
    )
  })
}

const sandboxCard = () => screen.getByRole("button", { name: /^Try a sandbox/ })
const querySandboxCard = () => screen.queryByRole("button", { name: /^Try a sandbox/ })
const roleCard = (title: string) => screen.getByRole("button", { name: new RegExp(`^${title}`) })
const spinnerIn = (element: HTMLElement) => element.querySelector(".animate-spin")

describe("OnboardingPage sandbox option", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()
    useHasSandbox.mockReturnValue({ data: false, isPending: false })
    createSandbox.mockResolvedValue({ success: true, project: { project_id: "sandbox-1" } })
    enterProject.mockResolvedValue("admin")
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe.each(screens)("on the $name screen", ({ query, title, roles, isMember }) => {
    it("is offered when the user has no sandbox", async () => {
      await renderPage({ query, isMember })

      expect(screen.getByText(title)).toBeInTheDocument()
      expect(sandboxCard()).toBeEnabled()
    })

    it("is hidden while the sandbox query is loading", async () => {
      useHasSandbox.mockReturnValue({ data: undefined, isPending: true })
      await renderPage({ query, isMember })

      expect(screen.getByText(title)).toBeInTheDocument()
      expect(querySandboxCard()).not.toBeInTheDocument()
    })

    it("is hidden when the user already has a sandbox", async () => {
      useHasSandbox.mockReturnValue({ data: true, isPending: false })
      await renderPage({ query, isMember })

      expect(screen.getByText(title)).toBeInTheDocument()
      expect(querySandboxCard()).not.toBeInTheDocument()
    })

    it("creates the sandbox, enters it as admin and navigates to the admin home", async () => {
      await renderPage({ query, isMember })
      fireEvent.click(sandboxCard())

      await waitFor(() => expect(push).toHaveBeenCalledWith("/"))
      expect(createSandbox).toHaveBeenCalledTimes(1)
      expect(enterProject).toHaveBeenCalledWith("sandbox-1", "admin")
      expect(toastError).not.toHaveBeenCalled()
    })

    it("shows the spinner on the sandbox card only and disables the other options while creating", async () => {
      createSandbox.mockReturnValue(new Promise(() => {}))
      await renderPage({ query, isMember })
      expect(spinnerIn(sandboxCard())).toBeNull()

      fireEvent.click(sandboxCard())

      expect(spinnerIn(sandboxCard())).toBeInTheDocument()
      expect(sandboxCard()).toBeDisabled()
      for (const role of roles) {
        expect(roleCard(role)).toBeDisabled()
        expect(spinnerIn(roleCard(role))).toBeNull()
      }
      expect(push).not.toHaveBeenCalled()
    })

    it("shows an error toast and re-enables the options when creation fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      createSandbox.mockRejectedValue(new Error("Sandbox quota reached"))
      await renderPage({ query, isMember })
      fireEvent.click(sandboxCard())

      await waitFor(() => expect(toastError).toHaveBeenCalledWith("Sandbox quota reached"))
      await waitFor(() => expect(sandboxCard()).toBeEnabled())
      expect(spinnerIn(sandboxCard())).toBeNull()
      for (const role of roles) expect(roleCard(role)).toBeEnabled()
      expect(enterProject).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
    })
  })

  it("shows the sidebar's role icons on the welcome screen", async () => {
    await renderPage()

    for (const [title, role] of [["Admin", "admin"], ["Helper", "helper"], ["User", "user"]]) {
      expect(
        roleCard(title).querySelector(`[data-slot="role-icon"] [data-role-glyph="${role}"]`),
      ).toBeInTheDocument()
    }
  })

  it("is still available in the admin project creation step", async () => {
    await renderPage()
    fireEvent.click(roleCard("Admin"))
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "My project" } })
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    fireEvent.click(screen.getByRole("button", { name: "Yes, create the project" }))

    expect(screen.getByText("Create My project")).toBeInTheDocument()
    fireEvent.click(sandboxCard())

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"))
    expect(createSandbox).toHaveBeenCalledTimes(1)
    expect(enterProject).toHaveBeenCalledWith("sandbox-1", "admin")
  })
})
