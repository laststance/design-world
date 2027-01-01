/**
 * Checks every distinct external source URL cited under `read`, `see`, `galleries` or `findIn` across entries,
 * decisions, systems, exhibitions, galleries and picks, and exits 1 when any link fails after retries.
 *
 * A bot wall's answer in place of the page (Cloudflare's 403 with `cf-mitigated: challenge`, AWS WAF's
 * `x-amzn-waf-action: challenge`) counts as "not read": it passes only on a host that `lib/source-links.ts` names with
 * the day a run met its wall, and the report names each such link; on any other host it fails, as plain 403 responses
 * do. It also exits 1 when a live entry has fewer than two sources under Read that the run read
 * ({@link entriesShortOfReadSources}), naming the entry's file and each source with its verdict (#822).
 *
 * Run it with `pnpm sources:links` (or on schedule in `.github/workflows/source-links.yml`). It asks the web, so it is
 * no part of `pnpm verify`, which runs offline. It changes no file.
 */
import { loadCatalog } from '../../lib/catalog.ts'
import {
  checkSourceLinks,
  collectSourceLinks,
  entriesShortOfReadSources,
  formatEntriesShortOfReadSources,
  formatSourceLinkReport,
  orderByHostSpread,
  type SourceFetchResponse,
  type SourceLink,
  type SourceLinkOutcome,
} from '../../lib/source-links.ts'

/** How many source URLs are checked at the same time. */
const CONCURRENCY = 8

/** How many times a transient HTTP status (408, 429, 5xx) or network error is retried. */
const RETRIES = 2

/** Milliseconds allowed for each HTTP request before aborting. */
const REQUEST_TIMEOUT_MS = 30_000

/** Base delay in milliseconds before retrying a transient failure. */
const RETRY_BASE_DELAY_MS = 1_000

/**
 * Fetches one source URL with redirects followed and returns its HTTP status and the bot walls' headers without
 * buffering the response body.
 *
 * @param url - The source URL to request.
 * @returns The final HTTP status code and the `cf-mitigated` and `x-amzn-waf-action` headers.
 */
async function fetchStatus(url: string): Promise<SourceFetchResponse> {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const cfMitigated = response.headers.get('cf-mitigated')
  const wafAction = response.headers.get('x-amzn-waf-action')
  // Release the response body stream immediately so sockets are reused cleanly
  await response.body?.cancel()
  return { status: response.status, cfMitigated, wafAction }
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

const catalog = loadCatalog()
const links: SourceLink[] = orderByHostSpread(collectSourceLinks(catalog))
const outcomes: SourceLinkOutcome[] = await checkSourceLinks(
  links,
  fetchStatus,
  {
    concurrency: CONCURRENCY,
    retries: RETRIES,
    wait: waitBeforeRetry,
  },
)
const shortEntries = entriesShortOfReadSources(catalog.entries, outcomes)
console.log(
  [
    formatSourceLinkReport(outcomes),
    formatEntriesShortOfReadSources(shortEntries),
  ]
    .filter((part) => part !== '')
    .join('\n'),
)
process.exit(
  outcomes.some((outcome) => outcome.verdict === 'failed') ||
    shortEntries.length > 0
    ? 1
    : 0,
)
