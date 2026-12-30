"use client"

import { Icon } from "@/components/ui/icon"
import { useProjectUnclaimed } from "@/hooks/useUnlisted"

/**
 * Ticket chat notice for projects GitHelp runs until their maintainers claim
 * them: answers come from independent helpers, not the maintainers.
 */
export function UnclaimedProjectNotice({ projectId }: { projectId: string | null | undefined }) {
  const { data: unclaimed } = useProjectUnclaimed(projectId)
  if (!unclaimed) return null
  return (
    <div
      className="mx-4 mb-3 flex items-start gap-3 rounded-lg animate-enter border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
      data-testid="unclaimed-project-notice"
    >
      <Icon name="fi-rr-info" className="mt-0.5 shrink-0" />
      <p>
        This project isn&apos;t run by its maintainers on GitHelp yet. Independent helpers vetted by GitHelp can
        answer; the maintainers have been invited.
      </p>
    </div>
  )
}
