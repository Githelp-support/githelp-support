"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useDashboardStats } from "@/hooks/useDashboardStats"
import { useProjectRole } from "@/hooks/useProjectRole"
import { useUser } from "@/contexts/user-context"
import { Icon } from "@/components/ui/icon"
import { Card, CardContent } from "@/components/ui/card"
import { Header } from "@/components/layout/header"
import { OnboardingChecklist } from "@/components/onboarding/onboarding-checklist"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TabSelector } from "@/components/ui/tab-selector"
import Link from "next/link"
import { useProjectSelection } from "@/contexts/project-context"
import { parseTimeDisplayToMinutes } from "@/lib/format"
import { homeRouteForRole } from "@/lib/roles"
import { monthLabel } from "@/lib/user-payment-reports"
import { SQUIRCLE_RADIUS } from "@/lib/constants"
import { PageSkeleton } from "@/components/ui/skeleton"
import { ListHeader, SortIcon, listRowClass } from "@/components/ui/list"

export default function Dashboard() {
  const router = useRouter()
  const { isLoading: isUserLoading } = useUser()

  const { selectedProjectId } = useProjectSelection()
  const projectId = selectedProjectId ?? undefined

  // Resolve the user's role in the active project so we can route non-admins
  // to their respective home pages before rendering the admin dashboard.
  const {
    data: projectRole,
    isLoading: isProjectRoleLoading,
    isFetching: isProjectRoleFetching,
  } = useProjectRole(projectId)

  useEffect(() => {
    if (isUserLoading) return
    if (!projectId) return
    if (isProjectRoleLoading || (isProjectRoleFetching && projectRole === undefined)) return
    if (!projectRole) return

    if (projectRole === "helper") {
      router.replace(homeRouteForRole("helper"))
    } else if (projectRole === "user") {
      router.replace(homeRouteForRole("user"))
    }
  }, [
    isUserLoading,
    projectId,
    projectRole,
    isProjectRoleLoading,
    isProjectRoleFetching,
    router,
  ])

  const [selectedPeriod, setSelectedPeriod] = useState("all")
  const [helperFilter, setHelperFilter] = useState<"all" | "core" | "extended" | "community">("all")
  const [issueFilter, setIssueFilter] = useState<"all" | "applied">("all")

  const [helperSort, setHelperSort] = useState<{ column: string; direction: "asc" | "desc" } | null>(null)
  const [issueSort, setIssueSort] = useState<{ column: string; direction: "asc" | "desc" } | null>(null)

  // Last 12 months for the period filter dropdown
  const months = useMemo(() => {
    const result: string[] = []
    const currentDate = new Date()
    for (let i = 0; i < 12; i++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1)
      result.push(date.toLocaleDateString("en-US", { month: "long", year: "numeric" }))
    }
    return result
  }, [])

  // Period the stats are aggregated for: null = "All", otherwise a
  // monthLabel() string ("October 2026") matching the dropdown labels. A
  // ticket belongs to the month it closed in.
  const targetMonth =
    selectedPeriod === "all"
      ? null
      : selectedPeriod === "current"
        ? monthLabel(new Date().toISOString())
        : selectedPeriod

  // Fetch dashboard stats (raw data is fetched once; the period is applied in memory)
  const { data: dashboardStats, isLoading: statsLoading } = useDashboardStats(projectId, targetMonth)

  const allHelpers = dashboardStats?.helperStats || []
  const allIssueTypes = dashboardStats?.issueTypeStats || []
  const keyStats = dashboardStats?.keyStats || { totalTicketsSolved: 0, totalTimeSpent: "-", percentageSolved: 0 }

  const filteredHelpers =
    helperFilter === "all" ? allHelpers : allHelpers.filter((helper) => helper.category === helperFilter)

  const filteredIssueTypes = issueFilter === "all" ? allIssueTypes : allIssueTypes.filter((issue) => issue.applied)

  const sortHelpers = (helpers: typeof allHelpers) => {
    if (!helperSort) return helpers

    return [...helpers].sort((a, b) => {
      let aValue: string | number = a[helperSort.column as keyof typeof a] as string | number
      let bValue: string | number = b[helperSort.column as keyof typeof b] as string | number

      if (helperSort.column === "tickets") {
        aValue = aValue === "-" ? 0 : Number.parseInt(String(aValue), 10)
        bValue = bValue === "-" ? 0 : Number.parseInt(String(bValue), 10)
      } else if (helperSort.column === "time") {
        aValue = parseTimeDisplayToMinutes(String(aValue))
        bValue = parseTimeDisplayToMinutes(String(bValue))
      }

      if (aValue < bValue) return helperSort.direction === "asc" ? -1 : 1
      if (aValue > bValue) return helperSort.direction === "asc" ? 1 : -1
      return 0
    })
  }

  const sortIssueTypes = (issues: typeof allIssueTypes) => {
    if (!issueSort) return issues

    return [...issues].sort((a, b) => {
      let aValue: string | number = a[issueSort.column as keyof typeof a] as string | number
      let bValue: string | number = b[issueSort.column as keyof typeof b] as string | number

      if (issueSort.column === "tickets") {
        aValue = aValue === "-" ? 0 : Number.parseInt(String(aValue), 10)
        bValue = bValue === "-" ? 0 : Number.parseInt(String(bValue), 10)
      } else if (issueSort.column === "time") {
        aValue = parseTimeDisplayToMinutes(String(aValue))
        bValue = parseTimeDisplayToMinutes(String(bValue))
      }

      if (aValue < bValue) return issueSort.direction === "asc" ? -1 : 1
      if (aValue > bValue) return issueSort.direction === "asc" ? 1 : -1
      return 0
    })
  }

  const handleHelperSort = (column: string) => {
    setHelperSort((prev) => {
      if (prev?.column === column) {
        return prev.direction === "asc" ? { column, direction: "desc" } : null
      }
      return { column, direction: "asc" }
    })
  }

  const handleIssueSort = (column: string) => {
    setIssueSort((prev) => {
      if (prev?.column === column) {
        return prev.direction === "asc" ? { column, direction: "desc" } : null
      }
      return { column, direction: "asc" }
    })
  }

  const getSortIcon = (column: string, currentSort: { column: string; direction: "asc" | "desc" } | null) => (
    <SortIcon active={currentSort?.column === column} direction={currentSort?.direction ?? null} />
  )

  const sortedHelpers = sortHelpers(filteredHelpers)
  const sortedIssueTypes = sortIssueTypes(filteredIssueTypes)

  // While we don't yet know the user's role (or while we're redirecting a
  // non-admin), render a neutral loading state instead of the admin UI so
  // helpers/users don't see a flash of admin-only content before the
  // redirect kicks in.
  const isResolvingRole =
    isUserLoading ||
    (!!projectId &&
      (isProjectRoleLoading || (isProjectRoleFetching && projectRole === undefined)))
  const isRedirectingNonAdmin =
    !!projectId && projectRole !== undefined && projectRole !== "admin"

  if (isResolvingRole || isRedirectingNonAdmin) {
    return (
      <PageSkeleton />
    )
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="Overview" subtitle="Stats and insight" />

      <main className="flex-1 px-14 max-md:px-6 pt-6 pb-10 space-y-12 overflow-y-auto">
        <div className="space-y-6">
          {/* Next steps for a project that is not fully set up yet; renders nothing otherwise.
              mb-9 replaces the 24px from space-y-6: 12px more above the filters while it shows. */}
          {projectId && <OnboardingChecklist projectId={projectId} className="mb-9" />}

          {/* Filters */}
          <div className="flex gap-2 max-md:flex-wrap">
            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger variant={selectedPeriod !== "all" ? "neutral" : "outline"} className="w-44">
                <SelectValue placeholder="Choose period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="current">Current month</SelectItem>
                {months.map((month) => (
                  <SelectItem key={month} value={month}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Key Stats */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-base font-subtitle text-foreground">Key stats</h2>
            <Icon name="fi-rr-interrogation" className="text-muted-foreground" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger">
            <Card className="h-28 py-0 justify-center animate-enter">
              <CardContent className="px-7">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs text-muted-foreground">Number of tickets solved</span>
                  <Icon name="fi-rr-info" size={3} className="text-muted-foreground" />
                </div>
                <div className="text-stat font-medium text-foreground tabular-nums">{keyStats.totalTicketsSolved}</div>
              </CardContent>
            </Card>
            <Card className="h-28 py-0 justify-center animate-enter">
              <CardContent className="px-7">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs text-muted-foreground">Total time spent</span>
                  <Icon name="fi-rr-info" size={3} className="text-muted-foreground" />
                </div>
                <div className="text-stat font-medium text-foreground tabular-nums">{keyStats.totalTimeSpent}</div>
              </CardContent>
            </Card>
            <Card className="h-28 py-0 justify-center animate-enter">
              <CardContent className="px-7">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs text-muted-foreground">Percentage solved</span>
                  <Icon name="fi-rr-info" size={3} className="text-muted-foreground" />
                </div>
                <div className="text-stat font-medium text-foreground tabular-nums">{keyStats.percentageSolved}%</div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Tables */}
        <div className="grid grid-cols-2 gap-8 max-md:grid-cols-1">
          {/* Helpers Table */}
          <div className="max-md:min-w-0">
            <h2 className="text-base font-subtitle text-foreground mb-3">Helpers ({filteredHelpers.length})</h2>
            <div className="mb-4">
              <TabSelector
                options={[
                  { value: "all", label: "View all" },
                  { value: "core", label: "Core team" },
                  { value: "extended", label: "Extended team" },
                  { value: "community", label: "Community" },
                ]}
                value={helperFilter}
                onChange={(value) => setHelperFilter(value as typeof helperFilter)}
              />
            </div>
            <Card className="py-0 overflow-hidden">
              <CardContent className="p-0 max-md:overflow-x-auto">
                <ListHeader>
                  <div className="grid grid-cols-12 gap-4">
                    <button
                      type="button"
                      className="col-span-6 flex items-center gap-2 text-left"
                      onClick={() => handleHelperSort("name")}
                    >
                      <span>Name</span>
                      {getSortIcon("name", helperSort)}
                    </button>
                    <button
                      type="button"
                      className="col-span-3 flex items-center gap-2 text-left"
                      onClick={() => handleHelperSort("tickets")}
                    >
                      <span>No of tickets</span>
                      {getSortIcon("tickets", helperSort)}
                    </button>
                    <button
                      type="button"
                      className="col-span-3 flex items-center gap-2 text-left"
                      onClick={() => handleHelperSort("time")}
                    >
                      <span>Total time</span>
                      {getSortIcon("time", helperSort)}
                    </button>
                  </div>
                </ListHeader>
                {sortedHelpers.map((helper, index) => (
                  <div key={index} className={listRowClass({ bordered: true })}>
                    <div className="grid grid-cols-12 gap-4 items-center">
                      <div className="col-span-6 flex items-center gap-3">
                        <div
                          className={`w-8 h-8 ${SQUIRCLE_RADIUS[32]} flex items-center justify-center text-sm font-medium text-foreground shrink-0`}
                          style={{ backgroundColor: helper.color }}
                        >
                          {helper.initial}
                        </div>
                        <span className="text-sm text-foreground">{helper.name}</span>
                      </div>
                      <div className="col-span-3 text-sm text-foreground tabular-nums">{helper.tickets}</div>
                      <div className="col-span-2 text-sm text-foreground tabular-nums">{helper.time}</div>
                      <div className="col-span-1 flex justify-end">
                        <Link href={`/helpers/${helper.id}`}>
                          <Icon name="fi-rr-arrow-up-right-from-square" className="text-muted-foreground hover:text-muted-foreground cursor-pointer" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Issue Types Table */}
          <div className="max-md:min-w-0">
            <h2 className="text-base font-subtitle text-foreground mb-3">Issue types ({filteredIssueTypes.length})</h2>
            <div className="mb-4">
              <TabSelector
                options={[
                  { value: "all", label: "View all" },
                  { value: "applied", label: "Applied this period" },
                ]}
                value={issueFilter}
                onChange={(value) => setIssueFilter(value as typeof issueFilter)}
              />
            </div>
            <Card className="py-0 overflow-hidden">
              <CardContent className="p-0 max-md:overflow-x-auto">
                <ListHeader>
                  <div className="grid grid-cols-12 gap-4">
                    <button
                      type="button"
                      className="col-span-6 flex items-center gap-2 text-left"
                      onClick={() => handleIssueSort("name")}
                    >
                      <span>Type</span>
                      {getSortIcon("name", issueSort)}
                    </button>
                    <button
                      type="button"
                      className="col-span-3 flex items-center gap-2 text-left"
                      onClick={() => handleIssueSort("tickets")}
                    >
                      <span>No of tickets</span>
                      {getSortIcon("tickets", issueSort)}
                    </button>
                    <button
                      type="button"
                      className="col-span-3 flex items-center gap-2 text-left"
                      onClick={() => handleIssueSort("time")}
                    >
                      <span>Total time</span>
                      {getSortIcon("time", issueSort)}
                    </button>
                  </div>
                </ListHeader>
                {sortedIssueTypes.map((issue, index) => (
                  <div key={index} className={listRowClass({ bordered: true })}>
                    <div className="grid grid-cols-12 gap-4 items-center">
                      <div className="col-span-6 text-sm text-foreground">{issue.name}</div>
                      <div className="col-span-3 text-sm text-foreground tabular-nums">{issue.tickets}</div>
                      <div className="col-span-3 text-sm text-foreground tabular-nums">{issue.time}</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
