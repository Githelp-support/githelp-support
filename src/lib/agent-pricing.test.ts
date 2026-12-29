import { describe, expect, it } from "vitest"
import {
  agentPriceLabel,
  agentPricingForm,
  agentUsageTerms,
  changedPricing,
  formatTokenRate,
  parseAgentPricing,
  type AgentPricing,
} from "./agent-pricing"

const usageAgent: AgentPricing = {
  billing_mode: "usage",
  price_per_answer_smallest_unit: 1000,
  usage_input_rate: 300,
  usage_cached_input_rate: null,
  usage_output_rate: 1500,
  usage_min_charge_smallest_unit: 100,
}

describe("agent pricing", () => {
  it("describes prices", () => {
    expect(agentPriceLabel({ price_per_answer_smallest_unit: 0 })).toBe("Free")
    expect(agentPriceLabel({ price_per_answer_smallest_unit: 500 })).toBe("$5.00 per accepted answer")
    expect(agentPriceLabel(usageAgent)).toBe("By token usage, at most $10.00")
    expect(agentUsageTerms(usageAgent)).toBe(
      "$3.00 input, $3.00 cached input and $15.00 output per 1M tokens, $1.00 minimum",
    )
    expect(agentUsageTerms({ price_per_answer_smallest_unit: 500 })).toBeNull()
    expect(formatTokenRate(7.5)).toBe("$0.075")
  })

  it("round-trips an agent through the form without changes", () => {
    const parsed = parseAgentPricing(agentPricingForm(usageAgent))
    expect(parsed).toEqual({ fields: usageAgent })
    expect(changedPricing(usageAgent, usageAgent)).toEqual({})
    expect(changedPricing({ billing_mode: "per_answer", price_per_answer_smallest_unit: 500 }, { price_per_answer_smallest_unit: 500 })).toEqual({})
  })

  it("sends only what changed", () => {
    expect(changedPricing({ ...usageAgent, usage_cached_input_rate: 30 }, usageAgent)).toEqual({ usage_cached_input_rate: 30 })
    expect(changedPricing({ billing_mode: "per_answer", price_per_answer_smallest_unit: 1000 }, usageAgent)).toEqual({
      billing_mode: "per_answer",
    })
  })

  it("rejects incomplete or contradictory settings", () => {
    const form = agentPricingForm(usageAgent)
    for (const bad of [
      { input: "" },
      { output: "abc" },
      { input: "0", output: "0" },
      { cached: "-1" },
      { min: "0.10" },
      { min: "0" },
      { max: "0.50" },
    ]) {
      expect(parseAgentPricing({ ...form, ...bad })).toHaveProperty("error")
    }
    expect(parseAgentPricing({ ...agentPricingForm(), price: "0.20" })).toHaveProperty("error")
    expect(parseAgentPricing({ ...agentPricingForm(), price: "" })).toEqual({
      fields: { billing_mode: "per_answer", price_per_answer_smallest_unit: 0 },
    })
  })
})
