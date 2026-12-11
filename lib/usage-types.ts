export type RawUsageRow = {
  date: string
  service: string
  region: string
  requests: number
  errors: number
  p95_ms: number | null
  cost_usd: number
}

export type UsageRow = {
  date: string
  service: string
  region: string
  requests: number
  errors: number
  p95_ms: number | null
  cost_usd: number | null
}

export type ServiceSummary = {
  service: string
  requests: number
  errors: number
  errorRate: number
  costUsd: number
  avgP95Ms: number | null
  errorRateDelta: number | null
}

export type UsageInsight = {
  service: string
  message: string
  errorRateDelta: number
}

export type UsageSummary = {
  totalRequests: number
  totalErrors: number
  errorRate: number
  totalCostUsd: number
  avgP95Ms: number | null
  serviceCount: number
}

export type UsagePayload = {
  meta: {
    notes: string[]
    dateMin: string | null
    dateMax: string | null
    services: string[]
    rowCount: number
  }
  summary: UsageSummary
  services: ServiceSummary[]
  insight: UsageInsight | null
  rows: UsageRow[]
}
