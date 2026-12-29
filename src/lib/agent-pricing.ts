/**
 * How a project's AI agent charges: a fixed price per accepted answer, or the
 * tokens it reports (billing_mode "usage"), up to a maximum per ticket.
 * Mirrors backend `_shared/payments/agent-usage.ts`.
 */
export type AgentBillingMode = "per_answer" | "usage"

export interface AgentPricing {
  /** Per answer: the price (0 = free). By usage: the most one ticket can cost. */
  price_per_answer_smallest_unit: number
  billing_mode?: AgentBillingMode | null
  /** Cents per 1,000,000 tokens. */
  usage_input_rate?: number | null
  /** null = same as the input rate. */
  usage_cached_input_rate?: number | null
  usage_output_rate?: number | null
  usage_min_charge_smallest_unit?: number | null
}

/** tickets.agent_usage: the rates the ticket was claimed at and the tokens so far. */
export interface TicketAgentUsage {
  input_rate: number
  cached_input_rate: number
  output_rate: number
  min_charge: number
  input_tokens: number
  cached_input_tokens: number
  output_tokens: number
  reports: number
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`

/** A rate in dollars, with more decimals only when needed ($3.00, $0.075). */
export function formatTokenRate(centsPerMillion: number): string {
  return `$${(centsPerMillion / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
    useGrouping: false,
  })}`
}

export const isUsagePriced = (agent: AgentPricing): boolean => agent.billing_mode === "usage"

/** Short price: "Free", "$5.00 per accepted answer", "By token usage, at most $10.00". */
export function agentPriceLabel(agent: AgentPricing): string {
  if (isUsagePriced(agent)) return `By token usage, at most ${usd(agent.price_per_answer_smallest_unit)}`
  return agent.price_per_answer_smallest_unit > 0
    ? `${usd(agent.price_per_answer_smallest_unit)} per accepted answer`
    : "Free"
}

/** "$3.00 input, $0.30 cached input and $15.00 output per 1M tokens, $1.00 minimum"; null for per-answer pricing. */
export function agentUsageTerms(agent: AgentPricing): string | null {
  if (!isUsagePriced(agent)) return null
  const input = Number(agent.usage_input_rate ?? 0)
  const cached = agent.usage_cached_input_rate == null ? input : Number(agent.usage_cached_input_rate)
  return (
    `${formatTokenRate(input)} input, ${formatTokenRate(cached)} cached input and ` +
    `${formatTokenRate(Number(agent.usage_output_rate ?? 0))} output per 1M tokens, ` +
    `${usd(agent.usage_min_charge_smallest_unit ?? 0)} minimum`
  )
}

/** Total tokens on a ticket, e.g. "1,250,000 tokens". */
export function ticketTokensLabel(usage: TicketAgentUsage): string {
  const total = usage.input_tokens + usage.cached_input_tokens + usage.output_tokens
  return `${total.toLocaleString("en-US")} tokens`
}

// --- settings form -------------------------------------------------------------

/** Stripe can't charge less than $0.50, so an agent is free or charges at least that. */
export const MIN_PAID_PRICE_CENTS = 50

/** The form's text fields, in dollars. */
export interface AgentPricingForm {
  mode: AgentBillingMode
  /** Price per answer. */
  price: string
  /** Maximum per ticket (by usage). */
  max: string
  min: string
  input: string
  cached: string
  output: string
}

const EMPTY_FORM: AgentPricingForm = {
  mode: "per_answer",
  price: "",
  max: "10.00",
  min: "1.00",
  input: "",
  cached: "",
  output: "",
}

const dollars = (cents: number | null | undefined, fallback: string) => (cents == null ? fallback : (cents / 100).toFixed(2))
const rateDollars = (cents: number | null | undefined) => (cents == null ? "" : String(Number(cents) / 100))

export function agentPricingForm(agent?: AgentPricing): AgentPricingForm {
  if (!agent) return { ...EMPTY_FORM }
  const usage = isUsagePriced(agent)
  return {
    mode: usage ? "usage" : "per_answer",
    price: dollars(agent.price_per_answer_smallest_unit, ""),
    max: usage ? dollars(agent.price_per_answer_smallest_unit, EMPTY_FORM.max) : EMPTY_FORM.max,
    min: dollars(agent.usage_min_charge_smallest_unit, EMPTY_FORM.min),
    input: rateDollars(agent.usage_input_rate),
    cached: rateDollars(agent.usage_cached_input_rate),
    output: rateDollars(agent.usage_output_rate),
  }
}

function parsePrice(value: string): number | null {
  const v = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return null
  const cents = Math.round(Number(v) * 100)
  return cents > 0 && cents < MIN_PAID_PRICE_CENTS ? null : cents
}

/** Dollars per 1M tokens to cents; up to 6 decimals, the database keeps cents to 4. */
function parseRate(value: string): number | null {
  const v = value.trim()
  if (!/^\d+(\.\d{1,6})?$/.test(v)) return null
  return Math.round(Number(v) * 1_000_000) / 10_000
}

/** The form as API fields, or the message to show. */
export function parseAgentPricing(form: AgentPricingForm): { fields: AgentPricing } | { error: string } {
  if (form.mode === "per_answer") {
    const price = parsePrice(form.price || "0")
    if (price === null) return { error: "Enter a price in USD of at least 0.50, e.g. 5 or 4.99 (0 for free)" }
    return { fields: { billing_mode: "per_answer", price_per_answer_smallest_unit: price } }
  }
  const input = parseRate(form.input)
  const output = parseRate(form.output)
  if (input === null || output === null) return { error: "Enter the input and output rates in USD per 1M tokens, e.g. 3 and 15" }
  if (input + output <= 0) return { error: "At least one token rate must be above 0" }
  const cached = form.cached.trim() ? parseRate(form.cached) : null
  if (form.cached.trim() && cached === null) return { error: "Enter the cached input rate in USD per 1M tokens, or leave it empty" }
  const min = parsePrice(form.min)
  if (!min) return { error: "Enter a minimum charge of at least 0.50" }
  const max = parsePrice(form.max)
  if (!max || max < min) return { error: "The maximum per ticket must be at least the minimum charge" }
  return {
    fields: {
      billing_mode: "usage",
      price_per_answer_smallest_unit: max,
      usage_input_rate: input,
      usage_cached_input_rate: cached,
      usage_output_rate: output,
      usage_min_charge_smallest_unit: min,
    },
  }
}

/** Only the pricing fields that differ from the agent's current ones. */
export function changedPricing(fields: AgentPricing, agent: AgentPricing): Partial<AgentPricing> {
  const current: AgentPricing = { ...agent, billing_mode: agent.billing_mode ?? "per_answer" }
  return Object.fromEntries(
    Object.entries(fields).filter(([key, value]) => {
      const now = current[key as keyof AgentPricing] ?? null
      return typeof value === "number" ? Number(now ?? NaN) !== value : now !== value
    }),
  ) as Partial<AgentPricing>
}
