"use client"

import { useState } from "react"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { ListSkeleton } from "@/components/ui/skeleton"
import { TabSelector, type TabOption } from "@/components/ui/tab-selector"
import { isNotStaffError, useStaffOverview } from "@/hooks/useStaff"
import { OutreachQueue } from "@/components/staff/outreach-queue"
import { HelperApplications } from "@/components/staff/helper-applications"
import { UnclaimedProjects } from "@/components/staff/unclaimed-projects"
import { PlatformSettingsForm } from "@/components/staff/platform-settings-form"

type Tab = "outreach" | "applications" | "unclaimed" | "settings"

/** GitHelp staff console; everyone else sees "Staff only". */
export function StaffConsole() {
  const { data: overview, isLoading, error, refetch } = useStaffOverview()
  const [tab, setTab] = useState<Tab>("outreach")

  if (isLoading) return <ListSkeleton />
  if (error && !isNotStaffError(error)) {
    return (
      <ErrorState
        description={error instanceof Error ? error.message : "Could not check your access."}
        onRetry={() => void refetch()}
      />
    )
  }
  if (error || !overview) {
    return (
      <EmptyState
        icon="fi-rr-lock"
        title="Staff only"
        description="This area is for GitHelp staff."
        data-testid="staff-denied"
      />
    )
  }

  const tabs: TabOption<Tab>[] = [
    { value: "outreach", label: `Outreach (${overview.pending_outreach})` },
    { value: "applications", label: `Helper applications (${overview.pending_applications})` },
    { value: "unclaimed", label: `Unclaimed projects (${overview.unclaimed_projects})` },
    { value: "settings", label: "Settings" },
  ]

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <TabSelector options={tabs} value={tab} onChange={setTab} className="whitespace-nowrap" />
      </div>
      {tab === "outreach" && <OutreachQueue />}
      {tab === "applications" && <HelperApplications />}
      {tab === "unclaimed" && <UnclaimedProjects />}
      {tab === "settings" && <PlatformSettingsForm />}
    </div>
  )
}
