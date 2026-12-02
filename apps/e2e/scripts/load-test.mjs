#!/usr/bin/env node
/**
 * QA-008: a short load test of the public API, which serves every page view.
 *
 *   node scripts/load-test.mjs [apiBaseUrl] [seconds]
 *
 * Defaults to http://localhost:4000/api/v1 for 10 seconds per endpoint at 20 concurrent
 * connections. Fails if any request errors or the 99th-percentile latency passes the budget.
 * Point it only at your own local or staging API, never at production during business hours.
 */
import autocannon from 'autocannon';

const base = (process.argv[2] ?? 'http://localhost:4000/api/v1').replace(/\/$/, '');
const duration = Number(process.argv[3] ?? 10);
const P99_BUDGET_MS = 500;

const first = await fetch(`${base}/vehicles?limit=1`).then((r) => r.json());
const slug = first?.data?.[0]?.slug;
const endpoints = [
  '/vehicles?limit=12',
  '/vehicles?make=toyota&sort=price_asc',
  '/vehicles/featured',
  '/settings/public',
  '/categories',
  ...(slug ? [`/vehicles/${slug}`] : []),
];

let failed = false;
console.log(`Load test: ${base}, ${duration}s per endpoint, 20 connections\n`);
console.log(
  'endpoint'.padEnd(42),
  'req/s'.padStart(8),
  'p50 ms'.padStart(8),
  'p99 ms'.padStart(8),
  'errors'.padStart(8),
);
for (const path of endpoints) {
  const result = await autocannon({ url: `${base}${path}`, connections: 20, duration });
  const errors = result.errors + result.timeouts + result.non2xx;
  const bad = errors > 0 || result.latency.p99 > P99_BUDGET_MS;
  failed ||= bad;
  console.log(
    path.padEnd(42),
    String(Math.round(result.requests.average)).padStart(8),
    String(result.latency.p50).padStart(8),
    String(result.latency.p99).padStart(8),
    String(errors).padStart(8),
    bad ? '  ← over budget' : '',
  );
}
console.log(
  failed
    ? `\nFAILED: errors, or p99 above ${P99_BUDGET_MS} ms.`
    : `\nWithin budget (p99 ≤ ${P99_BUDGET_MS} ms, no errors).`,
);
process.exit(failed ? 1 : 0);
