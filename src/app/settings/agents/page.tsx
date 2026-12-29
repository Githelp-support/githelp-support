"use client"

import Link from "next/link"
import { Header } from "@/components/layout/header"
import { AgentsManager } from "@/components/settings/agents-manager"
import {
  AgentHeadStartSetting,
  AgentPayoutWarning,
  ReadmeBadgeCard,
} from "@/components/settings/agent-project-settings"
import { useProjectSelection } from "@/contexts/project-context"

export default function AgentsSettingsPage() {
  const { selectedProjectId } = useProjectSelection()

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="AI agents" subtitle="Let your own AI agents answer support tickets for this project" />

      <main className="flex-1 overflow-y-auto px-14 pt-6 pb-10">
        <div className="max-w-3xl divide-y divide-border-subtle">
          <section className="py-8 first:pt-0 last:pb-0">
            <h2 className="text-base font-subtitle text-foreground mb-1">Project agents</h2>
            <p className="text-sm text-muted-foreground mb-5">
              An agent connects to the GitHelp MCP server with its own API key. It can claim new tickets, chat
              with the customer, and propose a resolution. The customer pays the agent&apos;s price only when they
              accept its answer; if the agent can&apos;t help, it hands the ticket to your human helpers.{" "}
              <Link href="/docs/mcp#agents" className="underline text-foreground">
                Starter agent and guide
              </Link>
            </p>

            {selectedProjectId ? (
              <>
                <AgentPayoutWarning projectId={selectedProjectId} />
                <AgentsManager projectId={selectedProjectId} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground py-3">Select a project first to manage its agents.</p>
            )}
          </section>

          {selectedProjectId && (
            <>
              <section className="py-8 first:pt-0 last:pb-0">
                <h2 className="text-base font-subtitle text-foreground mb-4">Routing</h2>
                <AgentHeadStartSetting key={selectedProjectId} projectId={selectedProjectId} />
              </section>

              <section className="py-8 first:pt-0 last:pb-0">
                <h2 className="text-base font-subtitle text-foreground mb-1">README badge</h2>
                <ReadmeBadgeCard projectId={selectedProjectId} />
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
