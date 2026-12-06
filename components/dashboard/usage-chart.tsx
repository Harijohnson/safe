"use client"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

const chartConfig = {
  requests: { label: "Requests", color: "var(--primary)" },
} satisfies ChartConfig

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
})

export function UsageChart({ data }: { data: { date: string; requests: number }[] }) {
  return (
    <ChartContainer config={chartConfig} className="mt-6 h-64 w-full aspect-auto">
      <LineChart accessibilityLayer data={data} margin={{ left: 8, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="2 4" />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(value) => value.slice(5).replace("-", "/")}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(value) => compactNumber.format(value)}
          width={44}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(value) => String(value)}
              formatter={(value) => (
                <div className="flex flex-1 items-center justify-between gap-4 leading-none">
                  <span className="text-muted-foreground">Requests</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {typeof value === "number" ? value.toLocaleString() : String(value)}
                  </span>
                </div>
              )}
            />
          }
        />
        <Line
          dataKey="requests"
          type="monotone"
          stroke="var(--color-requests)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 3, fill: "var(--color-requests)", stroke: "var(--background)" }}
        />
      </LineChart>
    </ChartContainer>
  )
}
