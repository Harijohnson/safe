import { describe, expect, it } from "vitest"
import { normalizeRecords, normalizeService } from "../lib/usage-data"

const record = (overrides = {}) => ({ date: "2026-10-01", service: "Payments-API", region: " ap-south-1 ", requests: 10, errors: 1, p95_ms: 100, cost_usd: 2, ...overrides })

describe("usage normalization", () => {
  it("normalizes service names and preserves missing p95", () => {
    expect(normalizeService(" Payments-API ")).toBe("payments-api")
    expect(normalizeRecords([record({ p95_ms: undefined })]).records[0].p95Ms).toBeNull()
  })
  it("deduplicates identical logical records", () => {
    const result = normalizeRecords([record(), record()])
    expect(result.records).toHaveLength(1)
    expect(result.diagnostics.deduplicatedRows).toBe(1)
  })
  it("reports conflicts after normalization", () => {
    const result = normalizeRecords([record(), record({ service: "payments-api", requests: 11 })])
    expect(result.diagnostics.conflicts).toHaveLength(1)
  })
  it("reports but excludes negative costs in summaries", () => {
    const result = normalizeRecords([record({ cost_usd: -4 })])
    expect(result.diagnostics.anomalousCosts).toBe(1)
  })
})
