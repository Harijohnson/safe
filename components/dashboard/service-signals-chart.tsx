"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
} from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

type ServiceSignal = {
  service: string
  errorRatePercent: number
  status: "Healthy" | "Needs attention"
}

const chartConfig = {
  errorRate: { label: "Error rate", color: "var(--primary)" },
} satisfies ChartConfig

export function ServiceSignalsChart({ data }: { data: ServiceSignal[] }) {
  const chartData = [...data].sort(
    (left, right) => right.errorRatePercent - left.errorRatePercent
  )

  return (
    <ChartContainer config={chartConfig} className="mt-6 h-64 w-full aspect-auto">
      <BarChart
        accessibilityLayer
        layout="vertical"
        data={chartData}
        margin={{ left: 0, right: 12, top: 4, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} strokeDasharray="2 4" />
        <XAxis
          type="number"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(value) => `${value}%`}
        />
        <YAxis
          type="category"
          dataKey="service"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={92}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={
            <ChartTooltipContent
              labelFormatter={(value) => String(value)}
              formatter={(value) => (
                <div className="flex flex-1 items-center justify-between gap-4 leading-none">
                  <span className="text-muted-foreground">Error rate</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {typeof value === "number" ? `${value.toFixed(2)}%` : String(value)}
                  </span>
                </div>
              )}
            />
          }
        />
        <Bar dataKey="errorRatePercent" radius={0} barSize={14}>
          {chartData.map((item) => (
            <Cell
              key={item.service}
              fill={item.status === "Needs attention" ? "var(--destructive)" : "var(--color-errorRate)"}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
