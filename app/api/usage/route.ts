import { NextRequest, NextResponse } from "next/server"
import { comparePeriods, serviceHealth, summarize } from "@/lib/usage-metrics"
import { loadDataset } from "@/lib/usage-data"

export const dynamic = "force-dynamic"

function validDate(value: string | null) {
  return value === null || /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export async function GET(request: NextRequest) {
  try {
    const dataset = loadDataset()
    const params = request.nextUrl.searchParams
    const service = params.get("service") ?? "all"
    const from = params.get("from")
    const to = params.get("to")
    const search = params.get("search")?.trim() ?? ""
    const availableServices = [...new Set(dataset.records.map((record) => record.service))].sort()
    if (service !== "all" && !availableServices.includes(service)) return NextResponse.json({ error: `Unknown service filter: ${service}` }, { status: 400 })
    if (!validDate(from) || !validDate(to) || (from && to && from > to)) return NextResponse.json({ error: "from and to must be valid YYYY-MM-DD dates with from <= to" }, { status: 400 })
    const filtered = dataset.records.filter((record) => {
      const matchesService = service === "all" || record.service === service
      const matchesDate = (!from || record.date >= from) && (!to || record.date <= to)
      const haystack = `${record.service} ${record.region}`.toLowerCase()
      return matchesService && matchesDate && (!search || haystack.includes(search.toLowerCase()))
    })
    const dates = [...new Set(filtered.map((record) => record.date))].sort()
    const currentDates = new Set(dates.slice(-7))
    const previousDates = new Set(dates.slice(-14, -7))
    const current = filtered.filter((record) => currentDates.has(record.date))
    const previous = filtered.filter((record) => previousDates.has(record.date))
    return NextResponse.json({
      data: filtered,
      filters: { service, from: from ?? "", to: to ?? "", search },
      summary: summarize(filtered),
      trend: comparePeriods(current, previous),
      attention: serviceHealth(filtered, previous).filter((item) => item.status === "Needs attention"),
      services: serviceHealth(filtered, previous),
      meta: { availableServices, availableRegions: [...new Set(dataset.records.map((record) => record.region))].sort(), latestDataDate: dates.at(-1) ?? null, recordCount: filtered.length, warnings: dataset.diagnostics.warnings, diagnostics: dataset.diagnostics },
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load the usage dataset" }, { status: 500 })
  }
}
