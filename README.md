# Service Usage Overview

An operations dashboard for quickly spotting request-volume, error-rate, latency, and data-quality issues in the supplied service usage dataset. It uses Next.js App Router, TypeScript, shadcn/ui, Recharts, Zod, and Vitest.

## Run locally

Prerequisite: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. No environment variables or secrets are required.

Other commands:

```bash
npm run test
npm run typecheck
npm run lint
npm run build
```

## Product walkthrough

The page shows the latest dataset date, four decision-oriented summary cards, a threshold-based attention callout, a daily request trend, data-quality notes, and a service comparison table. Use the service selector or search field to narrow the data; the browser reloads the computed result from the local API route.

## API

`GET /api/usage` returns normalized records and server-computed metrics.

Query parameters:

- `service=all|auth-api|ledger|...` (defaults to `all`)
- `from=YYYY-MM-DD` and `to=YYYY-MM-DD` (optional date range)
- `search=text` (optional case-insensitive service or region search)

Valid filters return `200`, including an empty result set. Malformed date ranges and unknown services return `400`; unexpected dataset failures return `500`.

The response includes `data`, `filters`, `summary`, `trend`, `attention`, `services`, and `meta`. `meta` contains available services, latest data date, warnings, and diagnostics. Example: `/api/usage?service=payments-api`.

## Metric definitions

- Total requests is the sum of valid request values.
- Error rate is total errors divided by total requests, not an average of daily percentages.
- Average p95 is the arithmetic average of available daily p95 values. This is an approximation because daily percentiles cannot be combined exactly without raw latency samples.
- Cost totals include valid non-negative costs only. Negative costs remain visible in diagnostics and are excluded from totals.
- The recent trend compares the latest seven available dates with the preceding seven available dates.
- A service needs attention when error rate rises at least 25%, average p95 rises at least 20%, or requests fall at least 20%. These thresholds are constants in `lib/usage-metrics.ts`.

## Data-quality decisions

The source contains 241 rows covering 2026-10-01 through 2026-10-30, eight services, and four regions. The normalization layer trims service/region values, canonicalizes service names case-insensitively, validates numeric fields and calendar dates, preserves missing p95 as unavailable, deduplicates identical logical records, and keeps the first record when normalized keys conflict while reporting a warning.

Known source issues are surfaced in the dashboard diagnostics:

- One identical duplicate for `payments-api` on 2026-10-12 is counted once.
- A conflicting `Payments-API`/`payments-api` record on 2026-10-19 is reported after normalization.
- Missing p95 values remain `N/A`.
- The negative `search` cost on 2026-10-09 is reported and excluded from cost totals.

## Architecture and limitations

`lib/usage-data.ts` owns loading, validation, normalization, deduplication, and diagnostics. `lib/usage-metrics.ts` owns summaries, period comparisons, and attention status. The API and dashboard consume these same server-side functions so business logic is not duplicated in the browser.

The dataset is local JSON and the route is intentionally easy to replace with a database-backed loader. The first improvement with more time would be true percentile aggregation from raw latency samples or a percentile-compatible pre-aggregation source.
