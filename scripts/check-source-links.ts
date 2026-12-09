/**
 * Checks every distinct external source URL cited under `read`, `see`, `galleries` or `findIn` across entries,
 * decisions, systems, exhibitions, galleries and picks, and exits 1 when any link fails after retries.
 *
 * A 403 carrying Cloudflare's `cf-mitigated: challenge` header is classified as a bot challenge rather than a dead
 * link, and the report names each such link, which nobody read; plain 403 responses still fail.
 *
 * Run it with `pnpm sources:links` (or on schedule in `.github/workflows/source-links.yml`). It asks the web, so it is
 * no part of `pnpm verify`, which runs offline. It changes no file.
 */
import { loadCatalog } from '../lib/catalog.ts'
import {
  checkSourceLinks,
  collectSourceLinks,
  formatSourceLinkReport,
  orderByHostSpread,
  type SourceFetchResponse,
  type SourceLink,
  type SourceLinkOutcome,
} from '../lib/source-links.ts'

/** How many source URLs are checked at the same time. */
const CONCURRENCY = 8

/** How many times a transient HTTP status (408, 429, 5xx) or network error is retried. */
const RETRIES = 2

/** Milliseconds allowed for each HTTP request before aborting. */
const REQUEST_TIMEOUT_MS = 30_000

/** Base delay in milliseconds before retrying a transient failure. */
const RETRY_BASE_DELAY_MS = 1_000

/**
 * Fetches one source URL with redirects followed and returns its HTTP status and Cloudflare challenge header without
 * buffering the response body.
 *
 * @param url - The source URL to request.
 * @returns The final HTTP status code and optional `cf-mitigated` header.
 */
async function fetchStatus(url: string): Promise<SourceFetchResponse> {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const cfMitigated = response.headers.get('cf-mitigated')
  // Release the response body stream immediately so sockets are reused cleanly
  await response.body?.cancel()
  return { status: response.status, cfMitigated }
}

/**
 * Waits briefly with linear backoff between retry attempts.
 *
 * @param attempt - Zero-based retry index.
 */
async function waitBeforeRetry(attempt: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, RETRY_BASE_DELAY_MS * (attempt + 1))
  })
}

const links: SourceLink[] = orderByHostSpread(collectSourceLinks(loadCatalog()))
const outcomes: SourceLinkOutcome[] = await checkSourceLinks(
  links,
  fetchStatus,
  {
    concurrency: CONCURRENCY,
    retries: RETRIES,
    wait: waitBeforeRetry,
  },
)
console.log(formatSourceLinkReport(outcomes))
process.exit(outcomes.every((outcome) => outcome.ok) ? 0 : 1)
