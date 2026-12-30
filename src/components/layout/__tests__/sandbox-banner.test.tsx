import { beforeEach, describe, it, expect, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

const push = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}))

const useProjectSelection = vi.fn()
vi.mock("@/contexts/project-context", () => ({
  useProjectSelection: () => useProjectSelection(),
}))

const useProject = vi.fn()
const useUserProjects = vi.fn()
vi.mock("@/hooks/useProject", () => ({
  useProject: (id: string) => useProject(id),
  useUserProjects: () => useUserProjects(),
}))

import { SandboxBanner } from "../sandbox-banner"

const sandbox = { id: "sandbox-1", sandbox: true, deleted_at: null }
const active = { id: "proj-1", sandbox: false, deleted_at: null }
const deleted = { id: "proj-2", sandbox: false, deleted_at: "2026-01-01T00:00:00Z" }

describe("SandboxBanner", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProjectSelection.mockReturnValue({ selectedProjectId: sandbox.id })
    useProject.mockReturnValue({ data: sandbox })
    useUserProjects.mockReturnValue({ data: [sandbox] })
  })

  it("renders nothing when the selected project is not sandbox", () => {
    useProjectSelection.mockReturnValue({ selectedProjectId: active.id })
    useProject.mockReturnValue({ data: active })
    useUserProjects.mockReturnValue({ data: [active] })
    const { container } = render(<SandboxBanner />)
    expect(useProject).toHaveBeenCalledWith(active.id)
    expect(container.firstChild).toBeNull()
  })

  it("shows the banner text and the setup link for a sandbox project", () => {
    const { container } = render(<SandboxBanner />)
    expect(useProject).toHaveBeenCalledWith(sandbox.id)
    expect(container).toHaveTextContent(
      "You are exploring a sandbox project. Data here is for demo purposes only."
    )
    const link = screen.getByRole("link", { name: "Set up your project" })
    expect(link).toHaveAttribute("href", "/onboarding?new=1&role=admin")
    expect(link.lastElementChild).toHaveClass("fi-rr-arrow-right")
  })

  it("keeps the setup link but hides Exit sandbox when there are other active projects", () => {
    useUserProjects.mockReturnValue({ data: [sandbox, active] })
    render(<SandboxBanner />)
    expect(screen.getByRole("link", { name: "Set up your project" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Exit sandbox" })).not.toBeInTheDocument()
  })

  it("shows Exit sandbox when the sandbox is the only active project", () => {
    useUserProjects.mockReturnValue({ data: [sandbox, deleted] })
    render(<SandboxBanner />)
    fireEvent.click(screen.getByRole("button", { name: "Exit sandbox" }))
    expect(push).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith("/onboarding?new=1")
  })
})
