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

const PROJECT_NAME_TITLE = "What is the name of the project?"

const screens = [
  { name: "welcome", query: "", title: WELCOME_TITLE, controls: ["Admin", "Helper", "User"], isMember: false },
  {
    name: "existing member's admin project name",
    query: "new=1&role=admin",
    title: PROJECT_NAME_TITLE,
    controls: ["Back", "Next"],
    isMember: true,
  },
  {
    name: "existing member's helper project name",
    query: "new=1&role=helper",
    title: PROJECT_NAME_TITLE,
    controls: ["Back", "Next"],
    isMember: true,
  },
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
const controlsNamed = (name: string) => screen.getAllByRole("button", { name: new RegExp(`^${name}`) })
/** Fills in the name on the project-name step, so that Next is enabled. */
const enterProjectName = () => {
  const input = screen.queryByLabelText("Project name")
  if (input) fireEvent.change(input, { target: { value: "My project" } })
}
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

  describe.each(screens)("on the $name screen", ({ query, title, controls, isMember }) => {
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
      enterProjectName()
      expect(spinnerIn(sandboxCard())).toBeNull()

      fireEvent.click(sandboxCard())

      expect(spinnerIn(sandboxCard())).toBeInTheDocument()
      expect(sandboxCard()).toBeDisabled()
      for (const control of controls.flatMap(controlsNamed)) {
        expect(control).toBeDisabled()
        expect(spinnerIn(control)).toBeNull()
      }
      expect(push).not.toHaveBeenCalled()
    })

    it("shows an error toast and re-enables the options when creation fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      createSandbox.mockRejectedValue(new Error("Sandbox quota reached"))
      await renderPage({ query, isMember })
      enterProjectName()
      fireEvent.click(sandboxCard())

      await waitFor(() => expect(toastError).toHaveBeenCalledWith("Sandbox quota reached"))
      await waitFor(() => expect(sandboxCard()).toBeEnabled())
      expect(spinnerIn(sandboxCard())).toBeNull()
      for (const control of controls.flatMap(controlsNamed)) expect(control).toBeEnabled()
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

  it("moves from the add a new role screen to the project name step for existing members", async () => {
    await renderPage({ query: "new=1", isMember: true })
    expect(screen.getByText(ADD_ROLE_TITLE)).toBeInTheDocument()
    expect(querySandboxCard()).not.toBeInTheDocument()

    fireEvent.click(roleCard("Admin"))

    expect(screen.getByText(PROJECT_NAME_TITLE)).toBeInTheDocument()
    const next = screen.getByRole("button", { name: "Next" })
    expect(next.compareDocumentPosition(sandboxCard())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it.each([
    { name: "new users", query: "", isMember: false, onNameStep: false },
    { name: "existing members", query: "new=1", isMember: true, onNameStep: true },
  ])("is not offered in the project creation step for $name", async ({ query, isMember, onNameStep }) => {
    await renderPage({ query, isMember })
    fireEvent.click(roleCard("Admin"))
    expect(querySandboxCard() !== null).toBe(onNameStep)

    enterProjectName()
    fireEvent.click(screen.getByRole("button", { name: "Next" }))
    fireEvent.click(screen.getByRole("button", { name: "Yes, create the project" }))

    expect(screen.getByText("Create My project")).toBeInTheDocument()
    expect(querySandboxCard()).not.toBeInTheDocument()
  })
})
