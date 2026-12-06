"use client"

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

const chartConfig = { requests: { label: "Requests", color: "var(--foreground)" } } satisfies ChartConfig

export function UsageChart({ data }: { data: { date: string; requests: number }[] }) {
  return <ChartContainer config={chartConfig} className="h-72 w-full"><LineChart accessibilityLayer data={data} margin={{ left: 8, right: 12, top: 8 }}><CartesianGrid vertical={false} strokeDasharray="3 3" /><XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(value) => value.slice(5)} /><YAxis tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(value) => `${Math.round(value / 1000)}k`} width={42} /><ChartTooltip content={<ChartTooltipContent />} /><Line dataKey="requests" type="monotone" stroke="var(--color-requests)" strokeWidth={2} dot={false} /></LineChart></ChartContainer>
}
