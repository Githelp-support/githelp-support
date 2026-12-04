"use client"

import { Icon } from "@/components/ui/icon"
import { useEffect, useRef, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { useUser } from "@/contexts/user-context"
import { useRouter } from "next/navigation"
import { useProjectSelection } from "@/contexts/project-context"
import { useProjectRole } from "@/hooks/useProjectRole"
import { useUnsavedChanges } from "@/contexts/unsaved-changes-context"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface HeaderProps {
  title: string
  subtitle?: string
  showBackButton?: boolean
  backButtonText?: string
  backButtonHref?: string
  info?: string
  inlineRightContent?: ReactNode
  leadingIcon?: ReactNode
  className?: string
  /** Optional CSS background color to apply to the header container. Overrides the default `bg-background`. */
  backgroundColor?: string
  /** Optional classes merged onto the title <h1>. */
  titleClassName?: string
  /** Rendered above the title, e.g. a back link to the list the page was opened from. */
  aboveTitle?: ReactNode
  /** Page-level actions (e.g. the primary button), rendered right-aligned. */
  actions?: ReactNode
  /**
   * `chat` is the compact ticket-chat header: a 60px row with 20px gutters,
   * everything centred on one line, a 16px semibold title and a hairline
   * below (the default header has none). Opt-in; every other page keeps
   * `default`.
   */
  variant?: "default" | "chat"
}

/**
 * The standard page header: title, optional subtitle and right-aligned actions,
 * sticky under the TopBar, with no divider and a 56px inset (24px below md). Pages render it
 * themselves because it carries page-specific props; the Sidebar comes from
 * AppShell.
 */
export function Header({ title, subtitle, showBackButton = false, backButtonText, backButtonHref, info, inlineRightContent, leadingIcon, className, backgroundColor, titleClassName, aboveTitle, actions, variant = "default" }: HeaderProps) {
  const isChat = variant === "chat"
  const headerRef = useRef<HTMLElement>(null)
  const titleRowRef = useRef<HTMLDivElement>(null)
  const inlineRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const { selectedProjectId } = useProjectSelection()
  const { data: projectRoleFromProject } = useProjectRole(selectedProjectId ?? undefined)
  const { setProjectRole } = useUser()
  const router = useRouter()
  const { confirmNavigation } = useUnsavedChanges()

  // Sync project role from selected project when on project-scoped pages (not support).
  // Support pages set their own projectRole from the support project.
  useEffect(() => {
    if (pathname?.startsWith("/support")) return
    if (selectedProjectId && projectRoleFromProject) {
      setProjectRole(projectRoleFromProject)
    } else if (!selectedProjectId) {
      setProjectRole(null)
    }
  }, [pathname, selectedProjectId, projectRoleFromProject, setProjectRole])

  // Routed through the unsaved-changes guard so the back button is intercepted
  // like link clicks are.
  const handleBackClick = () => {
    confirmNavigation(() => {
      if (backButtonHref) {
        router.push(backButtonHref)
      } else {
        router.back()
      }
    })
  }

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-30 shrink-0",
        isChat ? "flex h-15 items-center border-b border-border-subtle px-5" : "px-14 pt-7.5 pb-5 max-md:px-6 max-md:pt-5 max-md:pb-4",
        !backgroundColor && "bg-background",
        className,
      )}
      style={backgroundColor ? { backgroundColor } : undefined}
    >
      <div className={cn("flex items-center justify-between gap-8", isChat ? "w-full min-w-0" : "max-md:flex-wrap max-md:gap-3")}>
        <div className={cn("flex min-w-0 gap-4", isChat ? "items-center" : "items-start")}>
          {showBackButton && (
            <button
              onClick={handleBackClick}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md p-1 transition-colors duration-fast ease-out hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40",
                !isChat && "mt-1",
              )}
            >
              <Icon name="fi-rr-arrow-left" className="text-muted-foreground" />
              {backButtonText && (
                <span className="text-sm font-medium text-muted-foreground hover:text-foreground">{backButtonText}</span>
              )}
            </button>
          )}
          {leadingIcon && <div className="shrink-0 self-center">{leadingIcon}</div>}
          <div className="min-w-0">
            {aboveTitle && <div className="mb-2">{aboveTitle}</div>}
            <div ref={titleRowRef} className="flex items-center gap-3">
              <h1
                className={cn(
                  "truncate text-foreground",
                  isChat ? "text-base font-semibold" : "text-title font-medium",
                  titleClassName,
                )}
              >{title}</h1>
              {info && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="More information"
                      className="inline-flex cursor-help items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
                    >
                      <Icon name="fi-rr-info" size={5} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" align="start" className="max-w-64">
                    {info}
                  </TooltipContent>
                </Tooltip>
              )}
              {inlineRightContent && (
                <div ref={inlineRef} className="flex items-center">
                  {inlineRightContent}
                </div>
              )}
            </div>
            {subtitle && (
              <div className="mt-0.5 flex items-center gap-2">
                <p className="text-ui font-normal text-muted-foreground">{subtitle}</p>
              </div>
            )}
          </div>
        </div>
        {actions && <div className={cn("flex shrink-0 items-center gap-2", !isChat && "max-md:shrink max-md:flex-wrap")}>{actions}</div>}
      </div>
    </header>
  )
}
