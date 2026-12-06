import { z } from "zod"

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")

export const rawUsageSchema = z.object({
  date: dateSchema,
  service: z.string(),
  region: z.string(),
  requests: z.number().finite().nonnegative(),
  errors: z.number().finite().nonnegative(),
  p95_ms: z.number().finite().nonnegative().nullable().optional(),
  cost_usd: z.number().finite(),
})

export type RawUsageRecord = z.infer<typeof rawUsageSchema>

export function isValidCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}
