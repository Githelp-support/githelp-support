"use client"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { ILLUSTRATIVE_BUTTON_TOOLTIP } from "@/lib/constants"
import { type AgentPricing, agentUsageTerms, isUsagePriced } from "@/lib/agent-pricing"
import { formatDuration } from "@/lib/format"
import { RATES_NOT_CONFIGURED, type TicketRates } from "@/lib/ticket-pricing"

interface RatesAndDetailsContentProps {
  projectName: string
  /** Project offers support for free (see isFreeSupport in lib/ticket-pricing). */
  isFree: boolean
  /** Formatted rates from formatTicketRates (lib/ticket-pricing); `null` while the project has none. */
  rates: TicketRates | null
  /** From useProjectAverageResponseTime; `null` when no ticket has had a response yet. */
  avgResponseSeconds: number | null | undefined
  avgResponseLoading: boolean
  /** The project's enabled AI agents (get_project_public_agents); hidden when empty. */
  agents?: Array<AgentPricing & { id: string; name: string; description: string | null }>
}

function formatAgentPrice(agent: AgentPricing): string {
  const cents = agent.price_per_answer_smallest_unit
  if (cents <= 0) return "Free"
  return `${isUsagePriced(agent) ? "Up to " : ""}${(cents / 100).toFixed(2)} USD`
}

/**
 * "Rates and details" tab content — shared between the public /support page
 * tabs and the user-portal /support/rates route.
 */
export function RatesAndDetailsContent({
  projectName,
  isFree,
  rates,
  avgResponseSeconds,
  avgResponseLoading,
  agents = [],
}: RatesAndDetailsContentProps) {
  return (
    <div className="space-y-12">
      {/* Rates section */}
      <div>
        <h2 className="text-xl font-book text-text-secondary mb-8">{projectName}&apos;s rates</h2>

        {isFree && (
          <p className="text-sm text-text-secondary mb-6">
            {projectName} offers support for free - no payment method needed.
          </p>
        )}

        {/* Pricing cards */}
        {rates == null ? (
          <div className="bg-card rounded-lg p-6 shadow-none border border-border-subtle mb-12">
            <h3 className="text-sm font-semibold text-text-secondary mb-2">{RATES_NOT_CONFIGURED}</h3>
            <p className="text-sm text-text-tertiary">
              {projectName} hasn&apos;t set its support rates yet. You won&apos;t see prices here until they do.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-y-6 gap-x-4 mb-12">
          {/* Ticket start price */}
          <div className="rounded-lg overflow-hidden border border-border-subtle shadow-none flex flex-col">
            <div className="bg-gradient-to-br from-[#c5b0ef] to-[#b8a0e8] px-6 py-4 text-center">
              <div className="text-lg font-semibold text-support-header tabular-nums">{rates.startPrice} USD</div>
            </div>
            <div className="bg-background p-6 flex-1">
              <h3 className="text-sm font-semibold text-text-secondary mb-2">Ticket start price</h3>
              <p className="text-sm text-text-tertiary">
                Price for starting the support. You will of course not pay anything if your ticket isn&apos;t picked up.
              </p>
            </div>
          </div>

          {/* First 60 minutes */}
          <div className="rounded-lg overflow-hidden border border-border-subtle shadow-none flex flex-col">
            <div className="bg-gradient-to-br from-[#e7e5fd] to-[#d8d4f7] px-6 py-4 text-center">
              <div className="text-lg font-semibold text-support-header tabular-nums">{rates.first60Price} USD/min</div>
            </div>
            <div className="bg-background p-6 flex-1">
              <h3 className="text-sm font-semibold text-text-secondary mb-2">First 60 minutes</h3>
              <p className="text-sm text-text-tertiary">
                This is the price per minute for the first 60 minutes. Most issues are solved within that time.
              </p>
            </div>
          </div>

          {/* After 60 minutes */}
          <div className="rounded-lg overflow-hidden border border-border-subtle shadow-none flex flex-col">
            <div className="bg-gradient-to-br from-[#f9f7ff] to-[#f0ecff] px-6 py-4 text-center">
              <div className="text-lg font-semibold text-support-header tabular-nums">{rates.after60Price} USD/min</div>
            </div>
            <div className="bg-background p-6 flex-1">
              <h3 className="text-sm font-semibold text-text-secondary mb-2">After 60 minutes</h3>
              <p className="text-sm text-text-tertiary">
                If the support is lengthy, the price drops to {rates.after60Price} USD per minute after the first hour.
              </p>
            </div>
          </div>
        </div>
        )}

        {agents.length > 0 && (
          <div className="mb-12" data-testid="ai-agent-rates">
            <h3 className="text-base font-subtitle text-text-secondary mb-4">AI agent answers</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-4">
              {agents.map((agent) => (
                <div key={agent.id} className="bg-card rounded-lg p-6 shadow-none border border-border-subtle">
                  <Icon name="fi-rr-robot" size={5} className="text-text-secondary mb-2" />
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <h4 className="text-sm font-semibold text-text-secondary">{agent.name}</h4>
                    <span className="text-lg font-semibold text-support-header whitespace-nowrap tabular-nums">
                      {formatAgentPrice(agent)}
                    </span>
                  </div>
                  {agent.description && <p className="text-sm text-text-tertiary mb-2">{agent.description}</p>}
                  <p className="text-sm text-text-tertiary">
                    {isUsagePriced(agent)
                      ? `Priced by the tokens it uses: ${agentUsageTerms(agent)}. You only pay if you accept its answer. If it can't help, the ticket goes to a human helper.`
                      : agent.price_per_answer_smallest_unit > 0
                      ? "Per accepted answer - you only pay if you accept it. If it can't help, the ticket goes to a human helper."
                      : "Free AI answers. If it can't help, the ticket goes to a human helper."}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Info cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-4 mb-8">
          {/* Average response time */}
          <div className="bg-card rounded-lg p-6 shadow-none border border-border-subtle">
            <Icon name="fi-rr-clock" size={5} className="text-text-secondary mb-2" />
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-sm font-semibold text-text-secondary">Average response time</h3>
              <span title="Average time from a ticket being created until a helper claims it or replies, whichever comes first.">
                <Icon name="fi-rr-interrogation" className="text-text-tertiary" />
              </span>
            </div>
            <p className="text-lg font-semibold text-support-header">
              {avgResponseLoading
                ? "…"
                : avgResponseSeconds == null
                  ? "~"
                  : formatDuration(avgResponseSeconds)}
            </p>
          </div>

          {/* Core team support */}
          <div className="bg-card rounded-lg p-6 shadow-none border border-border-subtle">
            <Icon name="fi-rr-target" size={5} className="text-text-secondary mb-2" />
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-sm font-semibold text-text-secondary">Core team support</h3>
              <Icon name="fi-rr-interrogation" className="text-text-tertiary" />
            </div>
            <p className="text-lg font-semibold text-support-header">Yes</p>
          </div>
        </div>

        {/* Get an SLA button */}
        <div className="flex items-start gap-2">
          <Button
            title={ILLUSTRATIVE_BUTTON_TOOLTIP}
            variant="outline"
            className="border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-brand-foreground cursor-pointer bg-transparent"
          >
            Get an SLA
          </Button>
          <Icon name="fi-rr-interrogation" className="text-text-tertiary" />
        </div>
      </div>
    </div>
  )
}
