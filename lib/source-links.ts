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
  /** Value of the `x-amzn-waf-action` response header when AWS WAF answered with a challenge (a `202` with no body). */
  readonly wafAction?: string | null
}

/**
 * What a run made of one source link.
 *
 * - `read`: the host answered with the page (a 2xx that no bot wall sent).
 * - `not read`: the bot wall of a host of {@link BOT_WALL_HOSTS} answered in place of the page, so the run passes it
 *   and names it.
 * - `failed`: anything else, a bot wall of any other host among them.
 */
type SourceLinkVerdict = 'read' | 'not read' | 'failed'

/** The classified outcome of checking one source URL. */
export interface SourceLinkOutcome {
  /** The checked address. */
  readonly url: string
  /** Every content file that cites this address. */
  readonly files: readonly string[]
  /** The final HTTP status code, or `null` when the request failed before an HTTP response arrived. */
  readonly status: number | null
  /** Whether the page was read, stood behind a known bot wall, or failed. */
  readonly verdict: SourceLinkVerdict
  /** A short description of the final HTTP status or network error. */
  readonly reason: string
}

/** A host whose bot wall a run of the link check met in place of its pages. */
interface BotWallHost {
  /** The host's name, as `new URL(url).hostname` gives it. */
  readonly host: string
  /** The day (Japan time, `YYYY-MM-DD`) of the record that shows a run meeting the wall. */
  readonly seen: string
}

/**
 * The hosts whose bot wall answers the link check in place of their pages, each with the day a run met it. A wall's
 * answer from one of them passes as "not read", and the log names each such link; a wall's answer from any other host
 * fails the run, so that a new wall is seen and either added here with its day or the source replaced (#468). Before,
 * a Cloudflare challenge passed on any host, a dead page behind one too. The records of the days: land-book.com in
 * #441, dribbble.com (AWS WAF, a `202` with no body) in the audit of #468, pageflows.com in run 48818116792 of the Source
 * links workflow (its wall comes and goes: run 48812278857 an hour before read its 7 pages), the other three in run
 * 48812278857, whose runner met Cloudflare on every one of NameThatUI's 113 addresses, and docs.blender.org in run
 * 48950465922 (#867; runs 48945554486 and 48946438390 an hour before read its page).
 */
export const BOT_WALL_HOSTS: readonly BotWallHost[] = [
  { host: 'design.tutsplus.com', seen: '2026-12-12' },
  { host: 'docs.blender.org', seen: '2026-12-12' },
  { host: 'dribbble.com', seen: '2026-12-09' },
  { host: 'land-book.com', seen: '2026-12-09' },
  { host: 'namethatui.com', seen: '2026-12-12' },
  { host: 'pageflows.com', seen: '2026-12-12' },
  { host: 'webdesign.tutsplus.com', seen: '2026-12-12' },
]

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
  readonly verdict: SourceLinkVerdict
  readonly retryable: boolean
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
 * `scripts/sources/check-source-links.ts` (`pnpm sources:links`) calls it so every distinct URL is checked once and any failure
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
 * Extracts the host key used to group URLs when spreading requests across hosts, and to find a host's bot wall in
 * {@link BOT_WALL_HOSTS}.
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
 * `scripts/sources/check-source-links.ts` passes {@link collectSourceLinks}'s result through it before running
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
 * Reports whether a header's value holds the `challenge` token, as Cloudflare's `cf-mitigated` and AWS WAF's
 * `x-amzn-waf-action` write it.
 *
 * @param header - The raw response header, if present.
 * @returns `true` only when the header contains the `challenge` token, in any case.
 */
function saysChallenge(header: string | null | undefined): boolean {
  // A missing header means no bot wall stood in front of the page
  if (header === null || header === undefined) {
    return false
  }
  return header
    .split(/[,\s]+/u)
    .some((token) => token.toLowerCase() === 'challenge')
}

/**
 * Names the bot wall that answered in place of the page: Cloudflare's (a `403` with `cf-mitigated: challenge`) or AWS
 * WAF's (`x-amzn-waf-action: challenge`, which Dribbble sends with a `202` and no body).
 *
 * @param response - The final HTTP status and the two headers of the response.
 * @returns The wall's name, or `null` when the host itself answered.
 */
function botWallOf(response: SourceFetchResponse): string | null {
  // Cloudflare challenges a client it takes for a bot with a 403 that carries the header
  if (response.status === 403 && saysChallenge(response.cfMitigated)) {
    return 'Cloudflare challenge'
  }
  // AWS WAF's challenge comes with a 2xx, so the header alone tells it from the page
  if (saysChallenge(response.wafAction)) {
    return 'AWS WAF challenge'
  }
  return null
}

/**
 * Tells whether an address is on a host of {@link BOT_WALL_HOSTS}.
 *
 * @param url - The address that was asked.
 * @returns Whether a run has met the bot wall of its host.
 */
