"use client"

import { useId } from "react"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/ui/form-field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatUsd } from "@/hooks/useApiAccess"
import { type AgentBillingMode, type AgentPricingForm, parseAgentPricing } from "@/lib/agent-pricing"

/** Roughly what the project receives per charge after Stripe's card fee (2.9% + $0.30). */
export function netAfterStripeFees(cents: number): number {
  if (cents <= 0) return 0
  return Math.max(0, cents - Math.round(cents * 0.029) - 30)
}

const MODES: Array<{ value: AgentBillingMode; title: string; text: string }> = [
  { value: "per_answer", title: "Per answer", text: "One fixed price for each accepted answer." },
  { value: "usage", title: "By token usage", text: "The tokens your agent reports, up to a maximum per ticket." },
]

/** How an AI agent charges: per accepted answer, or by the tokens it reports. */
export function AgentPricingFields({
  form,
  onChange,
}: {
  form: AgentPricingForm
  onChange: (form: AgentPricingForm) => void
}) {
  const id = useId()
  const field = (key: Exclude<keyof AgentPricingForm, "mode">, label: string, placeholder?: string) => (
    <FormField label={label} id={`${id}-${key}`}>
      <Input
        id={`${id}-${key}`}
        value={form[key]}
        placeholder={placeholder}
        inputMode="decimal"
        onChange={(e) => onChange({ ...form, [key]: e.target.value })}
      />
    </FormField>
  )
  const parsed = parseAgentPricing(form)
  const net = (cents: number) => formatUsd(netAfterStripeFees(cents))

  return (
    <fieldset className="space-y-5">
      <legend className="text-ui font-semibold text-foreground mb-2">How customers pay (USD)</legend>
      <RadioGroup
        value={form.mode}
        onValueChange={(mode) => onChange({ ...form, mode: mode as AgentBillingMode })}
        aria-label="How customers pay"
        className="grid-cols-1 sm:grid-cols-2"
      >
        {MODES.map((m) => (
          <label
            key={m.value}
            className="flex items-start gap-2 rounded-md border border-border-control p-3 cursor-pointer transition-colors duration-fast ease-out hover:bg-surface-hover has-[[data-state=checked]]:border-brand-primary has-[[data-state=checked]]:bg-brand-primary/5"
          >
            <RadioGroupItem value={m.value} className="mt-0.5" />
            <span>
              <span className="block text-sm text-foreground">{m.title}</span>
              <span className="block text-xs text-muted-foreground">{m.text}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
      {form.mode === "per_answer" ? (
        <div className="max-w-xs">
          {field("price", "Price per accepted answer", "0 = free")}
          {"fields" in parsed && parsed.fields.price_per_answer_smallest_unit > 0 && (
            <p className="text-xs text-muted-foreground mt-1">
              You receive ≈ {net(parsed.fields.price_per_answer_smallest_unit)} per answer after Stripe fees.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {field("input", "Input, per 1M tokens", "3.00")}
            {field("cached", "Cached input, per 1M tokens", "Same as input")}
            {field("output", "Output, per 1M tokens", "15.00")}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {field("min", "Minimum charge")}
            {field("max", "Maximum per ticket")}
          </div>
          <p className="text-xs text-muted-foreground">
            The maximum is held on the customer&apos;s card; they pay the reported usage when they accept, and nothing if
            they don&apos;t. Usage above the maximum is on you, so set rates that cover your model costs and Stripe&apos;s
            fee
            {"fields" in parsed
              ? ` (≈ ${net(parsed.fields.usage_min_charge_smallest_unit ?? 0)} of the minimum reaches you).`
              : "."}{" "}
            Your agent has to report its tokens with report_usage; the starter agent does this for you.
          </p>
        </>
      )}
    </fieldset>
  )
}
