import { describe, expect, it, vi } from "vitest"
import type { Notification } from "@/hooks/useNotifications"
import { notificationHref } from "./notification-href"

vi.mock("@/lib/supabase/client", () => ({ supabase: {} }))

function notification(type: string | null, route: string | null): Notification {
  return {
    id: "n1",
    title: "Title",
    content: "Content",
    route,
    is_read: false,
    read_at: null,
    created_at: "2026-01-01T00:00:00Z",
    metadata: type ? { type } : null,
  }
}

describe("notificationHref", () => {
  it("sends helper requests to the requests view", () => {
    expect(notificationHref(notification("HELPER_REQUEST", "/helpers"))).toBe("/helpers?view=requests")
  })

  it("sends project payouts to the tab that lists them", () => {
    expect(notificationHref(notification("NEW_PAYOUT", "/reports/support"))).toBe("/reports/support?tab=helpers")
  })

  it.each(["/helper/reports", "/helper/settings/payout"])("leaves the payout route %s unchanged", (route) => {
    expect(notificationHref(notification("NEW_PAYOUT", route))).toBe(route)
  })

  it("only redirects /reports/support for payouts", () => {
    expect(notificationHref(notification("INFO", "/reports/support"))).toBe("/reports/support")
  })

  it("uses the stored route for other notifications", () => {
    expect(notificationHref(notification("SUPPORT_TICKET", "/tickets/1"))).toBe("/tickets/1")
    expect(notificationHref(notification(null, "/tickets/1"))).toBe("/tickets/1")
  })

  it.each(["HELPER_REQUEST", "NEW_PAYOUT", "INFO"])("returns null for %s without a route", (type) => {
    expect(notificationHref(notification(type, null))).toBeNull()
  })

  it.each(["https://evil.example", "//evil.example"])("falls back to /notifications for the unsafe route %s", (route) => {
    expect(notificationHref(notification("NEW_PAYOUT", route))).toBe("/notifications")
  })
})
