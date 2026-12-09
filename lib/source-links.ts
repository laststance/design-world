/** A page holding a `read` source list. */
interface ReadSourcedPage {
  readonly file: string
  readonly read: readonly { readonly url: string }[]
}

/** An entry holding both `read` and `see` source lists. */
interface EntrySourcedPage extends ReadSourcedPage {
  readonly see: readonly { readonly url: string }[]
}

/** An external gallery listed on the Galleries index page. */
interface GallerySourcedItem {
  readonly url: string
}

/** A pick page holding external example links under `findIn`. */
interface PickSourcedPage {
  readonly file: string
  readonly findIn: readonly { readonly url: string }[]
}

/** The catalog slices that cite external sources under `read`, `see`, `galleries` or `findIn`. */
interface SourcedCatalog {
  readonly entries: readonly EntrySourcedPage[]
  readonly decisions: readonly ReadSourcedPage[]
  readonly systems: readonly ReadSourcedPage[]
  readonly exhibitions: readonly ReadSourcedPage[]
  readonly galleries?: readonly GallerySourcedItem[]
  readonly picks?: readonly PickSourcedPage[]
}

/** The content file that lists the site's galleries. */
const GALLERIES_INDEX_FILE = 'content/galleries/index.mdx'

/** One distinct source URL collected from the catalog, with every page file that cites it. */
export interface SourceLink {
  /** The source address to check. */
  readonly url: string
  /** Every content file that cites this address, sorted. */
  readonly files: readonly string[]
}

/** The HTTP response facts {@link checkSourceLinks} inspects to classify one URL. */
export interface SourceFetchResponse {
  /** The final HTTP status code after following redirects. */
  readonly status: number
  /** Value of the `cf-mitigated` response header when Cloudflare answered with a challenge. */
  readonly cfMitigated?: string | null
}

/** The classified outcome of checking one source URL. */
export interface SourceLinkOutcome {
  /** The checked address. */
  readonly url: string
  /** Every content file that cites this address. */
  readonly files: readonly string[]
  /** The final HTTP status code, or `null` when the request failed before an HTTP response arrived. */
  readonly status: number | null
  /** Whether the source passed the check (2xx response or a verified Cloudflare bot challenge on 403). */
  readonly ok: boolean
  /** Whether the passing result came from a Cloudflare 403 bot-challenge header rather than a 2xx response. */
  readonly challenged: boolean
  /** A short description of the final HTTP status or network error. */
  readonly reason: string
}

/** Options controlling concurrency, retries and retry waits for {@link checkSourceLinks}. */
interface CheckSourceLinksOptions {
  /** How many requests run at the same time; defaults to 8. */
  readonly concurrency?: number
  /** How many times a transient status or network error is retried; defaults to 2. */
  readonly retries?: number
  /** Waits before retry attempt `attempt` (0-based); no wait unless given. */
  readonly wait?: (attempt: number) => Promise<void>
}

/** What a status classifier decides for an HTTP response. */
interface StatusVerdict {
  readonly ok: boolean
  readonly retryable: boolean
  readonly challenged: boolean
  readonly reason: string
}

/** Default number of concurrent link checks. */
const DEFAULT_CONCURRENCY = 8

/** Default number of retries on transient HTTP statuses or network errors. */
const DEFAULT_RETRIES = 2

/**
 * Collects every distinct external URL cited under `read`, `see`, `galleries` or `findIn` across entries, decisions,
 * systems, exhibitions, galleries and picks, paired with every content file that cites it.
 *
 * `scripts/check-source-links.ts` (`pnpm sources:links`) calls it so every distinct URL is checked once and any failure
 * names every page citing that URL.
 *
 * @param catalog - The loaded catalog (its entries, decisions, systems, exhibitions, galleries and picks).
 * @returns Distinct source links sorted by URL, each with its citing files sorted.
 *
 * @example
 * ```ts
 * collectSourceLinks(catalog)[0]?.url // => 'https://atlassian.design/...'
 * ```
 */
export function collectSourceLinks(catalog: SourcedCatalog): SourceLink[] {
  const filesByUrl = new Map<string, Set<string>>()
  const record = (file: string, urls: readonly string[]): void => {
    // Each cited URL adds the citing file to its deduplicated set
    for (const url of urls) {
      const files = filesByUrl.get(url) ?? new Set<string>()
      files.add(file)
      filesByUrl.set(url, files)
    }
  }
  // Entries hold both read and see source lists
  for (const entry of catalog.entries) {
    record(entry.file, [
      ...entry.read.map(({ url }) => url),
      ...entry.see.map(({ url }) => url),
    ])
  }
  // Decisions, systems and exhibitions hold read source lists
  for (const page of [
    ...catalog.decisions,
    ...catalog.systems,
    ...catalog.exhibitions,
  ]) {
    record(
      page.file,
      page.read.map(({ url }) => url),
    )
  }
  // Galleries live in the Galleries index frontmatter
  if (catalog.galleries !== undefined) {
    record(
      GALLERIES_INDEX_FILE,
      catalog.galleries.map(({ url }) => url),
    )
  }
  // Picks hold external gallery links under findIn
  for (const pick of catalog.picks ?? []) {
    record(
      pick.file,
      pick.findIn.map(({ url }) => url),
    )
  }
  return [...filesByUrl.entries()]
    .toSorted(([first], [second]) => first.localeCompare(second))
    .map(([url, files]) => ({
      url,
      files: [...files].toSorted(),
    }))
}

