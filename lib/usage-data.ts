import { readFile } from "node:fs/promises"
import path from "node:path"

import type {
  RawUsageRow,
  ServiceSummary,
  UsageInsight,
  UsagePayload,
  UsageRow,
  UsageSummary,
} from "@/lib/usage-types"

const DATA_PATH = path.join(process.cwd(), "data", "service-usage.json")

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export function parseRawRows(data: unknown): RawUsageRow[] {
  if (!Array.isArray(data)) {
    throw new Error("Usage data must be an array")
  }

  return data.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`Row ${index} is not an object`)
    }

    const {
      date,
      service,
      region,
      requests,
      errors,
      p95_ms,
      cost_usd,
    } = item

    if (typeof date !== "string" || typeof service !== "string") {
      throw new Error(`Row ${index} is missing date/service`)
    }

    return {
      date,
      service,
      region: typeof region === "string" ? region : "unknown",
      requests: Number(requests) || 0,
      errors: Number(errors) || 0,
      p95_ms: p95_ms === null || p95_ms === undefined ? null : Number(p95_ms),
      cost_usd: Number(cost_usd),
    }
  })
}

export function cleanUsageRows(raw: RawUsageRow[]): {
  rows: UsageRow[]
  notes: string[]
} {
  const notes: string[] = []
  const webGatewayDates = new Set(
    raw.filter((row) => row.service === "web-gateway").map((row) => row.date)
  )

  const staged: UsageRow[] = []

  for (const row of raw) {
    let service = row.service
    let costUsd: number | null = row.cost_usd

    // One-off casing + likely mislabel: Payments-API on a day web-gateway is missing,
    // with gateway-like volume/latency. Treat as web-gateway.
    if (
      service === "Payments-API" &&
      !webGatewayDates.has(row.date) &&
      row.requests > 200_000 &&
      (row.p95_ms ?? 999) < 100
    ) {
      notes.push(
        `Relabeled ${row.date} "Payments-API" → web-gateway (missing gateway day; metrics match gateway).`
      )
      service = "web-gateway"
    }

    service = service.toLowerCase()

    if (row.service !== service && row.service !== "Payments-API") {
      notes.push(`Normalized service casing "${row.service}" → "${service}".`)
    }

    if (row.p95_ms === null) {
      notes.push(`Dropped null p95_ms from averages (${row.date} ${service}).`)
    }

    if (Number.isFinite(costUsd) && costUsd! < 0) {
      notes.push(
        `Excluded negative cost_usd ${costUsd} from totals (${row.date} ${service}).`
      )
      costUsd = null
    }

    staged.push({
      date: row.date,
      service,
      region: row.region,
      requests: row.requests,
      errors: row.errors,
      p95_ms: row.p95_ms,
      cost_usd: costUsd,
    })
  }

  // Exact duplicate rows (same day/service/region + metrics)
  const seen = new Set<string>()
  const rows: UsageRow[] = []
  for (const row of staged) {
    const key = JSON.stringify(row)
    if (seen.has(key)) {
      notes.push(
        `Removed exact duplicate row (${row.date} ${row.service} ${row.region}).`
      )
      continue
    }
    seen.add(key)
    rows.push(row)
  }

  // De-dupe remaining same-day service collisions by keeping the first occurrence
  const dayService = new Map<string, UsageRow>()
  const deduped: UsageRow[] = []
  for (const row of rows) {
    const key = `${row.date}::${row.service}::${row.region}`
    if (dayService.has(key)) {
      notes.push(
        `Skipped conflicting duplicate key (${row.date} ${row.service}).`
      )
      continue
    }
    dayService.set(key, row)
    deduped.push(row)
  }

  return { rows: deduped, notes: uniqueNotes(notes) }
}

function uniqueNotes(notes: string[]): string[] {
  return [...new Set(notes)]
}

