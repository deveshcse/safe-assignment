"use client"

import { useMemo } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { ServiceSummary, UsageRow } from "@/lib/usage-types"

const trendConfig = {
  errorRate: {
    label: "Error rate %",
    color: "var(--chart-2)",
  },
  requests: {
    label: "Requests (k)",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig

const costConfig = {
  costUsd: {
    label: "Cost (USD)",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

const errorConfig = {
  errorRate: {
    label: "Error rate %",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig

type OverviewChartsProps = {
  rows: UsageRow[]
  services: ServiceSummary[]
}

export function OverviewCharts({ rows, services }: OverviewChartsProps) {
  const dailyTrend = useMemo(() => {
    const byDate = new Map<
      string,
      { requests: number; errors: number; cost: number }
    >()

    for (const row of rows) {
      const current = byDate.get(row.date) ?? {
        requests: 0,
        errors: 0,
        cost: 0,
      }
      current.requests += row.requests
      current.errors += row.errors
      current.cost += row.cost_usd ?? 0
      byDate.set(row.date, current)
    }

    return [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({
        date,
        label: date.slice(5),
        errorRate:
          value.requests === 0 ? 0 : (value.errors / value.requests) * 100,
        requests: value.requests / 1000,
        costUsd: value.cost,
      }))
  }, [rows])

  const serviceCost = useMemo(
    () =>
      [...services]
        .sort((a, b) => b.costUsd - a.costUsd)
        .map((service) => ({
          service: service.service,
          costUsd: Number(service.costUsd.toFixed(2)),
        })),
    [services]
  )

  const serviceErrors = useMemo(
    () =>
      [...services]
        .sort((a, b) => b.errorRate - a.errorRate)
        .map((service) => ({
          service: service.service,
          errorRate: Number((service.errorRate * 100).toFixed(3)),
        })),
    [services]
  )

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card size="sm" className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Error rate over time</CardTitle>
          <CardDescription>
            Daily error rate (%) across the filtered services
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={trendConfig} className="aspect-auto h-52 w-full">
            <AreaChart accessibilityLayer data={dailyTrend}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={40}
                tickFormatter={(value) => `${value}%`}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area
                type="monotone"
                dataKey="errorRate"
                stroke="var(--color-errorRate)"
                fill="var(--color-errorRate)"
                fillOpacity={0.2}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Cost by service</CardTitle>
          <CardDescription>Total spend in the current view</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={costConfig} className="aspect-auto h-52 w-full">
            <BarChart accessibilityLayer data={serviceCost} layout="vertical">
              <CartesianGrid horizontal={false} />
              <XAxis type="number" hide />
              <YAxis
                dataKey="service"
                type="category"
                interval={0}
                tickLine={false}
                axisLine={false}
                width={110}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="costUsd"
                fill="var(--color-costUsd)"
                radius={4}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Error rate by service</CardTitle>
          <CardDescription>Where failures concentrate</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={errorConfig}
            className="aspect-auto h-52 w-full"
          >
            <BarChart accessibilityLayer data={serviceErrors} layout="vertical">
              <CartesianGrid horizontal={false} />
              <XAxis
                type="number"
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `${value}%`}
              />
              <YAxis
                dataKey="service"
                type="category"
                interval={0}
                tickLine={false}
                axisLine={false}
                width={110}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="errorRate"
                fill="var(--color-errorRate)"
                radius={4}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}
