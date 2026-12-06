export type UsageRecord = {
  date: string
  service: string
  region: string
  requests: number
  errors: number
  p95Ms: number | null
  costUsd: number
}

export type Diagnostics = {
  warnings: string[]
  droppedRows: number
  deduplicatedRows: number
  invalidValues: string[]
  conflicts: string[]
  anomalousCosts: number
}

export type UsageSummary = {
  totalRequests: number
  errorRatePercent: number
  averageP95Ms: number | null
  costUsd: number
}

export type Trend = {
  currentLabel: string
  previousLabel: string
  requestChangePercent: number | null
  errorRateChangePercent: number | null
  averageP95ChangePercent: number | null
}

export type ServiceHealth = UsageSummary & {
  service: string
  requestChangePercent: number | null
  status: "Healthy" | "Needs attention"
  reasons: string[]
}
