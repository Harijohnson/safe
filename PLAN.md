# Service Usage Operations Dashboard — Implementation Plan

## 1. Project goal

Build a small, production-shaped Next.js full-stack dashboard that an operations lead can open each morning and use within roughly ten minutes to identify service health and usage issues.

The application will:

- Serve the supplied `service-usage.json` data through a typed API route.
- Present a focused dashboard rather than a raw data dump.
- Provide two or three decision-oriented summary metrics.
- Allow filtering by service.
- Use a black, white, and gray visual system built with shadcn/ui components.
- Make the latest available dataset date visible dynamically instead of hardcoding a date.
- Document setup, API behavior, data decisions, testing, and known limitations.

This phase only records the plan. No application scaffolding or feature implementation is being done yet.

## 2. Proposed stack

- Next.js with the App Router and TypeScript.
- shadcn/ui for UI primitives and composed interface elements.
- Tailwind CSS through the shadcn setup.
- Recharts through the shadcn chart component for the usage trend visualization.
- Zod for validating and normalizing the JSON at the API boundary.
- Vitest for unit tests around data handling and metric calculations.
- ESLint and the standard Next.js TypeScript checks.
- npm as the package manager unless the generated project specifies another package manager.

The project will be initialized with:

```bash
npx shadcn@latest init --preset b1oVxsfY --template next
```

The shadcn/ui skill is already available in the local Codex skill catalog. When implementation begins, the project will still be verified with the shadcn CLI and all added components will follow the project’s generated aliases, base library, icon library, and Tailwind version.

## 3. Dataset findings

The supplied file currently contains:

- 241 records.
- Dates from `2026-10-01` through `2026-10-30`.
- Eight services: `auth-api`, `ledger`, `media-resize`, `notifications`, `payments-api`, `reports`, `search`, and `web-gateway`.
- Four regions.
- Fields: `date`, `service`, `region`, `requests`, `errors`, `p95_ms`, and `cost_usd`.

Issues found during inspection:

1. The expected shape is 30 days × 8 services = 240 service-day records, but the file has 241 rows.
2. The logical key `date + normalized service + region` is duplicated for `payments-api` on `2026-10-12`; the rows are identical.
3. A case-sensitive service mismatch exists on `2026-10-19`: `payments-api` and `Payments-API` represent the same service key but have different values. The service normalization step must make this visible and prevent a split filter option.
4. `p95_ms` is missing for `media-resize` on `2026-10-05` and `auth-api` on `2026-10-15`.
5. `cost_usd` is negative for `search` on `2026-10-09`.

These findings should be surfaced in the README and represented by tests. The UI should not silently present questionable values as if they were clean.

## 4. Data handling decisions

Create a server-side data module that owns loading, validation, normalization, deduplication, and metric calculations. The page and API should consume the same functions so they cannot disagree about totals.

### Validation and normalization

- Parse dates strictly as calendar dates and retain them as `YYYY-MM-DD` values for filtering and display.
- Trim service and region strings.
- Normalize service names case-insensitively to a canonical display key, so `Payments-API` becomes `payments-api`.
- Validate numeric fields as finite numbers.
- Treat missing `p95_ms` as unavailable rather than converting it to zero.
- Preserve the negative cost record in the raw-data diagnostics, but exclude it from cost totals and flag it as anomalous. This avoids presenting a negative charge as a real saving.
- Keep a diagnostics object containing warnings, dropped rows, deduplicated rows, and invalid values for API metadata and documentation.

### Duplicate policy

- Deduplicate identical records by normalized `date + service + region`.
- For conflicting records sharing the same logical key, do not silently aggregate them. Keep the first normalized record for the dashboard and report the conflict in diagnostics, or return a clear validation warning if the conflict is material.
- The `2026-10-12` identical duplicate should count once.
- The `2026-10-19` case mismatch should be treated as a conflict requiring a visible warning because the values differ after normalization.

### Metric definitions

Use explicit definitions in code and documentation:

