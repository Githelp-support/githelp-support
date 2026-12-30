"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { ListHeader, ListRow } from "@/components/ui/list"
import { ListSkeleton } from "@/components/ui/skeleton"
import { useEnterProject } from "@/hooks/useEnterProject"
import { refreshMembership, useMyHelperApplications } from "@/hooks/useUnlisted"
import { formatDate } from "@/lib/format"
import { demandPagePath } from "@/components/unlisted/repo"

const STATUS: Record<string, { label: string; variant: "info" | "success" | "subdued"; note?: string }> = {
  pending: { label: "Waiting for review", variant: "info" },
  approved: { label: "Approved", variant: "success", note: "You can answer this project's tickets." },
  rejected: { label: "Not approved", variant: "subdued" },
  withdrawn: {
    label: "Closed",
    variant: "subdued",
    note: "The maintainers joined GitHelp and now manage their own helpers.",
  },
}
const COLUMNS = "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_6rem_7rem] items-center gap-6"

/** The signed-in user's applications to help on projects not yet run by their maintainers. */
export function MyApplications() {
  const { data: applications = [], isLoading, error, refetch } = useMyHelperApplications()
  const router = useRouter()
  const queryClient = useQueryClient()
  const enterProject = useEnterProject()
  // Newly approved helpers are project members now: refresh the cached
  // "not a member" state first (or the tickets page sends them to onboarding),
  // then open the project as its helper.
  const openTickets = async (projectId: string) => {
    await refreshMembership(queryClient)
    await enterProject(projectId, "helper")
    router.push("/tickets")
  }

  return (
    <Card className="gap-0 overflow-x-auto py-0">
      {isLoading ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : "Could not load your applications"} onRetry={() => void refetch()} />
      ) : applications.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description={
            <>
              Open a repository&apos;s page at <code className="font-mono">/r/owner/repo</code> and choose &quot;Become a
              helper&quot;.
            </>
          }
        />
      ) : (
        <>
          <ListHeader>
            <div className={COLUMNS}>
              <span>Project</span>
              <span>Status</span>
              <span>Applied</span>
              <span />
            </div>
          </ListHeader>
          <div className="divide-y divide-border-subtle">
            {applications.map((a) => {
              const status = STATUS[a.status]
              const note = a.status === "rejected" && a.reason ? `Reason: ${a.reason}` : status?.note
              return (
                <ListRow key={a.id} className={COLUMNS}>
                  <Link href={demandPagePath(a.repo)} className="truncate font-mono hover:underline">{a.repo}</Link>
                  <div className="space-y-1">
                    <Badge variant={status?.variant ?? "neutral"}>{status?.label ?? a.status}</Badge>
                    {note && <p className="text-xs text-muted-foreground">{note}</p>}
                  </div>
                  <span className="tabular-nums">{formatDate(a.created_at)}</span>
                  {a.status === "approved" ? (
                    <Button size="sm" variant="outline" className="justify-self-end" onClick={() => void openTickets(a.project_id)}>Open tickets</Button>
                  ) : (
                    <span />
                  )}
                </ListRow>
              )
            })}
          </div>
        </>
      )}
    </Card>
  )
}
