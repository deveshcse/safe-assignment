"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import {
  AlertTriangleIcon,
  RotateCcwIcon,
  SearchIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { AppSidebar, type DashboardView } from "@/components/app-sidebar"
import { OverviewCharts } from "@/components/dashboard/overview-charts"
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
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatMs, formatNumber, formatPercent, formatUsd } from "@/lib/format"
import type { UsagePayload } from "@/lib/usage-types"

const PAGE_SIZE = 15

type Props = {
  initialData: UsagePayload
}

const viewTitles: Record<DashboardView, string> = {
  overview: "Overview",
  services: "Services",
  daily: "Daily detail",
}

export function UsageDashboard({ initialData }: Props) {
  const [data, setData] = useState(initialData)
  const [view, setView] = useState<DashboardView>("overview")
  const [service, setService] = useState("all")
  const [from, setFrom] = useState(initialData.meta.dateMin ?? "")
  const [to, setTo] = useState(initialData.meta.dateMax ?? "")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const queryString = useMemo(() => {
    const params = new URLSearchParams()
    if (service && service !== "all") params.set("service", service)
    if (from) params.set("from", from)
    if (to) params.set("to", to)
    if (q.trim()) params.set("q", q.trim())
    return params.toString()
  }, [service, from, to, q])

  useEffect(() => {
    const controller = new AbortController()

    startTransition(async () => {
      try {
        const response = await fetch(
          `/api/usage${queryString ? `?${queryString}` : ""}`,
          { signal: controller.signal }
        )
        if (!response.ok) {
          throw new Error("Could not refresh usage data")
        }
        const payload = (await response.json()) as UsagePayload
        setData(payload)
        setError(null)
        setPage(1)
      } catch (err) {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : "Refresh failed")
      }
    })

    return () => controller.abort()
  }, [queryString])

  const topErrorService = data.services[0]
  const defaultFrom = initialData.meta.dateMin ?? ""
  const defaultTo = initialData.meta.dateMax ?? ""
  const filtersDirty =
    service !== "all" ||
    from !== defaultFrom ||
    to !== defaultTo ||
    q.trim() !== ""

  const pageCount = Math.max(1, Math.ceil(data.rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = data.rows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  function resetFilters() {
    setService("all")
    setFrom(defaultFrom)
    setTo(defaultTo)
    setQ("")
    setPage(1)
  }

  return (
    <SidebarProvider>
      <AppSidebar activeView={view} onViewChange={setView} />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <SidebarTrigger />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-base font-medium tracking-tight">
              {viewTitles[view]}
            </h1>
            {isPending ? <Badge variant="outline">Updating…</Badge> : null}
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 p-3 md:p-4">
          {error ? (
            <Alert variant="destructive">
              <AlertTriangleIcon />
              <AlertTitle>Could not refresh</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Card size="sm">
            <CardContent>
              <FieldGroup className="gap-0">
                <div className="flex flex-col gap-3 md:flex-row md:items-end">
                  <div className="grid w-full flex-1 gap-3 md:grid-cols-4">
                    <Field>
                      <FieldLabel>Service</FieldLabel>
                      <Select
                        value={service}
                        onValueChange={(value) => setService(value ?? "all")}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="All services" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="all">All services</SelectItem>
                            {initialData.meta.services.map((name) => (
                              <SelectItem key={name} value={name}>
                                {name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="from">From</FieldLabel>
                      <Input
                        id="from"
                        type="date"
                        value={from}
                        onChange={(event) => setFrom(event.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="to">To</FieldLabel>
                      <Input
                        id="to"
                        type="date"
                        value={to}
                        onChange={(event) => setTo(event.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="search">Search</FieldLabel>
                      <div className="relative">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="search"
                          className="pl-8"
                          placeholder="service or region"
                          value={q}
                          onChange={(event) => setQ(event.target.value)}
                        />
                      </div>
                    </Field>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={!filtersDirty}
                    onClick={resetFilters}
                  >
                    <RotateCcwIcon data-icon="inline-start" />
                    Reset
                  </Button>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>

          {view === "overview" ? (
            <>
              {data.insight ? (
                <Alert variant="destructive">
                  <TriangleAlertIcon />
                  <AlertTitle>Getting worse: {data.insight.service}</AlertTitle>
                  <AlertDescription>{data.insight.message}</AlertDescription>
                </Alert>
              ) : null}

              <section className="grid gap-3 md:grid-cols-3">
                <Card size="sm">
                  <CardHeader>
                    <CardDescription>Error rate</CardDescription>
                    <CardTitle className="text-xl tabular-nums">
                      {formatPercent(data.summary.errorRate)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-muted-foreground">
                    {formatNumber(data.summary.totalErrors)} errors /{" "}
                    {formatNumber(data.summary.totalRequests)} requests
                  </CardContent>
                </Card>
                <Card size="sm">
                  <CardHeader>
                    <CardDescription>Spend in view</CardDescription>
                    <CardTitle className="text-xl tabular-nums">
                      {formatUsd(data.summary.totalCostUsd)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-muted-foreground">
                    Across {data.summary.serviceCount} services
                  </CardContent>
                </Card>
                <Card size="sm">
                  <CardHeader>
                    <CardDescription>Highest error rate</CardDescription>
                    <CardTitle className="text-xl">
                      {topErrorService?.service ?? "—"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-muted-foreground">
                    {topErrorService
                      ? `${formatPercent(topErrorService.errorRate)} · p95 ${formatMs(topErrorService.avgP95Ms)}`
                      : "No services in range"}
                  </CardContent>
                </Card>
              </section>

              <OverviewCharts rows={data.rows} services={data.services} />
            </>
          ) : null}

          {view === "services" ? (
            <Card size="sm">
              <CardHeader>
                <CardTitle>By service</CardTitle>
                <CardDescription>
                  Sorted by error rate so the noisy ones rise to the top.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Service</TableHead>
                      <TableHead className="text-right">Requests</TableHead>
                      <TableHead className="text-right">Error rate</TableHead>
                      <TableHead className="text-right">Avg p95</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                      <TableHead className="text-right">7d Δ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.services.map((row) => (
                      <TableRow key={row.service}>
                        <TableCell className="font-medium">
                          {row.service}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNumber(row.requests)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPercent(row.errorRate)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMs(row.avgP95Ms)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatUsd(row.costUsd)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.errorRateDelta === null
                            ? "—"
                            : `${row.errorRateDelta >= 0 ? "+" : ""}${(row.errorRateDelta * 100).toFixed(2)} pp`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : null}

          {view === "daily" ? (
            <Card size="sm">
              <CardContent className="flex flex-col gap-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Region</TableHead>
                      <TableHead className="text-right">Requests</TableHead>
                      <TableHead className="text-right">Errors</TableHead>
                      <TableHead className="text-right">p95</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((row) => (
                      <TableRow
                        key={`${row.date}-${row.service}-${row.region}`}
                      >
                        <TableCell className="tabular-nums">{row.date}</TableCell>
                        <TableCell>{row.service}</TableCell>
                        <TableCell>{row.region}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNumber(row.requests)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNumber(row.errors)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMs(row.p95_ms)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.cost_usd === null
                            ? "—"
                            : formatUsd(row.cost_usd)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <Pagination className="justify-end">
                  <PaginationContent>
                    <PaginationItem>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={currentPage <= 1}
                        onClick={() => setPage((value) => Math.max(1, value - 1))}
                      >
                        Previous
                      </Button>
                    </PaginationItem>
                    <PaginationItem>
                      <span className="px-2 text-sm text-muted-foreground tabular-nums">
                        {currentPage} / {pageCount}
                      </span>
                    </PaginationItem>
                    <PaginationItem>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={currentPage >= pageCount}
                        onClick={() =>
                          setPage((value) => Math.min(pageCount, value + 1))
                        }
                      >
                        Next
                      </Button>
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
