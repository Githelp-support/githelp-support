"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { Input } from "@/components/ui/input"
import { ListHeader, ListRow } from "@/components/ui/list"
import { ListSkeleton } from "@/components/ui/skeleton"
import { formatDate } from "@/lib/format"
import {
  type StaffApplication,
  useApproveApplication,
  useHelperApplications,
  useRejectApplication,
} from "@/hooks/useStaff"
import { StatusFilter } from "@/components/staff/status-filter"
import { demandPagePath } from "@/components/unlisted/repo"

const STATUSES = { pending: "Pending", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" }
const COLUMNS = "grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_6rem_6rem] items-center gap-6"

/** Independent-helper applications: check the GitHub evidence, then approve or reject. */
export function HelperApplications() {
  const [status, setStatus] = useState<string>("pending")
  const { data: items = [], isLoading, error, refetch } = useHelperApplications(status)
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <StatusFilter value={status} onChange={setStatus} options={STATUSES} />
      <Card className="gap-0 overflow-x-auto py-0">
        {isLoading ? (
          <ListSkeleton />
        ) : error ? (
          <ErrorState description={error instanceof Error ? error.message : "Could not load applications"} onRetry={() => void refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon="fi-rr-user" title="No applications" description="There are none with this status." />
        ) : (
          <>
            <ListHeader>
              <div className={COLUMNS}>
                <span>Applicant</span>
                <span>Project</span>
                <span className="text-right">Merged PRs</span>
                <span>Applied</span>
                <span />
              </div>
            </ListHeader>
            <div className="divide-y divide-border-subtle">
              {items.map((item) => (
                <ApplicationRow
                  key={item.id}
                  item={item}
                  open={openId === item.id}
                  onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                />
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}

function ApplicationRow({ item, open, onToggle }: { item: StaffApplication; open: boolean; onToggle: () => void }) {
  const approve = useApproveApplication()
  const reject = useRejectApplication()
  const [reason, setReason] = useState("")
  const evidence = item.evidence
  const applicant = item.user.name ?? item.user.email ?? "Unknown user"

  const doApprove = async () => {
    try {
      await approve.mutateAsync({ id: item.id })
      toast.success(`${item.user.name ?? "Helper"} approved for ${item.repo}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not approve")
    }
  }

  const doReject = async () => {
    if (!reason.trim()) {
      toast.error("Add a short reason; the applicant sees it.")
      return
    }
    try {
      await reject.mutateAsync({ id: item.id, reason: reason.trim() })
      toast.success("Rejected")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reject")
    }
  }

  return (
    <div>
      <ListRow className={COLUMNS}>
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{applicant}</p>
          {item.user.github_login ? (
            <a
              href={`https://github.com/${item.user.github_login}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-muted-foreground hover:underline"
            >
              @{item.user.github_login}
            </a>
          ) : (
            <p className="text-xs text-status-warning-text">No GitHub account linked</p>
          )}
        </div>
        <a href={demandPagePath(item.repo)} target="_blank" rel="noreferrer" className="truncate font-mono hover:underline">
          {item.repo}
        </a>
        <span className="text-right tabular-nums">{evidence.merged_prs ?? "?"}</span>
        <span className="tabular-nums">{formatDate(item.created_at)}</span>
        <Button size="sm" variant="outline" className="justify-self-end" aria-expanded={open} aria-label={`${open ? "Close" : "Review"} ${applicant}`} onClick={onToggle}>
          {open ? "Close" : item.status === "pending" ? "Review" : "View"}
        </Button>
      </ListRow>
      {open && (
        <div className="space-y-4 border-t border-border-subtle px-6 py-5">
          <p className="text-sm whitespace-pre-wrap text-foreground">{item.motivation}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
            <Badge variant={evidence.github_login_verified ? "success" : "neutral"}>
              {evidence.github_login_verified ? "GitHub account verified" : "GitHub login self-reported"}
            </Badge>
            <span>{evidence.merged_prs ?? "?"} merged PRs</span>
            <span>{evidence.commits ?? "?"} commits</span>
            {evidence.profile_url && (
              <a href={evidence.profile_url} target="_blank" rel="noreferrer" className="underline">
                See contributions
              </a>
            )}
          </div>
          {item.status === "pending" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="lavender" loading={approve.isPending} disabled={reject.isPending} onClick={() => void doApprove()}>
                Approve
              </Button>
              <Input
                placeholder="Reason for rejecting"
                aria-label="Reason for rejecting"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-56"
              />
              <Button variant="outline" loading={reject.isPending} disabled={approve.isPending} onClick={() => void doReject()}>
                Reject
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