function isBotWallHost(url: string): boolean {
  const host = hostOf(url)
  return BOT_WALL_HOSTS.some((botWallHost) => botWallHost.host === host)
}

/**
 * Tells whether the bot wall of a host of {@link BOT_WALL_HOSTS} answered in place of a page, so that a script reading
 * the page knows it was not read, as the link check knows it, rather than failing on the wall's status.
 *
 * `scripts/sources/fetch-slowly.ts` calls it for each page that `pnpm namethatui:runs --check` and `pnpm vocab:runs --check`
 * fetch again on the weekly Source links run (#606), whose runner meets Cloudflare on every NameThatUI page.
 *
 * @param url - The address that was asked.
 * @param response - The final HTTP status and the bot walls' headers.
 * @returns Whether a known host's wall answered; a wall of any other host, or the page itself, is not one.
 *
 * @example
 * ```ts
 * isBehindKnownBotWall('https://namethatui.com/web/tabs', { status: 403, cfMitigated: 'challenge' }) // => true
 * ```
 */
export function isBehindKnownBotWall(
  url: string,
  response: SourceFetchResponse,
): boolean {
  return botWallOf(response) !== null && isBotWallHost(url)
}

/**
 * Classifies an HTTP response as read, not read behind a known bot wall, transiently retryable, or failing.
 *
 * @param url - The address that was asked, whose host decides whether a bot wall's answer passes unread.
 * @param response - The final HTTP status and the bot walls' headers returned by the server.
 * @returns What the run makes of the link, whether retrying makes sense, and a short label.
 */
