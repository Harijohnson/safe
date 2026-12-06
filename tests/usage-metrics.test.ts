import { describe, expect, it } from "vitest"
import { serviceHealth, summarize } from "../lib/usage-metrics"
import type { UsageRecord } from "../lib/usage-types"

const usage = (overrides: Partial<UsageRecord> = {}): UsageRecord => ({ date: "2026-10-01", service: "search", region: "us-east-1", requests: 100, errors: 1, p95Ms: 100, costUsd: 5, ...overrides })

describe("usage metrics", () => {
  it("calculates error rate from total errors and requests", () => {
    expect(summarize([usage({ requests: 100, errors: 5 }), usage({ requests: 300, errors: 3 })]).errorRatePercent).toBe(2)
  })
  it("excludes negative cost from totals", () => {
    expect(summarize([usage({ costUsd: -5 }), usage({ costUsd: 8 })]).costUsd).toBe(8)
  })
  it("marks a service needing attention when error rate crosses threshold", () => {
    const result = serviceHealth([usage({ date: "2026-10-08", errors: 10 })], [usage()])
    expect(result[0].status).toBe("Needs attention")
  })
})
