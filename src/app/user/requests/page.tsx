"use client"

import { Header } from "@/components/layout/header"
import { MyRequests } from "@/components/unlisted/my-requests"

export default function UserRequestsPage() {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="Support requests" subtitle="Projects you asked for support that aren't run by their maintainers on GitHelp yet" />
      <main className="flex-1 overflow-y-auto px-14 pt-6 pb-10">
        <div className="max-w-7xl">
          <MyRequests />
        </div>
      </main>
    </div>
  )
}
