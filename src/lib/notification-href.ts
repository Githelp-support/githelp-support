import { notificationType, type Notification } from "@/hooks/useNotifications"
import { safeInternalPath } from "@/lib/safe-redirect"

/** Where clicking a notification leads, or null when it has no route. */
export function notificationHref(notification: Notification): string | null {
  if (!notification.route) return null

  const type = notificationType(notification)
  if (type === "HELPER_REQUEST") return "/helpers?view=requests"
  // Only the project's payout report has tabs; helper payouts (/helper/reports)
  // and failed payouts (/helper/settings/payout) keep their stored route.
  if (type === "NEW_PAYOUT" && notification.route === "/reports/support") {
    return "/reports/support?tab=helpers"
  }
  return safeInternalPath(notification.route, "/notifications")
}