function classifyHttpResponse(
  url: string,
  response: SourceFetchResponse,
): StatusVerdict {
  const { status } = response
  const wall = botWallOf(response)
  // A bot wall answered: the page was not read, which passes only on a host whose wall a run has met before
  if (wall !== null) {
    return isBotWallHost(url)
      ? {
          verdict: 'not read',
          retryable: false,
          reason: `HTTP ${status} (${wall})`,
        }
      : {
          verdict: 'failed',
          retryable: false,
          reason: `HTTP ${status} (${wall} of a host that BOT_WALL_HOSTS does not name)`,
        }
  }
  // Any other 2xx response after following redirects is the page itself
  if (status >= 200 && status < 300) {
    return { verdict: 'read', retryable: false, reason: `HTTP ${status}` }
  }
  const retryable = status === 408 || status === 429 || status >= 500
  return { verdict: 'failed', retryable, reason: `HTTP ${status}` }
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
      const { verdict, retryable, reason } = classifyHttpResponse(
        link.url,
        response,
      )
      // Return immediately when the link did not fail, cannot benefit from a retry, or has no retries left
      if (verdict !== 'failed' || !retryable || attempt >= retries) {
        return {
          url: link.url,
          files: link.files,
          status: response.status,
          verdict,
          reason,
        }
      }
    } catch (error) {
      // Return the network failure once all retry attempts have been spent
      if (attempt >= retries) {
        return {
          url: link.url,
          files: link.files,
          status: null,
          verdict: 'failed',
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
 * `scripts/sources/check-source-links.ts` (`pnpm sources:links`) calls it against all catalog source links.
 *
 * @param links - The source links to check, in the order workers should pull them.
 * @param fetchStatus - Fetches one URL and resolves to its final HTTP status and the bot walls' headers.
 * @param options - Optional concurrency, retry count and retry delay callback.
 * @returns One classified outcome per link, sorted by URL.
 *
 * @example
 * ```ts
 * const outcomes = await checkSourceLinks(links, async () => ({ status: 200 }))
 * outcomes.every((outcome) => outcome.verdict === 'read') // => true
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
 * `scripts/sources/check-source-links.ts` prints its output before exiting with status 0 or 1.
 *
 * A link behind a known bot wall was never read, so the report names each one, so that a reader of the log sees which
 * sources nobody looked at.
 *
 * @param outcomes - The classified outcomes returned by {@link checkSourceLinks}.
 * @returns A human-readable summary, followed by one line per failing URL and its citing files, then a heading and one
 * line per URL that was not read, with its citing files.
 *
 * @example
 * ```ts
 * formatSourceLinkReport([{ url: 'https://example.com', files: ['a.mdx'], status: 200, verdict: 'read', reason: 'HTTP 200' }])
 * // => 'Checked 1 distinct source links: 1 read, 0 not read, 0 failed.'
 * ```
 */
export function formatSourceLinkReport(
  outcomes: readonly SourceLinkOutcome[],
): string {
  const withVerdict = (verdict: SourceLinkVerdict): SourceLinkOutcome[] =>
    outcomes.filter((outcome) => outcome.verdict === verdict)
  const read = withVerdict('read')
  const notRead = withVerdict('not read')
  const failures = withVerdict('failed')
  const summary = `Checked ${outcomes.length} distinct source links: ${read.length} read, ${notRead.length} not read, ${failures.length} failed.`
  const lineOf = (outcome: SourceLinkOutcome): string =>
    `- [${outcome.reason}] ${outcome.url} (cited in ${outcome.files.join(', ')})`
  return [
    summary,
    ...failures.map(lineOf),
    // The links behind a known wall get a heading of their own, so that none reads as a failure or as read
    ...(notRead.length > 0
      ? [
          `Not read: a bot wall of a host that BOT_WALL_HOSTS names answered in place of the page (${notRead.length}):`,
          ...notRead.map(lineOf),
        ]
      : []),
  ].join('\n')
}

/**
 * How many sources under Read a live entry must have that a run of the link check read: two, as `PRODUCT_GOAL.md` asks
 * of every entry (two or more sources that pass the CI link check). A source that a bot wall kept from the runner is
 * not read, so the run cannot vouch for it (#822: ten entries stood on one source the run could read and one on
 * NameThatUI, whose every page Cloudflare challenges on GitHub's runner).
 */
const READ_SOURCES_PER_ENTRY = 2

/** One source under Read of an entry, and what a run made of it. */
interface ReadSourceVerdict {
  readonly url: string
  readonly verdict: SourceLinkVerdict
}

/** A live entry with fewer than {@link READ_SOURCES_PER_ENTRY} sources under Read that the run read. */
interface EntryShortOfReadSources {
  /** The entry's content file. */
  readonly file: string
  /** Each of its sources under Read, in its order, with the run's verdict. */
  readonly sources: readonly ReadSourceVerdict[]
}

/**
 * Finds the live entries that have fewer than {@link READ_SOURCES_PER_ENTRY} distinct pages under Read whose verdict
 * is `read` (two parts of one page are one page), so that no entry stands on one source the run can see.
 *
 * `scripts/sources/check-source-links.ts` (`pnpm sources:links`) calls it with the catalog's entries once every link has its
 * verdict, and fails the run when it finds one.
 *
 * @param entries - The live entries, each with its file and its sources under Read.
 * @param outcomes - The run's outcomes ({@link checkSourceLinks}), one for each distinct address.
 * @returns Each entry short of read sources, in the order given, with every source under Read and its verdict; an
 * address the run did not ask counts as failed.
 *
 * @example
 * ```ts
 * entriesShortOfReadSources(catalog.entries, outcomes)
 * // => [{ file: 'content/atlas/components/rule.mdx', sources: [{ url: 'https://namethatui.com/web/divider', verdict: 'not read' }, …] }]
 * ```
 */
export function entriesShortOfReadSources(
  entries: readonly ReadSourcedPage[],
  outcomes: readonly SourceLinkOutcome[],
): EntryShortOfReadSources[] {
  const verdictByUrl = new Map(
    outcomes.map(({ url, verdict }) => [url, verdict]),
  )
  return entries.flatMap((entry) => {
    const sources = entry.read.map(({ url }) => ({
      url,
      verdict: verdictByUrl.get(url) ?? 'failed',
    }))
    // One page cited twice, with or without a part of it (`#examples`), is one source
    const readUrls = new Set(
      sources
        .filter(({ verdict }) => verdict === 'read')
        .map(({ url }) => url.replace(/#.*$/u, '')),
    )
    return readUrls.size >= READ_SOURCES_PER_ENTRY
      ? []
      : [{ file: entry.file, sources }]
  })
}

/**
 * Writes the entries short of read sources for the log of a run: a heading with their count, then one line for each
 * entry with its file and every source under Read with the run's verdict.
 *
 * `scripts/sources/check-source-links.ts` prints it after {@link formatSourceLinkReport} when an entry is short.
 *
 * @param entries - What {@link entriesShortOfReadSources} found.
 * @returns The lines; an empty text when no entry is short.
 *
 * @example
 * ```ts
 * formatEntriesShortOfReadSources([{ file: 'content/atlas/components/rule.mdx', sources: [...] }])
 * // => 'Entries with fewer than 2 sources under Read that the run read (1):\n- content/atlas/components/rule.mdx: …'
 * ```
 */
export function formatEntriesShortOfReadSources(
  entries: readonly EntryShortOfReadSources[],
): string {
  // No entry short of read sources leaves the log as it was
  if (entries.length === 0) {
    return ''
  }
  return [
    `Entries with fewer than ${READ_SOURCES_PER_ENTRY} sources under Read that the run read (${entries.length}):`,
    ...entries.map(
      ({ file, sources }) =>
        `- ${file}: ${sources.map(({ url, verdict }) => `${url} (${verdict})`).join(', ')}`,
    ),
  ].join('\n')
}