/**
 * Extracts the host key used to group URLs when spreading requests across hosts.
 *
 * @param url - A source URL.
 * @returns The lowercased hostname, or the URL itself when unparseable.
 */
function hostOf(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.toLowerCase() : url
}

/**
 * Orders source links round-robin across hosts so concurrent requests do not burst against one server at a time.
 *
 * `scripts/check-source-links.ts` passes {@link collectSourceLinks}'s result through it before running
 * {@link checkSourceLinks}, keeping the schedule deterministic while avoiding rate limits.
 *
 * @param links - The source links to schedule.
 * @returns The same links interleaved one per host per round.
 *
 * @example
 * ```ts
 * orderByHostSpread([a1, a2, b1]).map(({ url }) => url) // => [a1.url, b1.url, a2.url]
 * ```
 */
export function orderByHostSpread(links: readonly SourceLink[]): SourceLink[] {
  const byHost = new Map<string, SourceLink[]>()
  // Group links by host while keeping their input order inside each host
  for (const link of links) {
    const host = hostOf(link.url)
    const bucket = byHost.get(host) ?? []
    bucket.push(link)
    byHost.set(host, bucket)
  }
  const hosts = [...byHost.keys()].toSorted()
  const ordered: SourceLink[] = []
  let round = 0
  // Take one link from each host in turn until every host bucket is drained
  while (ordered.length < links.length) {
    // Visit hosts in deterministic order on each round
    for (const host of hosts) {
      const link = byHost.get(host)?.[round]
      // Skip hosts whose shorter list has already finished
      if (link !== undefined) {
        ordered.push(link)
      }
    }
    round += 1
  }
  return ordered
}

/**
 * Reports whether a `cf-mitigated` header signals a Cloudflare bot challenge.
 *
 * @param cfMitigated - The raw `cf-mitigated` response header, if present.
 * @returns `true` only when the header contains the `challenge` token.
 */
function isCloudflareChallenge(
  cfMitigated: string | null | undefined,
): boolean {
  // Missing header means the 403 came from origin access control, not a Cloudflare bot challenge
  if (cfMitigated === null || cfMitigated === undefined) {
    return false
  }
  return cfMitigated
    .split(/[,\s]+/u)
    .some((token) => token.toLowerCase() === 'challenge')
}

/**
 * Classifies an HTTP response as passing, a verified Cloudflare bot challenge, transiently retryable, or permanently failing.
 *
 * @param response - The final HTTP status and optional `cf-mitigated` header returned by the server.
 * @returns Whether the link passed, whether retrying makes sense, whether it was Cloudflare-challenged, and a short label.
 */
function classifyHttpResponse(response: SourceFetchResponse): StatusVerdict {
  const { status, cfMitigated } = response
  // Any 2xx response after following redirects confirms the source is live
  if (status >= 200 && status < 300) {
    return {
      ok: true,
      retryable: false,
      challenged: false,
      reason: `HTTP ${status}`,
    }
  }
  // Cloudflare challenges non-browser clients with 403 + cf-mitigated: challenge while real browsers load the page
  if (status === 403 && isCloudflareChallenge(cfMitigated)) {
    return {
      ok: true,
      retryable: false,
      challenged: true,
      reason: 'HTTP 403 (Cloudflare challenge)',
    }
  }
  const retryable = status === 408 || status === 429 || status >= 500
  return { ok: false, retryable, challenged: false, reason: `HTTP ${status}` }
}

/**
 * Formats a thrown fetch error into a short diagnostic string, including its underlying cause when present.
 *
 * @param error - The thrown value.
 * @returns A concise error description.
 */
function errorReasonOf(error: unknown): string {
  // Include cause message when Node's fetch wraps a socket or timeout error inside "fetch failed"
  if (error instanceof Error) {
    return error.cause instanceof Error
      ? `${error.message}: ${error.cause.message}`
      : error.message
  }
  return String(error)
}

/**
 * Checks a single source link, retrying transient HTTP statuses (408, 429, 5xx) and network errors.
 *
 * @param link - The source link to check.
 * @param fetchStatus - Fetches the URL and returns its HTTP status code.
 * @param retries - Maximum number of retry attempts after the first try.
 * @param wait - Optional delay function invoked before each retry.
 * @returns The classified outcome for this link.
 */
