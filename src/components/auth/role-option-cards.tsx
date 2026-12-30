"use client"

import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { RoleIcon } from "@/components/layout/workspace-switchers"
import { cn } from "@/lib/utils"
import type { UserRole } from "@/contexts/user-context"

/**
 * The three ways to use Githelp, with the explanation shown wherever the
 * user is asked to pick one: first-time onboarding, "Add a new role" and the
 * per-login "I am acting as" chooser.
 */
export const ROLE_OPTIONS: {
    role: UserRole
    title: string
    description: string
}[] = [
    {
        role: "admin",
        title: "Admin",
        description:
            "I own or maintain a project and want to offer support for it on Githelp. Admins create the project, invite helpers, set prices and manage tickets.",
    },
    {
        role: "helper",
        title: "Helper",
        description:
            "I know a project well and want to help its users and get paid for it. Helpers join an existing project and pick up support tickets.",
    },
    {
        role: "user",
        title: "User",
        description:
            "I need help with a project. Users browse projects on Githelp and open support tickets that the project's helpers answer.",
    },
]

export function RoleOptionCards({
    roles,
    onSelect,
    disabled = false,
    busyRole = null,
    showIcons = false,
    hint,
    className,
}: {
    /** Which roles to offer, in display order. */
    roles: UserRole[]
    onSelect: (role: UserRole) => void
    disabled?: boolean
    /** Role whose card shows a spinner (an async selection in progress). */
    busyRole?: UserRole | null
    showIcons?: boolean
    /** Optional extra line under a card's description. */
    hint?: (role: UserRole) => ReactNode
    /** Extra classes applied to each role card. */
    className?: string
}) {
    return (
        <>
            {ROLE_OPTIONS.filter((option) => roles.includes(option.role)).map((option) => {
                const extra = hint?.(option.role)
                return (
                    <Button
                        key={option.role}
                        onClick={() => onSelect(option.role)}
                        disabled={disabled}
                        className={cn(
                            "w-full h-auto py-6 flex flex-col items-start gap-2 bg-background hover:bg-surface-hover text-left border-2 border-border hover:border-brand-primary whitespace-normal disabled:opacity-50",
                            className
                        )}
                        variant="outline"
                    >
                        <div className="flex items-start gap-3 w-full">
                            {showIcons && <RoleIcon role={option.role} size="w-8 h-8" />}
                            <div className="flex-1">
                                <div className="font-subtitle text-lg text-foreground">{option.title}</div>
                                <div className="text-sm font-normal text-muted-foreground mt-1">{option.description}</div>
                                {extra ? <div className="text-xs font-normal text-muted-foreground mt-2">{extra}</div> : null}
                            </div>
                            {busyRole === option.role && (
                                <Loader2 className="w-5 h-5 mt-1 animate-spin text-muted-foreground shrink-0" />
                            )}
                        </div>
                    </Button>
                )
            })}
        </>
    )
}
