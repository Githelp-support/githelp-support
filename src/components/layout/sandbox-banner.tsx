"use client"

import { Icon } from "@/components/ui/icon"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useProjectSelection } from "@/contexts/project-context"
import { useProject, useUserProjects } from "@/hooks/useProject"

export function SandboxBanner() {
  const router = useRouter()
  const { selectedProjectId } = useProjectSelection()
  const { data: project } = useProject(selectedProjectId ?? "")
  const { data: userProjects } = useUserProjects()

  if (!project?.sandbox) return null

  const activeProjects = (userProjects ?? []).filter((p) => !p.deleted_at)
  const hasOnlySandbox = activeProjects.length <= 1

  return (
    <div className="shrink-0 w-full bg-sandbox-banner dark:bg-none dark:bg-amber-950/40 border-b border-white/12 dark:border-amber-800 px-6 py-2 flex items-center justify-between gap-4 text-sm text-white dark:text-amber-100">
      <div className="flex items-center gap-2 min-w-0">
        <Icon name="fi-rr-info" className="shrink-0" />
        <span className="truncate">
          You are exploring a sandbox project.{" "}
          <span className="text-white/70 dark:text-inherit">
            Data here is for demo purposes only.
          </span>
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <Link
          href="/onboarding?new=1&role=admin"
          className="shrink-0 whitespace-nowrap rounded-sm font-medium text-white underline underline-offset-4 outline-none transition-colors duration-fast ease-out hover:text-white/80 focus-visible:ring-2 focus-visible:ring-white/40 dark:text-inherit dark:hover:text-amber-50"
        >
          Set up your project
        </Link>
        {hasOnlySandbox && (
          <Button
            variant="default"
            size="sm"
            className="bg-white/10 hover:bg-white/15 text-white dark:bg-amber-900 dark:hover:bg-amber-800 dark:text-amber-50"
            onClick={() => router.push("/onboarding?new=1")}
          >
            Exit sandbox
          </Button>
        )}
      </div>
    </div>
  )
}
