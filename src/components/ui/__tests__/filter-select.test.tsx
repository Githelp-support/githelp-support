import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FilterSelect } from "../filter-select"
import { SelectItem } from "../select"

// Radix Select relies on DOM APIs jsdom does not implement.
Element.prototype.scrollIntoView = vi.fn()
Element.prototype.hasPointerCapture = vi.fn(() => false)
Element.prototype.releasePointerCapture = vi.fn()

const renderFilter = (value: string, onValueChange = vi.fn()) => {
  render(
    <FilterSelect value={value} onValueChange={onValueChange} clearLabel="Clear status filter" className="w-36">
      <SelectItem value="all">All Statuses</SelectItem>
      <SelectItem value="unclaimed">Unclaimed</SelectItem>
      <SelectItem value="completed">Completed</SelectItem>
    </FilterSelect>,
  )
  return onValueChange
}

const trigger = () => screen.getByRole("combobox")
const chevron = () => trigger().querySelector(".fi-rr-angle-small-down")
const clearButton = () => screen.queryByRole("button", { name: "Clear status filter" })

describe("FilterSelect", () => {
  it("at rest shows the chevron, no clear button and data-active=false", () => {
    renderFilter("all")

    expect(trigger()).toHaveTextContent("All Statuses")
    expect(trigger()).toHaveAttribute("data-active", "false")
    expect(trigger()).toHaveAttribute("data-clearable", "false")
    expect(chevron()).toBeInTheDocument()
    expect(chevron()!.className).toMatch(/\btext-text-chat-meta\b/)
    expect(chevron()!.className).not.toMatch(/opacity-50/)
    expect(clearButton()).not.toBeInTheDocument()
  })

  it("uses the filter trigger variant and carries the width on the wrapper", () => {
    renderFilter("all")

    const cls = trigger().className
    for (const t of ["border-border", "bg-card", "h-8", "rounded-md", "px-3", "w-full"]) {
      expect(cls.split(/\s+/)).toContain(t)
    }
    expect(cls).toMatch(/data-\[state=open\]:border-text-chat-meta/)
    expect(cls).not.toMatch(/data-\[state=open\]:border-brand-primary/)
    expect(cls).toMatch(/focus-visible:ring/)
    expect(trigger().parentElement!.className).toMatch(/\bw-36\b/)
  })

  it("when a filter is set shows only the option's name and a labelled clear button", () => {
    renderFilter("unclaimed")

    expect(trigger()).toHaveTextContent(/^Unclaimed$/)
    expect(trigger()).toHaveAttribute("data-active", "true")
    // The chevron's slot is handed to the ×.
    expect(trigger()).toHaveAttribute("data-clearable", "true")
    expect(clearButton()).toBeInTheDocument()
    expect(clearButton()!.querySelector(".fi-rr-cross-small")).toBeInTheDocument()
  })

  it("clears to the 'all' value without opening the menu and returns focus to the trigger", () => {
    const onValueChange = renderFilter("unclaimed")

    fireEvent.pointerDown(clearButton()!, { button: 0, pointerType: "mouse" })
    fireEvent.click(clearButton()!)

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith("all")
    expect(trigger()).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
    expect(trigger()).toHaveFocus()
  })

  it("renders the clear button as a separate focusable element, not inside the combobox", () => {
    renderFilter("unclaimed")

    const button = clearButton()!
    expect(button.tagName).toBe("BUTTON")
    expect(button).toHaveAttribute("type", "button")
    expect(button).not.toBe(trigger())
    expect(trigger().contains(button)).toBe(false)
    expect(button.parentElement).toBe(trigger().parentElement)
    expect(button).not.toHaveAttribute("tabindex", "-1")
    expect(button.className).toMatch(/focus-visible:ring-brand-primary\/40/)

    button.focus()
    expect(button).toHaveFocus()
    expect(trigger()).not.toHaveFocus()
  })

  it("shows the chevron instead of the clear button while the menu is open", () => {
    renderFilter("unclaimed")

    fireEvent.keyDown(trigger(), { key: "ArrowDown" })

    expect(screen.getByRole("listbox")).toBeInTheDocument()
    expect(clearButton()).not.toBeInTheDocument()
    const openTrigger = document.querySelector('[data-slot="select-trigger"]')!
    expect(openTrigger).toHaveAttribute("data-clearable", "false")
    expect(openTrigger).toHaveAttribute("data-active", "true")
  })

  it("honours a custom allValue", () => {
    const onValueChange = vi.fn()
    render(
      <FilterSelect value="bug" onValueChange={onValueChange} allValue="any" clearLabel="Clear type filter">
        <SelectItem value="any">All Types</SelectItem>
        <SelectItem value="bug">Bug</SelectItem>
      </FilterSelect>,
    )

    fireEvent.click(screen.getByRole("button", { name: "Clear type filter" }))
    expect(onValueChange).toHaveBeenCalledWith("any")
  })
})
