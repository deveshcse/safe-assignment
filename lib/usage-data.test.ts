import { describe, expect, it } from "vitest"

import {
  buildSummary,
  cleanUsageRows,
  filterUsageRows,
  findWorseningInsight,
  parseRawRows,
} from "@/lib/usage-data"
import type { RawUsageRow, ServiceSummary } from "@/lib/usage-types"

const sample: RawUsageRow[] = [
  {
    date: "2026-10-01",
    service: "auth-api",
    region: "ap-south-1",
    requests: 1000,
    errors: 10,
    p95_ms: 80,
    cost_usd: 10,
  },
  {
    date: "2026-10-01",
    service: "auth-api",
    region: "ap-south-1",
    requests: 1000,
    errors: 10,
    p95_ms: 80,
    cost_usd: 10,
  },
  {
    date: "2026-10-02",
    service: "search",
    region: "ap-southeast-1",
    requests: 500,
    errors: 5,
    p95_ms: null,
    cost_usd: -12.5,
  },
  {
    date: "2026-10-19",
    service: "Payments-API",
    region: "ap-south-1",
    requests: 500000,
    errors: 100,
    p95_ms: 40,
    cost_usd: 120,
  },
]

describe("usage data handling", () => {
  it("parses and cleans rough edges", () => {
    const raw = parseRawRows(sample)
    const { rows, notes } = cleanUsageRows(raw)

    expect(rows).toHaveLength(3)
    expect(rows.some((row) => row.service === "web-gateway")).toBe(true)
    expect(rows.find((row) => row.service === "search")?.cost_usd).toBeNull()
    expect(notes.length).toBeGreaterThan(0)

    const summary = buildSummary(rows)
    expect(summary.totalCostUsd).toBe(130)
    expect(summary.avgP95Ms).not.toBeNull()
  })

  it("filters by service and date range", () => {
    const { rows } = cleanUsageRows(sample)
    const filtered = filterUsageRows(rows, {
      service: "auth-api",
      from: "2026-10-01",
      to: "2026-10-01",
    })
    expect(filtered).toHaveLength(1)
    expect(filtered[0]?.service).toBe("auth-api")
  })

  it("flags a service whose error rate is rising", () => {
    const services: ServiceSummary[] = [
      {
        service: "search",
        requests: 100,
        errors: 10,
        errorRate: 0.1,
        costUsd: 1,
        avgP95Ms: 200,
        errorRateDelta: 0.02,
      },
      {
        service: "auth-api",
        requests: 100,
        errors: 1,
        errorRate: 0.01,
        costUsd: 1,
        avgP95Ms: 80,
        errorRateDelta: 0.001,
      },
    ]

    const insight = findWorseningInsight(services)
    expect(insight?.service).toBe("search")
  })
})
