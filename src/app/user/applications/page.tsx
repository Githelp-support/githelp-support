"use client"

import { Header } from "@/components/layout/header"
import { MyApplications } from "@/components/unlisted/my-applications"

export default function UserApplicationsPage() {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="Helper applications" subtitle="Projects you offered to help on before their maintainers joined GitHelp" />
      <main className="flex-1 overflow-y-auto px-14 pt-6 pb-10">
        <div className="max-w-7xl">
          <MyApplications />
        </div>
      </main>
    </div>
  )
}
