import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/navigation", () => ({
  usePathname: () => "/helpers",
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock("@/contexts/user-context", () => ({ useUser: () => ({ setProjectRole: vi.fn() }) }))
vi.mock("@/contexts/project-context", () => ({ useProjectSelection: () => ({ selectedProjectId: null }) }))
vi.mock("@/hooks/useProjectRole", () => ({ useProjectRole: () => ({ data: undefined }) }))
vi.mock("@/contexts/unsaved-changes-context", () => ({
  useUnsavedChanges: () => ({ confirmNavigation: (fn: () => void) => fn() }),
}))

import { Header } from "../header"

describe("Header", () => {
  it("renders the title and subtitle with the page-title type", () => {
    render(<Header title="Helpers" subtitle="Manage your support team" />)
    const title = screen.getByRole("heading", { level: 1, name: "Helpers" })
    expect(title.className).toMatch(/text-title/)
    expect(screen.getByText("Manage your support team").className).toMatch(/text-ui/)
  })

  it("renders page actions right-aligned in the header", () => {
    render(<Header title="Helpers" actions={<button type="button">Add helper</button>} />)
    const action = screen.getByRole("button", { name: "Add helper" })
    expect(screen.getByRole("banner")).toContainElement(action)
  })

  it("has no hairline below and uses the 56px inset", () => {
    render(<Header title="Helpers" />)
    const banner = screen.getByRole("banner")
    expect(banner.className).not.toMatch(/border-b/)
    expect(banner.className).toContain("px-14")
    expect(banner.className).toContain("pt-7.5")
  })

  it("steps the gutter down to 24px below md", () => {
    render(<Header title="Helpers" />)
    expect(screen.getByRole("banner").className).toContain("max-md:px-6")
  })
})