async function checkOneLink(
  link: SourceLink,
  fetchStatus: (url: string) => Promise<SourceFetchResponse>,
  retries: number,
  wait?: (attempt: number) => Promise<void>,
): Promise<SourceLinkOutcome> {
  let attempt = 0
  // Loop until the request succeeds, fails non-retryably, or spends all retries
  while (true) {
    try {
      const response = await fetchStatus(link.url)
      const verdict = classifyHttpResponse(response)
      // Return immediately when the link succeeds, cannot benefit from a retry, or has no retries left
      if (verdict.ok || !verdict.retryable || attempt >= retries) {
        return {
          url: link.url,
          files: link.files,
          status: response.status,
          ok: verdict.ok,
          challenged: verdict.challenged,
          reason: verdict.reason,
        }
      }
    } catch (error) {
      // Return the network failure once all retry attempts have been spent
      if (attempt >= retries) {
        return {
          url: link.url,
          files: link.files,
          status: null,
          ok: false,
          challenged: false,
          reason: errorReasonOf(error),
        }
      }
    }
    // Pause before the next retry when the caller supplies a backoff wait
    if (wait !== undefined) {
      await wait(attempt)
    }
    attempt += 1
  }
}

/**
 * Checks every source link using a bounded worker pool and returns outcomes sorted by URL.
 *
 * `scripts/check-source-links.ts` (`pnpm sources:links`) calls it against all catalog source links.
 *
 * @param links - The source links to check, in the order workers should pull them.
 * @param fetchStatus - Fetches one URL and resolves to its final HTTP status and optional challenge header.
 * @param options - Optional concurrency, retry count and retry delay callback.
 * @returns One classified outcome per link, sorted by URL.
 *
 * @example
 * ```ts
 * const outcomes = await checkSourceLinks(links, async () => ({ status: 200 }))
 * outcomes.every((outcome) => outcome.ok) // => true
 * ```
 */
export async function checkSourceLinks(
  links: readonly SourceLink[],
  fetchStatus: (url: string) => Promise<SourceFetchResponse>,
  options: CheckSourceLinksOptions = {},
): Promise<SourceLinkOutcome[]> {
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY)
  const retries = Math.max(0, options.retries ?? DEFAULT_RETRIES)
  const outcomes: SourceLinkOutcome[] = []
  let nextIndex = 0
  const workerCount = Math.min(concurrency, links.length)
  const runWorker = async (): Promise<void> => {
    // Pull the next unchecked link until the queue is exhausted
    while (nextIndex < links.length) {
      const current = links[nextIndex]
      nextIndex += 1
      // Type guard for indexed access
      if (current !== undefined) {
        outcomes.push(
          await checkOneLink(current, fetchStatus, retries, options.wait),
        )
      }
    }
  }
  await Promise.all(Array.from({ length: workerCount }, runWorker))
  return outcomes.toSorted((first, second) =>
    first.url.localeCompare(second.url),
  )
}

/**
 * Formats the summary and failure lines of a source link check run for terminal or CI logs.
 *
 * `scripts/check-source-links.ts` prints its output before exiting with status 0 or 1.
 *
 * A link that passed as a Cloudflare challenge was never read, so the report names each one, so that a reader of the
 * log sees which sources nobody looked at.
 *
 * @param outcomes - The classified outcomes returned by {@link checkSourceLinks}.
 * @returns A human-readable summary, followed by one line per failing URL and its citing files, then a heading and one
 * line per URL that passed as a Cloudflare challenge, with its citing files.
 *
 * @example
 * ```ts
 * formatSourceLinkReport([{ url: 'https://example.com', files: ['a.mdx'], status: 200, ok: true, challenged: false, reason: 'HTTP 200' }])
 * // => 'Checked 1 distinct source links: 1 ok, 0 failed.'
 * ```
 */
export function formatSourceLinkReport(
  outcomes: readonly SourceLinkOutcome[],
): string {
  const failures = outcomes.filter((outcome) => !outcome.ok)
  const passed = outcomes.length - failures.length
  const challenged = outcomes.filter(
    (outcome) => outcome.ok && outcome.challenged,
  )
  const okSummary =
    challenged.length > 0
      ? `${passed} ok (${challenged.length} Cloudflare challenge)`
      : `${passed} ok`
  const summary = `Checked ${outcomes.length} distinct source links: ${okSummary}, ${failures.length} failed.`
  const lineOf = (outcome: SourceLinkOutcome): string =>
    `- [${outcome.reason}] ${outcome.url} (cited in ${outcome.files.join(', ')})`
  return [
    summary,
    ...failures.map(lineOf),
    // The challenged links get a heading of their own, so that none reads as a failure
    ...(challenged.length > 0
      ? [
          `Passed as a Cloudflare challenge, so nobody read the page (${challenged.length}):`,
          ...challenged.map(lineOf),
        ]
      : []),
  ].join('\n')
}
