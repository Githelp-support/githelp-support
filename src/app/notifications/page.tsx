"use client"

import { useMemo, useState } from "react"
import { safeInternalPath } from "@/lib/safe-redirect"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { useEnterProject } from "@/hooks/useEnterProject"
import { refreshMembership } from "@/hooks/useUnlisted"
import { Icon } from "@/components/ui/icon"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Header } from "@/components/layout/header"
import { notificationTypeColor } from "@/components/layout/notifications-panel"
import {
  notificationType,
  notificationTypeLabel,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type Notification,
} from "@/hooks/useNotifications"
import { formatRelativeTime } from "@/lib/format"
import { EmptyState } from "@/components/ui/empty-state"
import { ListSkeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/ui/error-state"

const PAGE_SIZE = 25

type Filter = "all" | "unread"

export default function NotificationsPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const enterProject = useEnterProject()
  const { data: notifications = [], isLoading, isError, refetch } = useNotifications()
  const markNotificationRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()

  const [filter, setFilter] = useState<Filter>("all")
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const unreadCount = notifications.filter((n) => !n.is_read).length
  const filtered = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.is_read) : notifications),
    [notifications, filter],
  )
  const visible = filtered.slice(0, visibleCount)

  const handleFilterChange = (next: Filter) => {
    setFilter(next)
    setVisibleCount(PAGE_SIZE)
  }

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      await markNotificationRead.mutateAsync(notification.id)
    }
    if (notificationType(notification) === "HELPER_APPLICATION_APPROVED") {
      await refreshMembership(queryClient)
      if (notification.project_id) await enterProject(notification.project_id, "helper")
    }
    if (notification.route) {
      if (notificationType(notification) === "HELPER_REQUEST") {
        router.push("/helpers?view=requests")
      } else {
        router.push(safeInternalPath(notification.route, "/notifications"))
      }
    }
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="Notifications" subtitle="Everything that needs your attention" />

      <main className="flex-1 overflow-auto px-14 pt-6 pb-10">
        <div className="max-w-3xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant={filter === "all" ? "lavender" : "outline"}
                size="sm"
                onClick={() => handleFilterChange("all")}
              >
                All
              </Button>
              <Button
                variant={filter === "unread" ? "lavender" : "outline"}
                size="sm"
                onClick={() => handleFilterChange("unread")}
              >
                Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllRead.mutate()}
              disabled={unreadCount === 0 || markAllRead.isPending}
            >
              <Icon name="fi-rr-check-double" className="mr-1" />
              Mark all as read
            </Button>
          </div>

          {isLoading ? (
            <ListSkeleton rows={5} />
          ) : isError ? (
            <ErrorState size="sm" onRetry={() => refetch()} />
          ) : visible.length === 0 ? (
            <Card>
              <EmptyState
                icon="fi-rr-bell"
                title={filter === "unread" ? "You're all caught up." : "No notifications yet."}
                description={filter === "unread" ? undefined : "Updates about your tickets and payments will appear here."}
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {visible.map((notification) => {
                const type = notificationType(notification)
                return (
                  <div
                    key={notification.id}
                    className="p-4 border border-border rounded-lg bg-card hover:bg-muted cursor-pointer transition-colors"
                    onClick={() => handleNotificationClick(notification)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        handleNotificationClick(notification)
                      }
                    }}
                  >
                    <div className="flex items-start justify-between mb-1">
                      <span
                        className={`text-xs font-medium uppercase tracking-wide ${notificationTypeColor(type)}`}
                      >
                        {notificationTypeLabel(type)}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {formatRelativeTime(notification.created_at)}
                        </span>
                        {!notification.is_read && <div className="w-2 h-2 bg-brand-primary rounded-full" />}
                      </div>
                    </div>
                    <p
                      className={`text-sm font-medium ${
                        !notification.is_read ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {notification.title}
                    </p>
                    <p
                      className={`text-ui leading-relaxed ${
                        !notification.is_read ? "text-foreground/80" : "text-muted-foreground"
                      }`}
                    >
                      {notification.content}
                    </p>
                  </div>
                )
              })}

              {filtered.length > visibleCount && (
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                >
                  Show more ({filtered.length - visibleCount} remaining)
                </Button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
