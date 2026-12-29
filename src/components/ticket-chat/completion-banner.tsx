"use client"

import { useState } from "react"
import { Icon } from "@/components/ui/icon"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ticketTokensLabel, type TicketAgentUsage } from "@/lib/agent-pricing"
import { cn } from "@/lib/utils"
import { formatUsd, useTicketCompletion } from "@/hooks/useApiAccess"

/** The ticket fields the completion handshake needs. */
export interface CompletionTicket {
  id: string
  status: string
  created_by: string | null
  pricing_mode?: "time" | "fixed_answer" | null
  /** The agent's price, or the most it can cost when billed by usage. */
  fixed_price_smallest_unit?: number | null
  /** Billed by token usage: the rates and tokens so far, and what they cost. */
  agent_usage?: TicketAgentUsage | null
  agent_usage_charge_smallest_unit?: number | null
  completion_proposed_by?: string | null
  completion_proposed_at?: string | null
  completion_summary?: string | null
  time_review_requested_at?: string | null
}

type Mode = null | "decline" | "propose" | "escalate"

const OPEN_STATUSES = ["claimed", "in-progress"]

function Strip({
  tone,
  icon,
  children,
  className,
}: {
  tone: "brand" | "amber" | "muted"
  icon: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      role="status"
      className={cn(
        "mx-4 mb-3 flex items-start gap-3 rounded-[10px] border px-4 py-3",
        tone === "brand" && "border-brand-primary/30 bg-brand-primary/5",
        tone === "amber" && "border-status-warning-text/40 bg-status-warning-bg",
        tone === "muted" && "border-border bg-muted/40",
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="flex-1 text-sm leading-relaxed text-foreground">{children}</div>
    </div>
  )
}

/**
 * The two-sided "is this ticket done?" handshake (ticket-completion edge
 * function). One side proposes the ticket is resolved, the other accepts
 * (completes it and charges the customer) or declines with a reason.
 *
 * On time-based tickets the customer keeps the existing End session request
 * and the helper keeps the End ticket drawer; the banner then only covers a
 * helper's proposal (customer view) or the helper's own proposal. Tickets an
 * AI agent answers (pricing_mode = fixed_answer) are only finished here.
 */
/** A helper's or agent's proposal the customer leaves unanswered is accepted after this many days. */
export const COMPLETION_AUTO_ACCEPT_DAYS = 3

/** When an open helper/agent proposal is accepted automatically, formatted for display; null if unknown. */
export function completionAutoAcceptDate(proposedAt: string | null | undefined): string | null {
  if (!proposedAt) return null
  const proposed = Date.parse(proposedAt)
  if (Number.isNaN(proposed)) return null
  // Same clock as the server (completion-auto-accept-tick): exactly 72 h later,
  // not "3 calendar days" (which drifts an hour across DST changes).
  const at = new Date(proposed + COMPLETION_AUTO_ACCEPT_DAYS * 24 * 3600_000)
  return at.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

export function CompletionBanner({
  ticket,
  currentUserId,
  role,
  paymentStatus,
  chargedSmallestUnit,
  canPropose = true,
  pendingTimeEntries = 0,
  className,
}: {
  ticket: CompletionTicket
  currentUserId?: string | null
  role: "customer" | "helper"
  /** useTicketPaymentStatus().status — gates accepting a paid agent answer. */
  paymentStatus?: string | null
  /** useTicketPaymentStatus().capturedAmountSmallestUnit — weekly charges so far. */
  chargedSmallestUnit?: number | null
  /**
   * Helper view: whether this person takes part in the handshake (the
   * claiming helper or a project admin). Others only watch — the server
   * refuses them with not_a_party_to_this_ticket.
   */
  canPropose?: boolean
  /**
   * Logged time the customer hasn't confirmed yet. The server refuses to
   * complete the ticket while there is any, and the customer is only asked
   * about it once the helper sends the summary (time_review_requested_at).
   */
  pendingTimeEntries?: number
  className?: string
}) {
  const completion = useTicketCompletion()
  const [mode, setMode] = useState<Mode>(null)
  const [text, setText] = useState("")

  if (!currentUserId || !OPEN_STATUSES.includes(ticket.status)) return null

  const fixed = ticket.pricing_mode === "fixed_answer"
  // On agent tickets only the claiming agent (via the API) speaks for the
  // helper side; human helpers and admins just watch.
  if (role === "helper" && fixed) return null
  const usage = fixed ? ticket.agent_usage ?? null : null
  const maxPrice = formatUsd(ticket.fixed_price_smallest_unit)
  // The server refuses if the amount went up since this was rendered.
  const shownCharge = usage ? { max_charge_smallest_unit: ticket.agent_usage_charge_smallest_unit ?? 0 } : {}
  const price = usage ? formatUsd(ticket.agent_usage_charge_smallest_unit) : maxPrice
  const paidAgentAnswer = fixed && (ticket.fixed_price_smallest_unit ?? 0) > 0
  // The server refuses to complete a ticket whose payment isn't secured
  // (payment_not_authorized); mirror that so Accept isn't a dead end.
  // "free" comes from the project's (human) prices; it says nothing about a
  // paid agent answer, which always needs its own hold.
  const PAYMENT_OK = paidAgentAnswer
    ? ["authorized", "sla_covered", "distributing", "completed"]
    : ["authorized", "free", "sla_covered", "distributing", "completed"]
  const holdMissing =
    paymentStatus != null &&
    !(fixed && !paidAgentAnswer) &&
    !PAYMENT_OK.includes(paymentStatus) &&
    // A weekly hold released unused after earlier charges: usually nothing more
    // is owed, and the server refuses if something is.
    !(paymentStatus === "cancelled" && (chargedSmallestUnit ?? 0) > 0)
  const proposerSide = ticket.completion_proposed_by
    ? ticket.completion_proposed_by === ticket.created_by
      ? "customer"
      : "helper"
    : null
  const timePending = !fixed && pendingTimeEntries > 0
  const summarySent = !!ticket.time_review_requested_at
  // Only a helper's/agent's proposal is auto-accepted (the customer stays
  // silent), and only once payment is secured and logged time is
  // confirmed — otherwise the server skips it.
  const autoAcceptOn =
    proposerSide === "helper" && !holdMissing && !timePending ? completionAutoAcceptDate(ticket.completion_proposed_at) : null

  const run = async (input: Parameters<typeof completion.mutateAsync>[0], success: string) => {
    try {
      const result = await completion.mutateAsync(input)
      const payment = result?.payment as
        | { status?: string; charged?: string; failure_reason?: string; error?: string }
        | undefined
      if (payment?.status === "failed" || payment?.status === "capture_error") {
        toast.warning(
          `${success}, but the payment did not go through: ${payment.failure_reason ?? payment.error ?? "unknown error"}`,
        )
      } else if (payment?.charged && payment.status !== "free") {
        toast.success(`${success} — charged ${payment.charged}`)
      } else {
        toast.success(success)
      }
      setMode(null)
      setText("")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  const inlineForm = (opts: {
    placeholder: string
    submitLabel: string
    required?: boolean
    onSubmit: (value: string) => void
  }) => (
    <div className="mt-2 space-y-2">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={opts.placeholder}
        rows={2}
        className="bg-background"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={completion.isPending || (opts.required && !text.trim())}
          onClick={() => opts.onSubmit(text.trim())}
          className="cursor-pointer"
        >
          {completion.isPending ? "Saving…" : opts.submitLabel}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setMode(null)
            setText("")
          }}
          className="cursor-pointer"
        >
          Cancel
        </Button>
      </div>
    </div>
  )

  const escalateAction =
    role === "customer" && fixed ? (
      mode === "escalate" ? (
        inlineForm({
          placeholder: "What should the human helper know? (optional)",
          submitLabel: "Ask for a human",
          onSubmit: (reason) =>
            run(
              { action: "escalate", ticket_id: ticket.id, reason: reason || undefined },
              "The ticket was handed to the project's human helpers",
            ),
        })
      ) : (
        <Button
          variant="link"
          size="sm"
          className="px-0 h-auto cursor-pointer"
          onClick={() => setMode("escalate")}
          disabled={completion.isPending}
        >
          Ask for a human instead
        </Button>
      )
    ) : null

  if (role === "helper" && !canPropose && proposerSide !== role) return null

  // The other side proposed: accept or decline.
  if (proposerSide && proposerSide !== role) {
    if (role === "helper" && !fixed) return null // covered by the End session request banner
    const who = proposerSide === "helper" ? (fixed ? "The AI agent" : "Your helper") : "The customer"
    return (
      <Strip
        tone="amber"
        icon={<Icon name="fi-rr-check-circle" className="text-status-warning-text" />}
        className={className}
      >
        <p className="font-medium">{who} says this ticket is resolved.</p>
        {ticket.completion_summary && (
          <p className="text-muted-foreground whitespace-pre-wrap">{ticket.completion_summary}</p>
        )}
        {mode === "decline" ? (
          inlineForm({
            placeholder: "What is still not working?",
            submitLabel: "Decline",
            required: true,
            onSubmit: (reason) =>
              run({ action: "respond", ticket_id: ticket.id, accept: false, reason }, "Sent — the conversation continues"),
          })
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={completion.isPending || (role === "customer" && (holdMissing || timePending))}
              title={
                role !== "customer"
                  ? undefined
                  : holdMissing
                    ? "Add a payment method first"
                    : timePending
                      ? "The logged time has to be confirmed first"
                      : undefined
              }
              onClick={() => run({ action: "respond", ticket_id: ticket.id, accept: true, ...shownCharge }, "Ticket completed")}
              className="cursor-pointer"
            >
              {role === "customer" && paidAgentAnswer
                ? `Accept answer & pay ${price}`
                : "Accept & complete"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={completion.isPending}
              onClick={() => setMode("decline")}
              className="cursor-pointer"
            >
              Not resolved yet
            </Button>
          </div>
        )}
        {role === "customer" && usage && mode !== "decline" && (
          <p className="mt-1 text-xs text-muted-foreground" data-testid="usage-notice">
            {ticketTokensLabel(usage)} used, reported by the agent. The amount is fixed while you decide.
          </p>
        )}
        {role === "customer" && autoAcceptOn && mode !== "decline" && (
          <p className="mt-1 text-xs text-muted-foreground" data-testid="auto-accept-notice">
            If you don&apos;t respond, this is accepted automatically on {autoAcceptOn}.
          </p>
        )}
        {role === "customer" && timePending && mode !== "decline" && (
          <p className="mt-1 text-xs text-muted-foreground" data-testid="time-pending-notice">
            {summarySent
              ? "Confirm the logged time in the chat first; then you can accept."
              : "Your helper still has to send you the logged time to confirm; then you can accept."}
          </p>
        )}
        {role === "customer" && holdMissing && mode !== "decline" && (
          <p className="mt-1 text-xs text-muted-foreground">
            Add a payment method first — use the payment prompt in the chat. You are only charged when you accept.
          </p>
        )}
        {mode !== "decline" && escalateAction}
      </Strip>
    )
  }

  // Our own proposal is waiting for the other side.
  if (proposerSide === role) {
    if (role === "customer" && !fixed) return null // covered by the End session request banner
    return (
      <Strip tone="brand" icon={<Icon name="fi-rr-clock" className="text-brand-primary" />} className={className}>
        <p className="font-medium">
          Waiting for {role === "customer" ? "the AI agent" : "the customer"} to confirm the ticket is resolved.
        </p>
        <p className="text-muted-foreground">You can keep writing in the chat meanwhile.</p>
        {role === "helper" && timePending && (
          <p className="text-xs text-status-warning-text" data-testid="time-pending-notice">
            {summarySent
              ? "The customer has to confirm the logged time before they can accept."
              : "Send the logged-time summary from End ticket: the customer can't accept until they have confirmed it."}
          </p>
        )}
        {role === "helper" && autoAcceptOn && (
          <p className="text-xs text-muted-foreground" data-testid="auto-accept-notice">
            Auto-accepted on {autoAcceptOn} if the customer doesn&apos;t respond.
          </p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-3">
          {/* Only whoever proposed can take it back (the server refuses others). */}
          {ticket.completion_proposed_by === currentUserId && (
            <Button
              variant="link"
              size="sm"
              className="px-0 h-auto cursor-pointer"
              disabled={completion.isPending}
              onClick={() => run({ action: "withdraw", ticket_id: ticket.id }, "Proposal withdrawn")}
            >
              Withdraw
            </Button>
          )}
          {escalateAction}
        </div>
      </Strip>
    )
  }

  // No proposal yet.
  if (role === "customer") {
    if (!fixed) return null // customers use End session on time-based tickets
    return (
      <Strip tone="muted" icon={<Icon name="fi-rr-robot" className="text-muted-foreground" />} className={className}>
        <p className="font-medium">The project&apos;s AI agent is answering this ticket.</p>
        <p className="text-muted-foreground">
          {paidAgentAnswer
            ? usage
              ? `${price} so far${usage.reports > 0 ? ` for ${ticketTokensLabel(usage)}` : ""} — it bills by usage (minimum ${formatUsd(usage.min_charge)}, at most ${maxPrice}), and you only pay if you accept its answer.`
              : `You pay ${price} only if you accept its answer.`
            : "Its answers are free."}
        </p>
        {mode === "propose" ? (
          inlineForm({
            placeholder: "Anything to add? (optional)",
            submitLabel: "Mark as resolved",
            onSubmit: (summary) =>
              run(
                { action: "propose", ticket_id: ticket.id, summary: summary || undefined, ...shownCharge },
                "Sent — the agent will confirm",
              ),
          })
        ) : mode === "escalate" ? (
          escalateAction
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMode("propose")}
              disabled={completion.isPending}
              className="cursor-pointer"
            >
              Mark as resolved
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMode("escalate")}
              disabled={completion.isPending}
              className="cursor-pointer"
            >
              <Icon name="fi-rr-user" size={3.5} className="mr-1" />
              Ask for a human instead
            </Button>
          </div>
        )}
      </Strip>
    )
  }

  // The server refuses a proposal while logged time was never sent for
  // confirmation (time_review_not_requested): point to the summary instead.
  if (timePending && !summarySent) {
    return (
      <p className={cn("mx-4 mb-2 text-right text-xs text-muted-foreground", className)} data-testid="send-summary-first">
        To ask the customer to confirm it&apos;s resolved, first send them the logged-time summary from End ticket.
      </p>
    )
  }

  return mode === "propose" ? (
    <Strip tone="muted" icon={<Icon name="fi-rr-check-circle" className="text-muted-foreground" />} className={className}>
      <p className="font-medium">Propose that this ticket is resolved</p>
      <p className="text-muted-foreground">
        The customer confirms before the ticket is completed and charged
        {fixed ? "." : " (they confirm the logged time first)."}
      </p>
      {inlineForm({
        placeholder: "Short summary of the fix (optional)",
        submitLabel: "Send proposal",
        onSubmit: (summary) =>
          run(
            { action: "propose", ticket_id: ticket.id, summary: summary || undefined },
            "Proposal sent to the customer",
          ),
      })}
    </Strip>
  ) : (
    <div className={cn("mx-4 mb-2 flex justify-end", className)}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setMode("propose")}
        className="cursor-pointer text-muted-foreground"
      >
        <Icon name="fi-rr-check-circle" size={3.5} className="mr-1" />
        Ask customer to confirm it&apos;s resolved
      </Button>
    </div>
  )
}
