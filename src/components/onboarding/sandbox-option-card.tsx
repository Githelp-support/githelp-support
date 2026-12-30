"use client"

import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { SQUIRCLE_RADIUS } from "@/lib/constants"
import { cn } from "@/lib/utils"

/**
 * "Try a sandbox" option card, styled like `RoleOptionCards`. Kept separate
 * because the sandbox is a demo project, not a role; its flask sits in the same
 * tile as `RoleIcon`.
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
                "w-full h-auto py-6 flex flex-col items-start gap-2 bg-background hover:bg-surface-hover text-left border-2 border-border hover:border-brand-primary whitespace-normal disabled:opacity-50",
                className
            )}
            variant="outline"
        >
            <div className="flex items-start gap-3 w-full">
                {showIcon && (
                    <span
                        className={cn(
                            "flex w-8 h-8 shrink-0 items-center justify-center border border-border-avatar bg-card text-foreground",
                            SQUIRCLE_RADIUS[32]
                        )}
                    >
                        <Icon name="fi-rr-flask" size={5} />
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
