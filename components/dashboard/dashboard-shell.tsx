"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, RefreshCw } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { UsageChart } from "./usage-chart"

type ApiResponse = {
  data: { date: string; service: string; region: string; requests: number; errors: number; p95Ms: number | null; costUsd: number }[]
  summary: { totalRequests: number; errorRatePercent: number; averageP95Ms: number | null; costUsd: number }
  trend: { requestChangePercent: number | null }
  attention: { service: string; reasons: string[] }[]
  services: { service: string; totalRequests: number; errorRatePercent: number; averageP95Ms: number | null; requestChangePercent: number | null; status: string }[]
  meta: { availableServices: string[]; latestDataDate: string | null; recordCount: number; warnings: string[] }
}

const number = new Intl.NumberFormat("en-US")
const percent = (value: number | null) => value === null ? "N/A" : `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`

export function DashboardShell() {
  const [service, setService] = useState("all")
  const [search, setSearch] = useState("")
  const [result, setResult] = useState<ApiResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/usage?service=${encodeURIComponent(service)}&search=${encodeURIComponent(search)}`, { signal: controller.signal })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); return body as ApiResponse })
      .then((body) => { setResult(body); setError(null) })
      .catch((cause: Error) => { if (cause.name !== "AbortError") setError(cause.message) })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [service, search])

  const trendData = useMemo(() => { if (!result) return []; const byDate = new Map<string, number>(); result.data.forEach((record) => byDate.set(record.date, (byDate.get(record.date) ?? 0) + record.requests)); return [...byDate.entries()].map(([date, requests]) => ({ date, requests })) }, [result])
  if (loading && !result) return <main className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10"><Skeleton className="h-24 w-full" /><div className="grid gap-4 md:grid-cols-4">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-32" />)}</div><Skeleton className="h-80 w-full" /></main>
  if (error && !result) return <main className="mx-auto max-w-2xl px-6 py-16"><Alert variant="destructive"><AlertTriangle /><AlertTitle>Could not load the dashboard</AlertTitle><AlertDescription>{error} <Button className="mt-4" variant="outline" onClick={() => location.reload()}><RefreshCw data-icon="inline-start" />Retry</Button></AlertDescription></Alert></main>
  if (!result) return null

  return <main className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10">
    <header className="flex flex-col gap-3 border-b pb-8 md:flex-row md:items-end md:justify-between"><div className="flex flex-col gap-2"><p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">Operations / Daily brief</p><h1 className="text-3xl font-semibold tracking-tight">Service Usage Overview</h1><p className="max-w-2xl text-muted-foreground">A focused view of request volume, reliability, and latency so the team can decide where to investigate first.</p></div><div className="text-sm text-muted-foreground md:text-right"><p>Data through</p><p className="font-mono text-foreground">{result.meta.latestDataDate ?? "No data"}</p></div></header>
    <section aria-label="Dashboard filters" className="flex flex-col gap-4 rounded-lg border bg-card p-4 md:flex-row md:items-end"><div className="flex flex-col gap-2"><Label htmlFor="service">Service</Label><Select value={service} onValueChange={(value) => setService(value ?? "all")}><SelectTrigger id="service" className="w-full min-w-52 border-input px-3"><SelectValue placeholder="All services" /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="all">All services</SelectItem>{result.meta.availableServices.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectGroup></SelectContent></Select></div><div className="flex flex-1 flex-col gap-2"><Label htmlFor="search">Search service or region</Label><Input id="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="e.g. ap-south-1" /></div><Button variant="outline" onClick={() => { setService("all"); setSearch("") }}>Clear filters</Button></section>
    <section aria-label="Summary metrics" className="grid gap-4 md:grid-cols-4"><MetricCard label="Total requests" value={number.format(result.summary.totalRequests)} detail={`${result.meta.recordCount} records`} /><MetricCard label="Error rate" value={`${result.summary.errorRatePercent.toFixed(2)}%`} detail="Errors / requests" /><MetricCard label="Average p95" value={result.summary.averageP95Ms === null ? "N/A" : `${Math.round(result.summary.averageP95Ms)} ms`} detail="Average of available daily p95" /><MetricCard label="Recent requests" value={percent(result.trend.requestChangePercent)} detail="Latest 7 days vs prior 7" trend={result.trend.requestChangePercent} /></section>
    <Alert variant={result.attention.length ? "destructive" : "default"}><div>{result.attention.length ? <AlertTriangle /> : <CheckCircle2 />}</div><AlertTitle>{result.attention.length ? `${result.attention.length} service${result.attention.length === 1 ? "" : "s"} need attention` : "No threshold crossed"}</AlertTitle><AlertDescription>{result.attention.length ? result.attention.map((item) => <span key={item.service} className="mr-3 inline-block"><strong>{item.service}</strong>: {item.reasons.join(", ")}</span>) : "Current request, error-rate, latency, and trend signals are within the configured thresholds."}</AlertDescription></Alert>
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]"><Card><CardHeader><CardTitle>Request trend</CardTitle><CardDescription>Daily requests for the current filter. Hover the chart for exact values.</CardDescription></CardHeader><CardContent>{trendData.length ? <UsageChart data={trendData} /> : <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">No records match this filter.</div>}</CardContent></Card><Card><CardHeader><CardTitle>Data quality notes</CardTitle><CardDescription>Diagnostics from the server-side normalization step.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3 text-sm">{result.meta.warnings.length ? result.meta.warnings.map((warning) => <p key={warning} className="text-muted-foreground">{warning}</p>) : <p className="text-muted-foreground">No warnings.</p>}<Separator /><p className="text-xs text-muted-foreground">Average p95 is an approximation; true percentiles require raw latency samples.</p></CardContent></Card></div>
    <Card><CardHeader><CardTitle>Service comparison</CardTitle><CardDescription>Sorted service-level signals for the selected filter.</CardDescription></CardHeader><CardContent className="p-0"><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Service</TableHead><TableHead>Requests</TableHead><TableHead>Error rate</TableHead><TableHead>Avg p95</TableHead><TableHead>Recent change</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{result.services.map((item) => <TableRow key={item.service}><TableCell className="font-medium">{item.service}</TableCell><TableCell className="font-mono">{number.format(item.totalRequests)}</TableCell><TableCell>{item.errorRatePercent.toFixed(2)}%</TableCell><TableCell>{item.averageP95Ms === null ? "N/A" : `${Math.round(item.averageP95Ms)} ms`}</TableCell><TableCell>{item.requestChangePercent === null ? "N/A" : <span className="inline-flex items-center gap-1">{item.requestChangePercent < 0 ? <ArrowDownRight /> : <ArrowUpRight />}{percent(item.requestChangePercent)}</span>}</TableCell><TableCell><Badge variant={item.status === "Healthy" ? "secondary" : "destructive"}>{item.status}</Badge></TableCell></TableRow>)}</TableBody></Table></div></CardContent></Card>
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs text-muted-foreground"><span>Showing {result.meta.recordCount} normalized records</span><span>Thresholds: error rate +25%, p95 +20%, requests −20%</span></footer>
  </main>
}

function MetricCard({ label, value, detail, trend }: { label: string; value: string; detail: string; trend?: number | null }) {
  return <Card><CardHeader className="pb-2"><CardDescription>{label}</CardDescription><CardTitle className="text-2xl tabular-nums">{value}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">{trend !== undefined && trend !== null ? trend >= 0 ? <ArrowUpRight className="mr-1 inline" /> : <ArrowDownRight className="mr-1 inline" /> : null}{detail}</CardContent></Card>
}
