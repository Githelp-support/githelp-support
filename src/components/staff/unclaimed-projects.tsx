"use client"

import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { ListHeader, ListRow } from "@/components/ui/list"
import { ListSkeleton } from "@/components/ui/skeleton"
import { formatDate } from "@/lib/format"
import { useUnclaimedProjects } from "@/hooks/useStaff"
import { demandPagePath } from "@/components/unlisted/repo"

const COLUMNS = "grid grid-cols-[minmax(0,3fr)_6rem_5rem_5rem_6rem] items-center gap-6"

/** Projects GitHelp runs until their maintainers claim them. */
export function UnclaimedProjects() {
  const { data: items = [], isLoading, error, refetch } = useUnclaimedProjects()
  return (
    <Card className="gap-0 overflow-x-auto py-0">
      {isLoading ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : "Could not load projects"} onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No unclaimed projects" />
      ) : (
        <>
          <ListHeader>
            <div className={COLUMNS}>
              <span>Repository</span>
              <span className="text-right">Open tickets</span>
              <span className="text-right">Requests</span>
              <span className="text-right">Helpers</span>
              <span>Since</span>
            </div>
          </ListHeader>
          <div className="divide-y divide-border-subtle">
            {items.map((p) => (
              <ListRow key={p.project_id} className={COLUMNS}>
                {p.repo ? (
                  <a href={demandPagePath(p.repo)} target="_blank" rel="noreferrer" className="truncate font-mono hover:underline">
                    {p.repo}
                  </a>
                ) : (
                  <span className="truncate text-muted-foreground">{p.slug} (no repository)</span>
                )}
                <span className="text-right tabular-nums">{p.open_tickets}</span>
                <span className="text-right tabular-nums">{p.requests}</span>
                <span className="text-right tabular-nums">{p.helpers}</span>
                <span className="tabular-nums">{formatDate(p.created_at)}</span>
              </ListRow>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}
