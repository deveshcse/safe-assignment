# Ops morning brief

A small Next.js dashboard for an operations lead reviewing ~30 days of usage across eight services.

## Run

```bash
npm install && npm start
```

Then open [http://localhost:3000](http://localhost:3000).

API: [http://localhost:3000/api/usage](http://localhost:3000/api/usage)  
Optional query params: `service`, `from`, `to`, `q`.

## What it shows

- Sidebar: **Overview**, **Services**, **Daily detail**
- Overview: summary KPIs + charts (error rate over time, cost/error by service)
- Services table with 7-day error-rate delta; daily detail with pagination
- Service / date / search filters; callout when a service’s error rate is rising

## Data handling notes

Rough edges we cleaned before serving the API.

- Dropped null `p95_ms` from averages (2026-10-05 media-resize).
- Excluded negative `cost_usd` -130.28 from totals (2026-10-09 search).
- Dropped null `p95_ms` from averages (2026-10-15 auth-api).
- Relabeled 2026-10-19 `"Payments-API"` → `web-gateway` (missing gateway day; metrics match gateway).
- Removed exact duplicate row (2026-10-12 payments-api ap-south-1).

Also normalized service names to lowercase. Source file: `data/service-usage.json`.

## Tests

```bash
npm test
```

## With more time

I’d add a simple sparkline per service so the “getting worse” callout is visible in the trend itself, not only as a percentage-point delta.