- **Total requests:** sum of valid `requests` values in the current filter.
- **Error rate:** `sum(errors) / sum(requests) × 100`; do not average daily percentages.
- **p95 latency:** weighted aggregation is not mathematically valid for p95 values. Show the average of available daily p95 values as a clearly labeled average p95, and show `N/A` when no valid values exist. This approximation should be documented.
- **Cost:** sum only non-negative, valid costs; count excluded anomalous costs in diagnostics.
- **Trend:** compare the most recent available period with the preceding period of equal length. For the full 30-day view, compare the latest 7 days with the prior 7 days so the signal is actionable without being dominated by the entire history.
- **Needs attention:** a service should be highlighted when its recent error rate, latency, or request trend is materially worse than its prior comparison period. Thresholds must be constants, documented, and covered by tests.

## 5. API design

Use a Next.js App Router route handler:

```text
GET /api/usage
```

Supported query parameters:

```text
service=all|auth-api|ledger|...
from=YYYY-MM-DD
to=YYYY-MM-DD
search=optional text
```

The required implementation is the `service` filter. Date range and search are planned as low-risk stretch features.

Suggested response shape:

```json
{
  "data": [
    {
      "date": "2026-10-01",
      "service": "auth-api",
      "region": "ap-south-1",
      "requests": 179502,
      "errors": 263,
      "p95Ms": 89,
      "costUsd": 39.13
    }
  ],
  "filters": {
    "service": "all",
    "from": "2026-10-01",
    "to": "2026-10-30",
    "search": ""
  },
  "summary": {
    "totalRequests": 0,
    "errorRatePercent": 0,
    "averageP95Ms": 0,
    "costUsd": 0
  },
  "trend": {
    "currentLabel": "Latest 7 days",
    "previousLabel": "Previous 7 days",
    "requestChangePercent": 0,
    "errorRateChangePercent": 0,
    "averageP95ChangePercent": 0
  },
  "attention": [],
  "meta": {
    "availableServices": [],
    "availableRegions": [],
    "latestDataDate": "2026-10-30",
    "recordCount": 0,
    "warnings": []
  }
}
```

The exact response may be adjusted during implementation, but the API should return computed summaries rather than forcing the browser to duplicate business logic.

API behavior:

- Return `200` for valid filters, including an empty result set.
- Return `400` with a useful error body for malformed dates or an unknown invalid filter format.
- Return `500` only for unexpected server or data-loading failures.
- Set cache behavior appropriate for a local static dataset, while keeping the route easy to change to a database later.

## 6. Dashboard experience

### Page structure

Use one primary dashboard route:

```text
/
```

Suggested sections:

1. Header
   - Product title: “Service Usage Overview”.
   - Short explanation of the decision the page supports.
   - “Data through [latest date]” metadata.

2. Filter toolbar
   - shadcn `Select` or `Combobox` for service.
   - Optional date range controls.
   - Optional search input.
   - Clear filters action.

3. Summary cards
   - Total requests.
   - Error rate.
   - Average p95 latency.
   - Optional cost or recent request change, depending on what produces the clearest operational signal.

4. Attention callout
   - shadcn `Alert` showing the most concerning service or stating that no threshold has been crossed.
   - Explain the reason in plain language, such as increased error rate or declining requests.

5. Trend chart
   - Requests over time for the selected service or all services.
   - Use accessible labels and a useful empty state.

6. Service comparison table
   - One row per service.
   - Requests, error rate, average p95, recent change, and status.
   - Use shadcn `Table`, `Badge`, `Card`, `Alert`, `Select`, `Input`, `Skeleton`, and `Separator` components where appropriate.

### Visual direction

- Strict black, white, and gray theme.
- Use shadcn semantic tokens such as `bg-background`, `text-foreground`, `text-muted-foreground`, `border`, and `bg-muted` rather than hard-coded color utilities.
- Use contrast and typography to distinguish healthy, warning, and anomalous states; avoid depending only on color.
- Keep the page dense enough for an operations workflow but with clear grouping and whitespace.
- Use responsive layout behavior so the dashboard remains useful on a laptop or tablet.
- Use accessible headings, table headers, form labels, keyboard focus states, and screen-reader-friendly chart summaries.

