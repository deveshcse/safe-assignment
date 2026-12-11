# Ops morning brief

A morning dashboard for an operations lead with ~10 minutes and thirty days of usage data across eight services.

**Stack:** Next.js (App Router) · TypeScript · shadcn/ui · Recharts · Vitest

---

## Run

```bash
npm install && npm start
```

Open [http://localhost:3000](http://localhost:3000).

| Script | What it does |
|--------|----------------|
| `npm start` | Dev server (one-command run) |
| `npm test` | Data-handling tests |
| `npm run build` | Production build |
| `npm run start:prod` | Serve production build |

---

## What it does

The page an ops lead opens first:

1. **Overview** — three decision numbers (error rate, spend, highest-error service), a “getting worse” callout, and charts (error rate over time, cost by service, error rate by service)
2. **Services** — per-service table sorted by error rate, with 7-day error-rate delta
3. **Daily detail** — paginated day-level rows

**Filters:** service, date range, search (service/region), plus reset.

**API:** `GET /api/usage`  
Query params: `service`, `from`, `to`, `q`  
Example: `/api/usage?service=search&from=2026-10-01&to=2026-10-15`

---

## Project layout

```
app/
  page.tsx                 # loads cleaned data, renders dashboard
  api/usage/route.ts       # usage API
components/
  app-sidebar.tsx          # Overview / Services / Daily detail
  dashboard/               # dashboard UI + charts
lib/
  usage-data.ts            # load, clean, filter, aggregate
  usage-data.test.ts       # tests for cleaning / filters / insight
  usage-types.ts
data/
  service-usage.json       # source dataset
```

---

## Data handling notes

Source: `data/service-usage.json`. Rough edges cleaned before the API serves data:

- Dropped null `p95_ms` from averages (2026-10-05 `media-resize`).
- Excluded negative `cost_usd` -130.28 from totals (2026-10-09 `search`).
- Dropped null `p95_ms` from averages (2026-10-15 `auth-api`).
- Relabeled 2026-10-19 `"Payments-API"` → `web-gateway` (gateway missing that day; volume/latency matched gateway).
- Removed exact duplicate row (2026-10-12 `payments-api` / `ap-south-1`).
- Normalized service names to lowercase.

Cleaning lives in `lib/usage-data.ts` and is covered by `npm test`.

---

## Decisions that drive the UI

| Number | Why it’s there |
|--------|----------------|
| Error rate | First signal that something is broken or noisy |
| Spend in view | Cost pressure in the filtered window |
| Highest-error service | Where to look first this morning |

The callout compares each service’s last 7 days of error rate to the prior 7 days and flags the largest increase.

---

## With more time

I’d add sparklines on the Services table so the “getting worse” trend is visible in the row itself, not only as a percentage-point delta and alert.
