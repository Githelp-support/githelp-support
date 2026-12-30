"use client"

import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { cn } from "@/lib/utils"

/**
 * "Try a sandbox" option card, styled like `RoleOptionCards`. Kept separate
 * because the sandbox is a demo project, not a role.
 */
export function SandboxOptionCard({
    onSelect,
    disabled = false,
    busy = false,
    showIcon = true,
    className,
}: {
    onSelect: () => void
    disabled?: boolean
    /** Shows a spinner while the sandbox is being created. */
    busy?: boolean
    showIcon?: boolean
    className?: string
}) {
    return (
        <Button
            onClick={() => onSelect()}
            disabled={disabled}
            className={cn(
                "group w-full h-auto py-6 flex flex-col items-start gap-2 bg-background hover:bg-surface-hover text-left border-2 border-border hover:border-brand-primary whitespace-normal disabled:opacity-50",
                className
            )}
            variant="outline"
        >
            <div className="flex items-start gap-3 w-full">
                {showIcon && (
                    <span className="flex h-7 shrink-0 items-center">
                        <Icon name="fi-rr-flask" className="[--icon-size:1.2rem] text-foreground transition-colors duration-fast ease-out group-hover:text-brand-primary group-active:text-brand-primary" />
                    </span>
                )}
                <div className="flex-1">
                    <div className="font-subtitle text-lg text-foreground">Try a sandbox</div>
                    <div className="text-sm font-normal text-muted-foreground mt-1">
                        Explore a demo project pre-filled with helpers, tickets, and reports
                    </div>
                </div>
                {busy && <Loader2 className="w-5 h-5 mt-1 animate-spin text-muted-foreground shrink-0" />}
            </div>
        </Button>
    )
}