## 7. Planned project structure

The generated Next.js project should evolve toward this structure:

```text
.
├── app/
│   ├── api/
│   │   └── usage/
│   │       └── route.ts
│   ├── page.tsx
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── dashboard/
│   │   ├── dashboard-shell.tsx
│   │   ├── filter-bar.tsx
│   │   ├── summary-cards.tsx
│   │   ├── attention-alert.tsx
│   │   ├── usage-chart.tsx
│   │   └── service-table.tsx
│   └── ui/
│       └── ...shadcn-generated components...
├── lib/
│   ├── usage-data.ts
│   ├── usage-schema.ts
│   ├── usage-metrics.ts
│   ├── usage-types.ts
│   └── utils.ts
├── data/
│   └── service-usage.json
├── tests/
│   ├── usage-data.test.ts
│   └── usage-metrics.test.ts
├── public/
├── README.md
├── PLAN.md
├── components.json
├── package.json
└── ...generated Next.js config files...
```

The initial JSON file will be moved into `data/` only if that matches the generated app layout and does not create unnecessary churn. The implementation should preserve the supplied data exactly in the repository and keep data transformations in `lib/`.

## 8. Testing plan

At minimum, add tests for:

- Parsing and validating a normal record.
- Normalizing `Payments-API` to `payments-api`.
- Deduplicating the identical `2026-10-12` record.
- Reporting the conflicting `2026-10-19` record.
- Preserving missing `p95_ms` as unavailable.
- Excluding the negative cost from cost totals while reporting a warning.
- Calculating error rate from total errors divided by total requests.
- Returning a filtered result for one service.
- Returning an empty but valid response when a date range has no records.
- Marking a service as needing attention when the configured threshold is crossed.

The test command should be documented and run before submission, together with linting and the production build.

## 9. Documentation plan

`README.md` should include:

- Project purpose and a short product walkthrough.
- Prerequisites.
- One-command local setup and run instructions.
- Available commands for development, linting, testing, and building.
- Environment variable information, explicitly stating that no secrets are required.
- Architecture overview.
- API endpoint, query parameters, response shape, status codes, and examples.
- Metric definitions and attention thresholds.
- Data-quality issues found and the handling decisions.
- Screenshots or a short usage walkthrough after implementation.
- Known limitations.
- One thing that would be changed with more time.

## 10. Implementation sequence

1. Initialize the Next.js app with the specified shadcn preset and Next template.
2. Verify the generated project with `npx shadcn@latest info` and inspect aliases, base library, icon library, Tailwind version, and theme tokens.
3. Add the required shadcn components after checking their current CLI docs.
4. Add typed data schemas, normalization, diagnostics, and metric functions.
5. Add unit tests for the data issues and calculations before wiring the UI.
6. Implement `GET /api/usage` with service filtering and validation.
7. Implement the dashboard shell, filters, summary cards, alert, chart, and table.
8. Add loading, empty, error, and anomaly states.
9. Apply the black/white/gray theme using semantic shadcn tokens.
10. Write `README.md` and API documentation.
11. Run tests, lint, type checks, production build, and a manual browser check.
12. Review the diff for secrets, unnecessary files, accessibility issues, and confusing metric labels.

## 11. Acceptance criteria

The implementation is ready for submission when:

- A fresh checkout can start the app with one documented command.
- The dashboard loads data through the local API route.
- A user can filter by service and see updated metrics and records.
- At least two useful decision metrics are visible and correctly calculated.
- The latest available data date is shown.
- The identified duplicate, missing latency values, case mismatch, and negative cost are handled and documented.
- The page has a clear self-generated attention signal or an explicit no-issues state.
- At least one or two meaningful tests pass.
- README documentation explains how to run and evaluate the API.
- No secrets, credentials, or employer code are committed.
- One limitation or future improvement is clearly stated.

## 12. Explicit future improvement

If more time were available, the first improvement would be to replace the approximate average of daily p95 values with a true percentile calculated from raw latency samples or a pre-aggregated percentile-compatible data source. Daily p95 values cannot be combined exactly without the underlying distribution.

