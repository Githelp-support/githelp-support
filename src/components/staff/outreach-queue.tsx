"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { FormField } from "@/components/ui/form-field"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ListHeader, ListRow } from "@/components/ui/list"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ListSkeleton, Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { formatDate } from "@/lib/format"
import { GithelpFunctionError } from "@/hooks/useUnlisted"
import {
  type OutreachItem,
  type OutreachPreview,
  useApproveOutreach,
  useOutreachPreview,
  useOutreachQueue,
  useRejectOutreach,
} from "@/hooks/useStaff"
import { StatusFilter } from "@/components/staff/status-filter"
import { demandPagePath, formatUsd } from "@/components/unlisted/repo"

const STATUSES = {
  pending_review: "Pending review",
  posted: "Posted",
  opted_out: "Opted out",
  failed: "Failed",
  rejected: "Rejected",
}
const COLUMNS = "grid grid-cols-[minmax(0,3fr)_5rem_6rem_6rem_6rem_6rem] items-center gap-6"
const ROW = `${COLUMNS} max-md:min-w-[48rem]`

/** Repositories whose demand passed the threshold: review the invitation, then post it (or not). */
export function OutreachQueue() {
  const [status, setStatus] = useState<string>("pending_review")
  const { data: items = [], isLoading, error, refetch } = useOutreachQueue(status)
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <StatusFilter value={status} onChange={setStatus} options={STATUSES} />
      <Card className="gap-0 overflow-x-auto py-0">
        {isLoading ? (
          <ListSkeleton />
        ) : error ? (
          <ErrorState description={error instanceof Error ? error.message : "Could not load the queue"} onRetry={() => void refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title="No invitations" description="There are none with this status." />
        ) : (
          <>
            <ListHeader className="max-md:min-w-[48rem]">
              <div className={COLUMNS}>
                <span>Repository</span>
                <span className="text-right">Requests</span>
                <span className="text-right">Pledged</span>
                <span>Queued</span>
                <span>Last posted</span>
                <span />
              </div>
            </ListHeader>
            <div className="divide-y divide-border-subtle">
              {items.map((item) => (
                <OutreachRow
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

function OutreachRow({ item, open, onToggle }: { item: OutreachItem; open: boolean; onToggle: () => void }) {
  return (
    <div>
      <ListRow className={ROW}>
        <div className="min-w-0">
          <a
            href={demandPagePath(item.repo)}
            target="_blank"
            rel="noreferrer"
            className="block truncate font-mono text-foreground hover:underline"
          >
            {item.repo}
          </a>
          {item.error && <p className="text-xs text-destructive">{item.error}</p>}
        </div>
        <span className="text-right tabular-nums">{item.request_count}</span>
        <span className="text-right tabular-nums">
          {item.pledged_smallest_unit > 0 ? formatUsd(item.pledged_smallest_unit) : "–"}
        </span>
        <span className="tabular-nums">{formatDate(item.created_at)}</span>
        <span className="tabular-nums">{item.last_posted_at ? formatDate(item.last_posted_at) : "–"}</span>
        {item.status === "pending_review" ? (
          <Button size="sm" variant="outline" className="justify-self-end" aria-expanded={open} aria-label={`${open ? "Close" : "Review"} ${item.repo}`} onClick={onToggle}>
            {open ? "Close" : "Review"}
          </Button>
        ) : item.posted_url ? (
          <a href={item.posted_url} target="_blank" rel="noreferrer" className="justify-self-end underline">View post</a>
        ) : (
          <span />
        )}
      </ListRow>
      {open && item.status === "pending_review" && (
        <div className="border-t border-border-subtle px-6 py-5">
          <OutreachReview id={item.id} onDone={onToggle} />
        </div>
      )}
    </div>
  )
}

function OutreachReview({ id, onDone }: { id: string; onDone: () => void }) {
  const { data: preview, isLoading, error } = useOutreachPreview(id)
  if (isLoading) return <Skeleton className="h-40 w-full" />
  if (error || !preview) {
    // e.g. the repository was deleted or renamed: it can still be rejected.
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">
          Could not load the preview{error instanceof Error ? `: ${error.message}` : "."}
        </p>
        <RejectControl id={id} onDone={onDone} />
      </div>
    )
  }
  return <OutreachEditor id={id} preview={preview} onDone={onDone} />
}

function RejectControl({ id, onDone }: { id: string; onDone: () => void }) {
  const reject = useRejectOutreach()
  const [reason, setReason] = useState("")
  const doReject = async () => {
    if (!reason.trim()) {
      toast.error("Add a short reason.")
      return
    }
    try {
      await reject.mutateAsync({ id, reason: reason.trim() })
      toast.success("Rejected")
      onDone()
    } catch (e) {
      if (e instanceof GithelpFunctionError && e.code === "not_pending") {
        toast.info("Someone else already handled this item.")
        onDone()
        return
      }
      toast.error(e instanceof Error ? e.message : "Could not reject")
    }
  }
  return (
    <div className="flex items-center gap-2">
      <Input placeholder="Reason for rejecting" aria-label="Reason for rejecting" value={reason} onChange={(e) => setReason(e.target.value)} className="w-56" />
      <Button variant="outline" loading={reject.isPending} onClick={() => void doReject()}>
        Reject
      </Button>
    </div>
  )
}

function OutreachEditor({ id, preview, onDone }: { id: string; preview: OutreachPreview; onDone: () => void }) {
  const approve = useApproveOutreach()
  const [title, setTitle] = useState(preview.title)
  const [body, setBody] = useState(preview.body)
  const [channel, setChannel] = useState<"discussion" | "issue">(preview.channel_available.discussion ? "discussion" : "issue")

  const canPost = !preview.opted_out && (preview.channel_available.discussion || preview.channel_available.issue)

  const post = async () => {
    try {
      const result = await approve.mutateAsync({ id, channel, title, body })
      if (result.status === "posted") {
        toast.success("Posted on GitHub")
        onDone()
      } else if (result.status === "opted_out") {
        toast.info(result.error ?? "The maintainers opted out; nothing was posted.")
        onDone()
      } else {
        // e.g. the bot token isn't configured: keep the item and the edits.
        toast.error(result.error ?? `Not posted (${result.status})`)
      }
    } catch (e) {
      if (e instanceof GithelpFunctionError && e.code === "not_pending") {
        toast.info("Someone else already handled this item.")
        onDone()
        return
      }
      toast.error(e instanceof Error ? e.message : "Could not post")
    }
  }

  return (
    <div className="space-y-5">
      {preview.opted_out && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-4 text-sm text-foreground">
          <Icon name="fi-rr-triangle-warning" className="mt-0.5 shrink-0" />
          <p>This repository opted out of GitHelp outreach. It can&apos;t be posted.</p>
        </div>
      )}
      <FormField label="Post as">
        <RadioGroup
          value={channel}
          onValueChange={(v) => setChannel(v as "discussion" | "issue")}
          aria-label="Post as"
          className="flex flex-wrap gap-5"
        >
          {(["discussion", "issue"] as const).map((c) => (
            <div key={c} className="flex items-center gap-2">
              <RadioGroupItem id={`outreach-${c}-${id}`} value={c} disabled={!preview.channel_available[c]} />
              <Label htmlFor={`outreach-${c}-${id}`} className="font-normal">
                {c === "discussion" ? "GitHub Discussion" : "GitHub issue"}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </FormField>
      <FormField label="Title" id={`outreach-title-${id}`}>
        <Input id={`outreach-title-${id}`} value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField label="Message" id={`outreach-body-${id}`}>
        <Textarea id={`outreach-body-${id}`} value={body} rows={10} onChange={(e) => setBody(e.target.value)} />
      </FormField>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="lavender" loading={approve.isPending} disabled={!canPost} onClick={() => void post()}>
          Approve and post
        </Button>
        <RejectControl id={id} onDone={onDone} />
      </div>
    </div>
  )
}
