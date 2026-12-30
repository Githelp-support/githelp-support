"use client"

import Link from "next/link"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { ListHeader, ListRow } from "@/components/ui/list"
import { ListSkeleton } from "@/components/ui/skeleton"
import { formatDate } from "@/lib/format"
import { useMySupportRequests, useWithdrawRequest } from "@/hooks/useUnlisted"
import { demandPagePath, formatUsd } from "@/components/unlisted/repo"

const STATUS: Record<string, { label: string; variant: "info" | "success" | "subdued" }> = {
  waiting: { label: "Waiting for the maintainers", variant: "info" },
  maintainers_joined: { label: "The maintainers joined", variant: "success" },
  withdrawn: { label: "Withdrawn", variant: "subdued" },
}
const COLUMNS = "grid grid-cols-[minmax(0,3fr)_minmax(12rem,2fr)_6rem_6rem_12rem] items-center gap-6"
const ROW = `${COLUMNS} max-md:min-w-[54rem]`

/** Support the signed-in customer asked for from projects that aren't on GitHelp yet. */
export function MyRequests() {
  const { data: requests = [], isLoading, error, refetch } = useMySupportRequests()
  const withdraw = useWithdrawRequest()

  const doWithdraw = async (repo: string) => {
    try {
      const result = await withdraw.mutateAsync(repo)
      if (result.withdrawn) toast.success("Request withdrawn")
      else toast.info("This request was already closed.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not withdraw")
    }
  }

  return (
    <Card className="gap-0 overflow-x-auto py-0">
      {isLoading ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : "Could not load your requests"} onRetry={() => void refetch()} />
      ) : requests.length === 0 ? (
        <EmptyState
          title="No requests yet"
          description="If a project isn't on GitHelp, ask for support on its page or through your AI assistant. We'll tell you when the maintainers join."
        />
      ) : (
        <>
          <ListHeader className="max-md:min-w-[54rem]">
            <div className={COLUMNS}>
              <span>Project</span>
              <span>Status</span>
              <span className="text-right">Max budget</span>
              <span>Asked</span>
              <span />
            </div>
          </ListHeader>
          <div className="divide-y divide-border-subtle">
            {requests.map((r) => (
              <ListRow key={r.repo} className={ROW}>
                <Link href={demandPagePath(r.repo)} className="truncate font-mono hover:underline">{r.repo}</Link>
                <Badge variant={STATUS[r.status]?.variant ?? "neutral"}>
                  {STATUS[r.status]?.label ?? r.status.replace(/_/g, " ")}
                </Badge>
                <span className="text-right tabular-nums">{r.pledge_smallest_unit ? formatUsd(r.pledge_smallest_unit) : "–"}</span>
                <span className="tabular-nums">{formatDate(r.created_at)}</span>
                <div className="flex items-center justify-end gap-2">
                  {r.ticket_id && (
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/support/chat?ticket=${encodeURIComponent(r.ticket_id)}`}>Open ticket</Link>
                    </Button>
                  )}
                  {r.status === "waiting" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={withdraw.isPending && withdraw.variables === r.repo}
                      disabled={withdraw.isPending}
                      onClick={() => void doWithdraw(r.repo)}
                    >
                      Withdraw
                    </Button>
                  )}
                </div>
              </ListRow>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}
