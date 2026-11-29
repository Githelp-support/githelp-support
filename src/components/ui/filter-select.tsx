"use client"

import * as React from "react"

import { Icon } from "@/components/ui/icon"
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export interface FilterSelectProps {
  value: string
  onValueChange: (value: string) => void
  /** The value that means "no filter". Any other value puts the trigger in its active state. */
  allValue?: string
  /** Accessible name of the × button, e.g. "Clear status filter". */
  clearLabel: string
  /** Sizes the control, e.g. `w-36`. */
  className?: string
  placeholder?: string
  /** The `SelectItem`s. */
  children: React.ReactNode
}

/**
 * A list filter dropdown. At rest it is a white select; once a filter is set the
 * trigger is filled and the chevron gives way to a × that clears back to
 * `allValue`. While the menu is open the chevron is always shown.
 */
function FilterSelect({
  value,
  onValueChange,
  allValue = "all",
  clearLabel,
  className,
  placeholder,
  children,
}: FilterSelectProps) {
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  const isActive = value !== allValue
  const showClear = isActive && !open

  const handleClear = () => {
    onValueChange(allValue)
    triggerRef.current?.focus()
  }

  return (
    <div data-slot="filter-select" className={cn("relative inline-flex", className)}>
      <Select value={value} onValueChange={onValueChange} open={open} onOpenChange={setOpen}>
        <SelectTrigger
          ref={triggerRef}
          variant="filter"
          data-active={isActive}
          data-clearable={showClear}
          className="w-full"
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
      {showClear && (
        // A sibling of the trigger (never a button inside a button), laid over the
        // hidden chevron's slot: the trigger's px-3 plus its 1px border from the right.
        <button
          type="button"
          aria-label={clearLabel}
          data-slot="filter-select-clear"
          onClick={handleClear}
          className="absolute top-1/2 right-3 mr-px flex size-4 -translate-y-1/2 items-center justify-center rounded-sm text-foreground outline-none transition-colors duration-fast ease-out hover:bg-surface-active focus-visible:ring-2 focus-visible:ring-brand-primary/40"
        >
          <Icon name="fi-rr-cross-small" />
        </button>
      )}
    </div>
  )
}

export { FilterSelect }
