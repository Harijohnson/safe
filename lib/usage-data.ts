import { readFileSync } from "node:fs"
import path from "node:path"
import { rawUsageSchema, isValidCalendarDate, type RawUsageRecord } from "./usage-schema"
import type { Diagnostics, UsageRecord } from "./usage-types"

export type Dataset = { records: UsageRecord[]; diagnostics: Diagnostics }

export function normalizeService(value: string) {
  return value.trim().toLowerCase()
}

export function normalizeRecords(input: unknown[]): Dataset {
  const diagnostics: Diagnostics = { warnings: [], droppedRows: 0, deduplicatedRows: 0, invalidValues: [], conflicts: [], anomalousCosts: 0 }
  const records: UsageRecord[] = []
  const byKey = new Map<string, UsageRecord>()
  let missingP95 = 0
  input.forEach((value, index) => {
    const parsed = rawUsageSchema.safeParse(value)
    if (!parsed.success || !isValidCalendarDate(parsed.success ? parsed.data.date : String((value as { date?: unknown })?.date ?? ""))) {
      diagnostics.droppedRows += 1
      diagnostics.invalidValues.push(`Row ${index + 1} is invalid`)
      return
    }
    const raw: RawUsageRecord = parsed.data
    const record: UsageRecord = { date: raw.date, service: normalizeService(raw.service), region: raw.region.trim(), requests: raw.requests, errors: raw.errors, p95Ms: raw.p95_ms ?? null, costUsd: raw.cost_usd }
    if (record.p95Ms === null) missingP95 += 1
    if (record.costUsd < 0) {
      diagnostics.anomalousCosts += 1
      diagnostics.warnings.push(`${record.service} on ${record.date} has a negative cost and is excluded from totals`)
    }
    const key = `${record.date}|${record.service}|${record.region}`
    const previous = byKey.get(key)
    if (previous) {
      if (JSON.stringify(previous) === JSON.stringify(record)) diagnostics.deduplicatedRows += 1
      else {
        diagnostics.conflicts.push(`Conflicting records for ${record.service} on ${record.date} in ${record.region}`)
        diagnostics.warnings.push(diagnostics.conflicts.at(-1)!)
      }
      return
    }
    byKey.set(key, record)
    records.push(record)
  })
  if (diagnostics.deduplicatedRows) diagnostics.warnings.push(`${diagnostics.deduplicatedRows} identical duplicate record was deduplicated`)
  if (missingP95) diagnostics.warnings.push(`${missingP95} record${missingP95 === 1 ? "" : "s"} have unavailable p95 latency`)
  return { records, diagnostics }
}

export function loadDataset(): Dataset {
  const raw = JSON.parse(readFileSync(path.join(process.cwd(), "data", "service-usage.json"), "utf8")) as unknown[]
  return normalizeRecords(raw)
}
