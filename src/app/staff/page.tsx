"use client"

import { Header } from "@/components/layout/header"
import { StaffConsole } from "@/components/staff/staff-console"

export default function StaffPage() {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="GitHelp staff" subtitle="Outreach to maintainers, independent helpers and unclaimed projects" />
      <main className="flex-1 overflow-y-auto px-14 pt-6 pb-10">
        <div className="max-w-7xl">
          <StaffConsole />
        </div>
      </main>
    </div>
  )
}
