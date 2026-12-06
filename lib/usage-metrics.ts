import type { ServiceHealth, Trend, UsageRecord, UsageSummary } from "./usage-types"

export const ATTENTION_THRESHOLDS = {
  errorRateIncreasePercent: 25,
  p95IncreasePercent: 20,
  requestDeclinePercent: -20,
} as const

export function summarize(records: UsageRecord[]): UsageSummary {
  const totalRequests = records.reduce((sum, record) => sum + record.requests, 0)
  const totalErrors = records.reduce((sum, record) => sum + record.errors, 0)
  const p95Values = records.flatMap((record) => (record.p95Ms === null ? [] : [record.p95Ms]))
  return {
    totalRequests,
    errorRatePercent: totalRequests ? (totalErrors / totalRequests) * 100 : 0,
    averageP95Ms: p95Values.length ? p95Values.reduce((sum, value) => sum + value, 0) / p95Values.length : null,
    costUsd: records.reduce((sum, record) => sum + (record.costUsd >= 0 ? record.costUsd : 0), 0),
  }
}

function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null
  return ((current - previous) / previous) * 100
}

export function comparePeriods(current: UsageRecord[], previous: UsageRecord[]): Trend {
  const currentSummary = summarize(current)
  const previousSummary = summarize(previous)
  return {
    currentLabel: "Latest 7 days",
    previousLabel: "Previous 7 days",
    requestChangePercent: percentChange(currentSummary.totalRequests, previousSummary.totalRequests),
    errorRateChangePercent: percentChange(currentSummary.errorRatePercent, previousSummary.errorRatePercent),
    averageP95ChangePercent:
      currentSummary.averageP95Ms !== null && previousSummary.averageP95Ms !== null
        ? percentChange(currentSummary.averageP95Ms, previousSummary.averageP95Ms)
        : null,
  }
}

export function serviceHealth(records: UsageRecord[], previousRecords: UsageRecord[]): ServiceHealth[] {
  const services = [...new Set(records.map((record) => record.service))].sort()
  return services.map((service) => {
    const current = records.filter((record) => record.service === service)
    const previous = previousRecords.filter((record) => record.service === service)
    const summary = summarize(current)
    const prior = summarize(previous)
    const requestChangePercent = percentChange(summary.totalRequests, prior.totalRequests)
    const errorChange = percentChange(summary.errorRatePercent, prior.errorRatePercent)
    const latencyChange = summary.averageP95Ms !== null && prior.averageP95Ms !== null ? percentChange(summary.averageP95Ms, prior.averageP95Ms) : null
    const reasons = [
      errorChange !== null && errorChange >= ATTENTION_THRESHOLDS.errorRateIncreasePercent ? `error rate up ${errorChange.toFixed(0)}%` : null,
      latencyChange !== null && latencyChange >= ATTENTION_THRESHOLDS.p95IncreasePercent ? `average p95 up ${latencyChange.toFixed(0)}%` : null,
      requestChangePercent !== null && requestChangePercent <= ATTENTION_THRESHOLDS.requestDeclinePercent ? `requests down ${Math.abs(requestChangePercent).toFixed(0)}%` : null,
    ].filter((reason): reason is string => Boolean(reason))
    return { ...summary, service, requestChangePercent, status: reasons.length ? "Needs attention" : "Healthy", reasons }
  })
}
