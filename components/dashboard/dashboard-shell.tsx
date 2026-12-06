"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  Search,
} from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ServiceSignalsChart } from "./service-signals-chart"
import { UsageChart } from "./usage-chart"

type ServiceHealth = {
  service: string
  totalRequests: number
  errorRatePercent: number
  averageP95Ms: number | null
  requestChangePercent: number | null
  costUsd: number
  status: "Healthy" | "Needs attention"
  reasons: string[]
}

type ApiResponse = {
  data: {
    date: string
    service: string
    region: string
    requests: number
    errors: number
    p95Ms: number | null
    costUsd: number
  }[]
  summary: {
    totalRequests: number
    errorRatePercent: number
    averageP95Ms: number | null
    costUsd: number
  }
  trend: {
    requestChangePercent: number | null
    errorRateChangePercent: number | null
    averageP95ChangePercent: number | null
    currentLabel: string
  }
  attention: ServiceHealth[]
  services: ServiceHealth[]
  meta: {
    availableServices: string[]
    latestDataDate: string | null
    recordCount: number
    warnings: string[]
  }
}

const number = new Intl.NumberFormat("en-US")
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
})
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})

function formatPercent(value: number | null) {
  return value === null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`
}

function formatDate(value: string | null) {
  if (!value) return "No data"
  return dateFormatter.format(new Date(`${value}T00:00:00Z`))
}

function getServiceSignal(item: ServiceHealth) {
  if (item.status === "Needs attention" && item.reasons.length) {
    return item.reasons.join(" · ")
  }

  const latency = item.averageP95Ms === null ? "p95 unavailable" : `p95 ${Math.round(item.averageP95Ms)} ms`
  const change = item.requestChangePercent === null ? "volume change unavailable" : `${formatPercent(item.requestChangePercent)} volume`
  return `${latency} · ${change}`
}

export function DashboardShell() {
  const [service, setService] = useState("all")
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [result, setResult] = useState<ApiResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => window.clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    const controller = new AbortController()

    fetch(
      `/api/usage?service=${encodeURIComponent(service)}&search=${encodeURIComponent(search)}`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        const body = await response.json()
        if (!response.ok) throw new Error(body.error)
        return body as ApiResponse
      })
      .then((body) => {
        setResult(body)
        setError(null)
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return
        setError(cause instanceof Error ? cause.message : "Unable to load usage data")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [service, search, refreshKey])

  const trendData = useMemo(() => {
    if (!result) return []
    const byDate = new Map<string, number>()
    result.data.forEach((record) => {
      byDate.set(record.date, (byDate.get(record.date) ?? 0) + record.requests)
    })
    return [...byDate.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, requests]) => ({ date, requests }))
  }, [result])

  const hasFilters = service !== "all" || searchInput.length > 0
  const refresh = () => {
    setLoading(true)
    setRefreshKey((value) => value + 1)
  }

  if (loading && !result) return <DashboardSkeleton />

  if (error && !result) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Could not load the dashboard</AlertTitle>
          <AlertDescription>
            {error}
            <Button
              className="mt-4"
              variant="outline"
              onClick={refresh}
            >
              <RefreshCw data-icon="inline-start" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </main>
    )
  }

  if (!result) return null

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-0 px-5 py-6 sm:px-8 lg:px-10">
      <header className="border-b pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="flex size-5 items-center justify-center bg-foreground text-[10px] text-background">
              S
            </span>
            Service usage
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {loading ? <span>Updating…</span> : null}
            <span className="font-mono text-foreground">
              {formatDate(result.meta.latestDataDate)}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="About this dashboard"
              aria-haspopup="dialog"
              title="About this dashboard"
              onClick={() => setShowInfo(true)}
            >
              <Info />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Refresh data"
              title="Refresh data"
              onClick={refresh}
            >
              <RefreshCw />
            </Button>
          </div>
        </div>
      </header>

      <section
        aria-label="Dashboard filters"
        className="flex items-center gap-3 border-b py-4"
      >
        <span className="text-xs text-muted-foreground">
          {result.meta.recordCount} records
        </span>
        <div className="ml-auto flex items-center gap-2">
          {hasFilters ? (
            <span className="text-xs text-muted-foreground">Filtered</span>
          ) : null}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Open search and filters"
            aria-haspopup="dialog"
            title="Search and filters"
            onClick={() => setSearchOpen(true)}
          >
            <Search />
          </Button>
        </div>
      </section>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-7 sm:p-8">
          <DialogHeader>
            <DialogTitle className="tracking-normal normal-case">Search and filters</DialogTitle>
            <DialogDescription>
              Narrow the dashboard to the services or regions you want to inspect.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5 py-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="search">Search</Label>
              <Input
                id="search"
                autoFocus
                value={searchInput}
                onChange={(event) => {
                  setLoading(true)
                  setSearchInput(event.target.value)
                }}
                placeholder="Service or region"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="service">Service</Label>
              <Select
                value={service}
                onValueChange={(value) => {
                  setLoading(true)
                  setService(value ?? "all")
                }}
              >
                <SelectTrigger id="service" className="w-full">
                  <SelectValue placeholder="All services" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All services</SelectItem>
                    {result.meta.availableServices.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="items-center sm:justify-between">
            <Button
              variant="ghost"
              size="sm"
              disabled={!hasFilters}
              onClick={() => {
                setLoading(true)
                setService("all")
                setSearchInput("")
              }}
            >
              Clear filters
            </Button>
            <DialogClose render={<Button>Done</Button>} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showInfo} onOpenChange={setShowInfo}>
        <DialogContent className="max-w-lg rounded-2xl p-7 sm:p-8">
          <DialogHeader>
            <DialogTitle className="tracking-normal normal-case">About this dashboard</DialogTitle>
            <DialogDescription>
              The page keeps the main view focused on the signals that need a decision.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5 text-sm leading-6">
            <div className="flex flex-col gap-1 border-t pt-4">
              <p className="font-medium">Health rules</p>
              <p className="text-muted-foreground">
                A service needs attention when its latest 7-day error rate rises 25%, average p95 rises 20%, or request volume falls 20% versus the previous 7 days.
              </p>
            </div>
            <div className="flex flex-col gap-1 border-t pt-4">
              <p className="font-medium">Data notes</p>
              <p className="text-muted-foreground">
                Spend excludes anomalous negative costs. Average p95 uses available daily values and is an approximation, not a raw percentile.
              </p>
            </div>
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline">Done</Button>} />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <section aria-label="Summary metrics" className="grid gap-3 border-b py-5 md:grid-cols-2">
        <MetricCard
          label="Operational health"
          value={
            result.attention.length
              ? `${result.attention.length} need attention`
              : "All services healthy"
          }
          detail={`${result.services.length - result.attention.length} healthy service${result.services.length - result.attention.length === 1 ? "" : "s"}`}
          icon={result.attention.length ? <AlertTriangle /> : <CheckCircle2 />}
        />
        <MetricCard
          label="Spend"
          value={currency.format(result.summary.costUsd)}
          detail={`${result.meta.recordCount} normalized records in the current filter`}
        />
      </section>

      {result.attention.length ? (
        <Alert
          variant="destructive"
          className="my-6 flex items-start gap-4 rounded-xl border border-destructive/20 bg-destructive/5 px-5 py-5 after:hidden sm:px-6 sm:py-6"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Badge variant="destructive">Needs attention</Badge>
              <AlertTitle className="text-base tracking-normal normal-case">
                Start with {result.attention[0].service}
              </AlertTitle>
            </div>
            <AlertDescription className="flex flex-col gap-2 text-sm leading-6">
              {result.attention.map((item) => (
                <span key={item.service} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <strong className="text-foreground">{item.service}</strong>
                  <span>{item.reasons.join(" · ")}</span>
                </span>
              ))}
            </AlertDescription>
          </div>
        </Alert>
      ) : null}

      <section aria-label="Usage charts" className="grid gap-8 border-b py-7 lg:grid-cols-[1.45fr_1fr] lg:gap-0">
        <div className="lg:pr-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
            <div className="flex flex-col gap-1">
              <h2 id="trend-heading" className="text-sm font-semibold">
                Request volume
              </h2>
              <p className="text-sm text-muted-foreground">
                Daily requests for the current filter.
              </p>
            </div>
            <p className="text-xs text-muted-foreground sm:text-right">
              {result.trend.currentLabel} · {trendData.length} days
            </p>
          </div>
          {trendData.length ? (
            <UsageChart data={trendData} />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No records match this filter.
            </div>
          )}
        </div>

        <div className="border-border lg:border-l lg:pl-8">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-semibold">Error rate by service</h2>
            <p className="text-sm text-muted-foreground">
              Higher bars are the first place to investigate.
            </p>
          </div>
          {result.services.length ? (
            <ServiceSignalsChart data={result.services} />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              No services match this filter.
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="services-heading" className="py-7">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <h2 id="services-heading" className="text-sm font-semibold">
              Services
            </h2>
            <p className="text-sm text-muted-foreground">
              Sorted by health so the next action is easy to find.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            {result.services.length} service{result.services.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="mt-4 overflow-hidden border-y">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="px-4">Service</TableHead>
                <TableHead className="px-4">Health</TableHead>
                <TableHead className="px-4">What changed</TableHead>
                <TableHead className="px-4 text-right">Volume</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.services.map((item) => (
                <TableRow
                  key={item.service}
                  className={item.status === "Needs attention" ? "bg-muted/20" : undefined}
                >
                  <TableCell className="px-4 py-3 font-medium">{item.service}</TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge variant={item.status === "Healthy" ? "secondary" : "destructive"}>
                      {item.status === "Healthy" ? <CheckCircle2 /> : <AlertTriangle />}
                      {item.status === "Healthy" ? "Healthy" : "Attention"}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-sm text-muted-foreground">
                    {getServiceSignal(item)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right font-mono text-sm tabular-nums">
                    {number.format(item.totalRequests)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs text-muted-foreground">
          <span>
            {result.meta.recordCount} normalized records · thresholds: error +25%, p95 +20%, requests −20%
          </span>
          {result.meta.warnings.length ? (
            <span>{result.meta.warnings.length} data note{result.meta.warnings.length === 1 ? "" : "s"}</span>
          ) : (
            <span>Data normalized</span>
          )}
        </footer>
      </section>
    </main>
  )
}

function MetricCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string
  value: string
  detail: string
  icon?: React.ReactNode
}) {
  return (
    <Card className="rounded-none border-0 border-r shadow-none ring-0 last:border-r-0">
      <CardHeader className="gap-2 px-4 py-4 sm:px-5">
        <CardDescription className="text-xs font-medium tracking-normal uppercase">
          {label}
        </CardDescription>
        <CardTitle className="text-xl tracking-normal tabular-nums sm:text-2xl">
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex items-center gap-1 px-4 pb-4 text-xs text-muted-foreground sm:px-5">
        {icon}
        <span>{detail}</span>
      </CardContent>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-5 py-6 sm:px-8 lg:px-10">
      <div className="flex items-center justify-between border-b pb-4">
        <Skeleton className="h-5 w-32" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="size-7" />
          <Skeleton className="size-7" />
        </div>
      </div>
      <div className="flex items-center gap-3 border-b py-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="size-9" />
        <Skeleton className="ml-auto h-4 w-20" />
      </div>
      <div className="grid gap-3 border-b py-5 md:grid-cols-2">
        {[1, 2].map((item) => (
          <Skeleton key={item} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 border-b py-7 lg:grid-cols-[1.45fr_1fr]">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </main>
  )
}
