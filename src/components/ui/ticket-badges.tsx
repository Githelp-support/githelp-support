import * as React from "react"

import { Badge } from "@/components/ui/badge"
import { Icon } from "@/components/ui/icon"
import {
  getCategoryDotClass,
  getPaymentStatusBadge,
  getPriorityStyle,
  getStatusBadgeClass,
  getTicketStatusBadge,
} from "@/lib/status-colors"
import { cn } from "@/lib/utils"

type BadgeProps = Omit<React.ComponentProps<typeof Badge>, "variant" | "children">

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** Ticket status badge: variant and icon from `getTicketStatusBadge`, label defaults to the status. */
function TicketStatusBadge({
  status,
  label,
  ...props
}: BadgeProps & { status: string; label?: React.ReactNode }) {
  const { variant, icon } = getTicketStatusBadge(status)
  return (
    <Badge variant={variant} {...props}>
      {icon && <Icon name={icon} size={3} />}
      {label ?? status}
    </Badge>
  )
}

/**
 * Payment status badge: variant and icon from `getPaymentStatusBadge`, label
 * defaults to the status. On hold always reads "Pending". Statuses without a
 * mapping keep the `getStatusBadgeClass` colours and have no icon.
 */
function PaymentStatusBadge({
  status,
  label,
  className,
  ...props
}: BadgeProps & { status: string; label?: React.ReactNode }) {
  const key = status.trim().toLowerCase().replaceAll("_", " ")
  const style = getPaymentStatusBadge(status)
  if (!style) {
    // getStatusBadgeClass does not know "Awaiting payment"; it shares the pending colours.
    const colorClass = getStatusBadgeClass(key === "awaiting payment" ? "pending" : key)
    return (
      <Badge
        className={cn(`${colorClass} flex items-center gap-1 w-fit text-ui px-3 py-1`, className)}
        {...props}
      >
        {label ?? status}
      </Badge>
    )
  }
  return (
    <Badge variant={style.variant} className={className} {...props}>
      <Icon name={style.icon} size={3} />
      {key === "on hold" ? "Pending" : (label ?? status)}
    </Badge>
  )
}

/** Priority: plain text for low/medium/high, a Badge only for urgent. */
function TicketPriority({
  priority,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & { priority: string }) {
  const style = getPriorityStyle(priority)
  const label = capitalize(priority)
  if (style.kind === "badge") {
    return (
      <Badge variant={style.variant} className={className} {...props}>
        {label}
      </Badge>
    )
  }
  return (
    <span data-slot="ticket-priority" className={cn(style.className, className)} {...props}>
      {label}
    </span>
  )
}

/** Helper category badge: outlined, with the tier dot before the label (no dot for unknown categories). */
function CategoryBadge({
  category,
  label,
  ...props
}: BadgeProps & { category: string; label: React.ReactNode }) {
  const dotClass = getCategoryDotClass(category)
  return (
    <Badge variant="category" {...props}>
      {dotClass && (
        <span aria-hidden="true" className={cn("size-2 rounded-full shrink-0", dotClass)} />
      )}
      {label}
    </Badge>
  )
}

export { TicketStatusBadge, PaymentStatusBadge, TicketPriority, CategoryBadge }