export function filterUsageRows(
  rows: UsageRow[],
  filters: {
    service?: string
    from?: string
    to?: string
    q?: string
  }
): UsageRow[] {
  const service = filters.service?.toLowerCase()
  const q = filters.q?.trim().toLowerCase()

  return rows.filter((row) => {
    if (service && service !== "all" && row.service !== service) return false
    if (filters.from && row.date < filters.from) return false
    if (filters.to && row.date > filters.to) return false
    if (q) {
      const haystack = `${row.service} ${row.region}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function buildSummary(rows: UsageRow[]): UsageSummary {
  const totalRequests = rows.reduce((sum, row) => sum + row.requests, 0)
  const totalErrors = rows.reduce((sum, row) => sum + row.errors, 0)
  const totalCostUsd = rows.reduce(
    (sum, row) => sum + (row.cost_usd ?? 0),
    0
  )
  const p95Values = rows
    .map((row) => row.p95_ms)
    .filter((value): value is number => value !== null && Number.isFinite(value))

  return {
    totalRequests,
    totalErrors,
    errorRate: totalRequests === 0 ? 0 : totalErrors / totalRequests,
    totalCostUsd,
    avgP95Ms: average(p95Values),
    serviceCount: new Set(rows.map((row) => row.service)).size,
  }
}

function errorRate(rows: UsageRow[]): number {
  const requests = rows.reduce((sum, row) => sum + row.requests, 0)
  const errors = rows.reduce((sum, row) => sum + row.errors, 0)
  return requests === 0 ? 0 : errors / requests
}

export function buildServiceSummaries(rows: UsageRow[]): ServiceSummary[] {
  const byService = new Map<string, UsageRow[]>()
  for (const row of rows) {
    const list = byService.get(row.service) ?? []
    list.push(row)
    byService.set(row.service, list)
  }

  const allDates = [...new Set(rows.map((row) => row.date))].sort()
  const latest = allDates.at(-1)
  const recentCutoff =
    latest === undefined
      ? null
      : shiftDate(latest, -6)
  const priorCutoff =
    recentCutoff === null ? null : shiftDate(recentCutoff, -7)

  const summaries: ServiceSummary[] = []

  for (const [service, serviceRows] of byService) {
    const requests = serviceRows.reduce((sum, row) => sum + row.requests, 0)
    const errors = serviceRows.reduce((sum, row) => sum + row.errors, 0)
    const costUsd = serviceRows.reduce(
      (sum, row) => sum + (row.cost_usd ?? 0),
      0
    )
    const p95Values = serviceRows
      .map((row) => row.p95_ms)
      .filter(
        (value): value is number => value !== null && Number.isFinite(value)
      )

    let errorRateDelta: number | null = null
    if (latest && recentCutoff && priorCutoff) {
      const recent = serviceRows.filter((row) => row.date >= recentCutoff)
      const prior = serviceRows.filter(
        (row) => row.date >= priorCutoff && row.date < recentCutoff
      )
      if (recent.length > 0 && prior.length > 0) {
        errorRateDelta = errorRate(recent) - errorRate(prior)
      }
    }

    summaries.push({
      service,
      requests,
      errors,
      errorRate: requests === 0 ? 0 : errors / requests,
      costUsd,
      avgP95Ms: average(p95Values),
      errorRateDelta,
    })
  }

  return summaries.sort((a, b) => b.errorRate - a.errorRate)
}

export function findWorseningInsight(
  services: ServiceSummary[]
): UsageInsight | null {
  const candidates = services
    .filter(
      (service) =>
        service.errorRateDelta !== null && service.errorRateDelta > 0.0005
    )
    .sort(
      (a, b) => (b.errorRateDelta ?? 0) - (a.errorRateDelta ?? 0)
    )

  const top = candidates[0]
  if (!top || top.errorRateDelta === null) return null

  const deltaPct = (top.errorRateDelta * 100).toFixed(2)
  return {
    service: top.service,
    errorRateDelta: top.errorRateDelta,
    message: `${top.service} error rate rose ${deltaPct} pp vs the prior week — worth a look this morning.`,
  }
}

function shiftDate(isoDate: string, dayDelta: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + dayDelta)
  return date.toISOString().slice(0, 10)
}

export async function loadCleanUsageRows(): Promise<{
  rows: UsageRow[]
  notes: string[]
}> {
  const file = await readFile(DATA_PATH, "utf8")
  const raw = parseRawRows(JSON.parse(file) as unknown)
  return cleanUsageRows(raw)
}

export async function getUsagePayload(filters: {
  service?: string
  from?: string
  to?: string
  q?: string
}): Promise<UsagePayload> {
  const { rows: cleaned, notes } = await loadCleanUsageRows()
  const rows = filterUsageRows(cleaned, filters)
  const summary = buildSummary(rows)
  const services = buildServiceSummaries(rows)
  const insight = findWorseningInsight(services)
  const dates = rows.map((row) => row.date).sort()

  return {
    meta: {
      notes,
      dateMin: dates[0] ?? null,
      dateMax: dates.at(-1) ?? null,
      services: [...new Set(cleaned.map((row) => row.service))].sort(),
      rowCount: rows.length,
    },
    summary,
    services,
    insight,
    rows: [...rows].sort((a, b) =>
      a.date === b.date
        ? a.service.localeCompare(b.service)
        : b.date.localeCompare(a.date)
    ),
  }
}
