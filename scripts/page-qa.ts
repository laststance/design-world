import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

import { z } from 'zod'

import { PRODUCTION_ADDRESS } from './live-site.ts'

/** The three engines Page QA opens every address in. */
const QA_ENGINES = ['chromium', 'firefox', 'webkit'] as const

/** One of the engines of Page QA. */
export type QaEngine = (typeof QA_ENGINES)[number]

/** The width of a phone's window that Page QA opens every address at, in pixels. */
const QA_PHONE_WIDTH_PX = 390

/** The width of a tablet's window, and of a narrow desktop window, that Page QA opens every address at, in pixels. */
const QA_TABLET_WIDTH_PX = 768

/** The width of a laptop's window that Page QA opens every address at, in pixels. */
const QA_LAPTOP_WIDTH_PX = 1280

/** The pointer a window of Page QA has: a touch screen's, which is coarse, or a mouse's, which is fine. */
type QaPointer = 'touch' | 'mouse'

/** One window Page QA opens every address in: how wide it is, and which pointer it has. */
interface QaWindow {
  readonly width: number
  readonly pointer: QaPointer
}

/**
 * The windows Page QA opens every address in: a phone (390 px, touch), a tablet (768 px, touch), a desktop window as
 * narrow as the tablet (768 px, mouse) and a laptop (1280 px, mouse). A width is never judged in a desktop window alone,
 * nor in a touch window alone: 768 px is a tablet's width and a narrow desktop window's, and a page can fit with one
 * pointer and not with the other (#507).
 */
export const QA_WINDOWS: readonly QaWindow[] = [
  { width: QA_PHONE_WIDTH_PX, pointer: 'touch' },
  { width: QA_TABLET_WIDTH_PX, pointer: 'touch' },
  { width: QA_TABLET_WIDTH_PX, pointer: 'mouse' },
  { width: QA_LAPTOP_WIDTH_PX, pointer: 'mouse' },
]

/**
 * Names a window in a line of the report: its width and its pointer.
 *
 * The runner's log and the problems of a result call it, so that a fault found at 768 px says which of the two windows
 * of that width it showed in.
 *
 * @param qaWindow - The window, or a failure, which names its window.
 * @returns The width in pixels and the pointer.
 *
 * @example
 * ```ts
 * windowName({ width: 768, pointer: 'mouse' }) // => '768 px mouse'
 * ```
 */
export function windowName(qaWindow: QaWindow): string {
  return `${String(qaWindow.width)} px ${qaWindow.pointer}`
}

/** The height of the window Page QA opens a page in, in pixels. */
const QA_WINDOW_HEIGHT_PX = 844

/** The pixels of a phone's screen for each CSS pixel: an iPhone 15's. */
const QA_PHONE_DEVICE_SCALE_FACTOR = 3

/** The options of the window one engine opens the pages of one window of the QA in. */
interface QaContextOptions {
  readonly viewport: { readonly width: number; readonly height: number }
  /** A phone's layout viewport and meta viewport handling; Firefox has none. */
  readonly isMobile?: boolean
  /** A touch screen: its pointer is coarse, and the site's links and tabs take their touch layout. */
  readonly hasTouch?: boolean
  readonly deviceScaleFactor?: number
}

/**
 * Says how Page QA opens one of its windows in one engine. A window with a mouse is a desktop window, whose pointer is
 * fine. The phone's window is opened as a phone: a desktop window 390 px wide has a fine pointer, and a page that is
 * wider only on a touch screen (a link that is made a 44 px target and cannot break a long word, found on 2026-12-06)
 * reads as sound in it. Chromium and WebKit get a mobile window with a touch screen; Firefox, whose Playwright build has
 * no mobile mode, gets the touch screen alone, which is the coarse pointer that causes the fault but not a phone's
 * layout viewport. The tablet's window (768 px with a touch screen) gets the touch screen in all three engines, so that
 * the coarse pointer's layout is measured there too.
 *
 * The runner calls it once for each engine and window.
 *
 * @param engine - The engine.
 * @param qaWindow - The window: its width and its pointer.
 * @returns The options to open the window with.
 *
 * @example
 * ```ts
 * contextOptionsOf('chromium', { width: 390, pointer: 'touch' }) // => { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }
 * contextOptionsOf('firefox', { width: 390, pointer: 'touch' }) // => { viewport: { width: 390, height: 844 }, hasTouch: true }
 * contextOptionsOf('chromium', { width: 768, pointer: 'touch' }) // => { viewport: { width: 768, height: 844 }, hasTouch: true }
 * contextOptionsOf('webkit', { width: 768, pointer: 'mouse' }) // => { viewport: { width: 768, height: 844 } }
 * ```
 */
export function contextOptionsOf(
  engine: QaEngine,
  qaWindow: QaWindow,
): QaContextOptions {
  const viewport = { width: qaWindow.width, height: QA_WINDOW_HEIGHT_PX }
  // A window with a mouse is a desktop window, whose pointer is fine
  if (qaWindow.pointer === 'mouse') {
    return { viewport }
  }
  // A touch window that is no phone's is a tablet's: the touch screen alone, in every engine
  if (qaWindow.width !== QA_PHONE_WIDTH_PX) {
    return { viewport, hasTouch: true }
  }
  // Firefox has no mobile mode: it takes the touch screen alone
  if (engine === 'firefox') {
    return { viewport, hasTouch: true }
  }
  return {
    viewport,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: QA_PHONE_DEVICE_SCALE_FACTOR,
  }
}

/**
 * What Page QA read from one page in one window of one engine: the answer's status, how far the page reaches past the
 * window, and every console error and page error.
 */
export interface PageObservation {
  /** The status of the page's answer; `null` when the page never answered. */
  readonly status: number | null
  /** How many pixels wider than the window the page is; 0 or less when it fits. */
  readonly overflowPx: number
  /** The element that reaches furthest past the window, as a line to read; `null` when none does. */
  readonly furthest: string | null
  /** The text of each console error and each page error. */
  readonly errors: readonly string[]
  /** Each address of the deployed site that the page asked for, which the run aborted. */
  readonly deployedRequests: readonly string[]
}

/** One page that failed, in one engine in one window, and why. */
export interface QaFailure extends QaWindow {
  readonly engine: QaEngine
  readonly address: string
  /** One sentence for each fault; at least one. */
  readonly problems: readonly string[]
}

/** What one run of Page QA wrote: a whole run, or one share of it. */
export interface QaResult {
  /** The server the pages were opened on, a server of this machine. */
  readonly origin: string
  /** The share of the addresses the run opened. */
  readonly shard: { readonly index: number; readonly count: number }
  readonly engines: readonly QaEngine[]
  readonly windows: readonly QaWindow[]
  /** How many addresses the run opened in each engine and window. */
  readonly addresses: number
  /** How many page loads it made. */
  readonly checked: number
  readonly seconds: number
  /** What is wrong with the run itself: a sitemap that is missing or older than the checkout. */
  readonly problems: readonly string[]
  readonly failures: readonly QaFailure[]
  /** The pages that failed at their first look and passed at their second, which fail nothing. */
  readonly flaky: readonly QaFailure[]
}

/**
 * Lists the paths a sitemap names.
 *
 * The runner and the release gate call it on the sitemap of a local hosted build ({@link readBuildSitemap}). Each
 * address is read as a path, whichever host the sitemap writes into it (the hosted build writes an example host).
 *
 * @param xml - The sitemap's text.
 * @returns Each address as its path with its query, in the order the sitemap has them.
 *
 * @example
 * ```ts
 * sitemapPaths('<urlset><url><loc>https://example.org/atlas</loc></url></urlset>') // => ['/atlas']
 * ```
 */
export function sitemapPaths(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*(?<address>[^<]+?)\s*<\/loc>/gu)].flatMap(
    (match) => {
      // A character reference in an address (`&amp;`) is the character itself
      const decoded = (match.groups?.address ?? '').replaceAll('&amp;', '&')
      const url = URL.canParse(decoded) ? new URL(decoded) : undefined
      return url === undefined ? [] : [`${url.pathname}${url.search}`]
    },
  )
}

/**
 * Makes the list of every address the QA opens: the sitemap's and the specimen pages', each once, in one fixed order,
 * so that every shard of a run sees the same list.
 *
 * @param sitemap - The paths the build's sitemap names.
 * @param specimens - The paths of the specimen pages of the checkout's variants.
 * @returns The addresses, sorted.
 *
 * @example
 * ```ts
 * qaAddresses(['/b', '/a'], ['/specimens/x', '/a']) // => ['/a', '/b', '/specimens/x']
 * ```
 */
export function qaAddresses(
  sitemap: readonly string[],
  specimens: readonly string[],
): string[] {
  return [...new Set([...sitemap, ...specimens])].toSorted()
}

/**
 * Takes one shard's share of the addresses: every `count`th address, from the one at the shard's index. Neighbours in
 * the sorted list (the pages of one area) are spread over the shards, so that no shard holds all the heavy ones.
 *
 * @param addresses - Every address of the run.
 * @param index - The shard's number, from 1.
 * @param count - How many shards the run has.
 * @returns The shard's addresses.
 * @throws When the index is not from 1 to the count.
 *
 * @example
 * ```ts
 * shardOf(['/a', '/b', '/c', '/d', '/e'], 2, 2) // => ['/b', '/d']
 * ```
 */
export function shardOf(
  addresses: readonly string[],
  index: number,
  count: number,
): string[] {
  // A shard outside the run would silently open nothing
  if (
    !Number.isInteger(index) ||
    !Number.isInteger(count) ||
    index < 1 ||
    index > count
  ) {
    throw new Error(
      `Shard ${index} of ${count} is no shard: give n/m with 1 <= n <= m.`,
    )
  }
  return addresses.filter(
    (_address, position) => position % count === index - 1,
  )
}

/**
 * Reads a shard written as `n/m`.
 *
 * @param text - The text of the option, such as `2/4`.
 * @returns The shard's index and the count of shards.
 * @throws When the text is not two whole numbers around a slash.
 *
 * @example
 * ```ts
 * parseShard('2/4') // => { index: 2, count: 4 }
 * ```
 */
export function parseShard(text: string): { index: number; count: number } {
  const match = /^(?<index>[1-9]\d*)\/(?<count>[1-9]\d*)$/u.exec(text)
  // Anything but two whole numbers around a slash names no shard
  if (match?.groups === undefined) {
    throw new Error(`"${text}" is no shard: give n/m, such as 1/4.`)
  }
  return {
    index: Number(match.groups.index),
    count: Number(match.groups.count),
  }
}

/**
 * The port Page QA serves this checkout's build on, apart from the end-to-end suite's 8821, the recording's 8823 and the
 * walker's 8824.
 */
const QA_PORT = 8825

/** The sitemap of the hosted build (`pnpm build:hosted`), which only a build with a base address writes. */
export const HOSTED_BUILD_SITEMAP = '.hosted-build/dist/sitemap.xml'

/** The host of the deployed site, which Page QA never asks for a page. */
const DEPLOYED_HOST = new URL(PRODUCTION_ADDRESS).host

/** The hosts of this machine, the only ones a server given to Page QA may stand on. */
const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '[::1]']

/**
 * Says why Page QA does not open a server it was given: the deployed site, where each request is billed, or any host
 * that is not this machine. Page QA judges a local build of the commit, which holds the same pages at no request.
 *
 * {@link parseQaOptions} asks it of `--origin`, before any request is made.
 *
 * @param origin - The server Page QA was given.
 * @returns The sentence that refuses it, or `undefined` for a server of this machine.
 *
 * @example
 * ```ts
 * originProblem('http://127.0.0.1:9300') // => undefined
 * originProblem('https://design-world-two.vercel.app') // => 'Page QA opens a local build only: https://design-world-two.vercel.app is the deployed site, …'
 * ```
 */
export function originProblem(origin: string): string | undefined {
  const leaveItOut =
    "Leave --origin out, and Page QA serves this checkout's build itself."
  // An origin that is no address names no server at all
  if (!URL.canParse(origin)) {
    return `"${origin}" is no address. ${leaveItOut}`
  }
  const { host, hostname, protocol } = new URL(origin)
  // The deployed site bills every request, and judges nothing a local build of the commit does not
  if (host === DEPLOYED_HOST) {
    return `Page QA opens a local build only: ${origin} is the deployed site, and each request to it is billed (over 40 dollars by 2026-12-15). ${leaveItOut}`
  }
  // Any other host is another machine's, a preview deployment's among them
  if (!LOOPBACK_HOSTS.includes(hostname)) {
    return `Page QA opens a local build only: ${origin} is no address of this machine. ${leaveItOut}`
  }
  // Another scheme, a path, a query, a fragment or a name and password would be read into every page's address
  if (
    !['http:', 'https:'].includes(protocol) ||
    new URL(origin).origin !== origin
  ) {
    return `"${origin}" is no origin: give its scheme, host and port alone, such as http://127.0.0.1:9300. ${leaveItOut}`
  }
  return undefined
}

/**
 * Says what is wrong with a request that a page of the local build made to the deployed site, which Page QA aborts so
 * that no run leaves a billed request behind.
 *
 * The runner asks it of every request of every page it opens, and fails the page on a sentence.
 *
 * @param address - The address the page asked for.
 * @returns The sentence that names the request, or `undefined` for a request to any other host.
 *
 * @example
 * ```ts
 * deployedSiteRequestProblem('http://127.0.0.1:8825/atlas') // => undefined
 * deployedSiteRequestProblem('https://design-world-two.vercel.app/og/atlas.png') // => 'The page asked the deployed site for https://design-world-two.vercel.app/og/atlas.png: …'
 * ```
 */
export function deployedSiteRequestProblem(
  address: string,
): string | undefined {
  // A request to any host but the deployed site's is the page's own business
  if (!URL.canParse(address) || new URL(address).host !== DEPLOYED_HOST) {
    return undefined
  }
  return `The page asked the deployed site for ${address}: Page QA aborted it, since each request there is billed. A local build asks its own server.`
}

/** What a run of Page QA was asked: where, which engines, which share, where to write, how fast. */
export interface QaOptions {
  /** A server of this machine to open, without a closing slash; `null` for one the run starts itself. */
  readonly origin: string | null
  /** The port of the server the run starts itself. */
  readonly port: number
  /** The engines to open every address in. */
  readonly engines: readonly QaEngine[]
  /** The share of the addresses this run opens. */
  readonly shard: { readonly index: number; readonly count: number }
  /** The sitemap of the hosted build, which lists the pages to open. */
  readonly sitemap: string
  /** The file the result is written to. */
  readonly out: string
  /** How many pages one engine has open at once. */
  readonly concurrency: number
}

/**
 * Reads the command line of `pnpm qa:pages`: `--engine` (once for each engine; all three without it), `--shard n/m`
 * (1/1), `--port` (8825), `--origin` (none: the run serves this checkout's `dist/` itself; given, a server of this
 * machine), `--sitemap` ({@link HOSTED_BUILD_SITEMAP}), `--out` (`.qa-pages/result.json`) and `--concurrency` (2).
 *
 * @param argv - The arguments after the script's name.
 * @returns The options.
 * @throws When an option is unknown, an engine is none of the three, a number is not a whole number, or the origin is
 * not a server of this machine ({@link originProblem}).
 *
 * @example
 * ```ts
 * parseQaOptions(['--engine', 'webkit', '--shard', '2/4']).shard // => { index: 2, count: 4 }
 * ```
 */
export function parseQaOptions(argv: readonly string[]): QaOptions {
  const { values } = parseArgs({
    args: [...argv],
    options: {
      engine: { type: 'string', multiple: true },
      shard: { type: 'string', default: '1/1' },
      port: { type: 'string', default: String(QA_PORT) },
      origin: { type: 'string' },
      sitemap: { type: 'string', default: HOSTED_BUILD_SITEMAP },
      out: { type: 'string', default: '.qa-pages/result.json' },
      concurrency: { type: 'string', default: '2' },
    },
    strict: true,
  })
  const origin = values.origin?.replace(/\/+$/u, '') ?? null
  const refusal = origin === null ? undefined : originProblem(origin)
  // A server that is not this machine's is refused before any request is made
  if (refusal !== undefined) {
    throw new Error(refusal)
  }
  return {
    origin,
    port: z.coerce.number().int().positive().parse(values.port),
    engines:
      values.engine === undefined
        ? QA_ENGINES
        : z.array(z.enum(QA_ENGINES)).min(1).parse(values.engine),
    shard: parseShard(values.shard),
    sitemap: values.sitemap,
    out: values.out,
    concurrency: z.coerce.number().int().positive().parse(values.concurrency),
  }
}

/**
 * Lists the pages of the checkout that a build's sitemap does not have: a build older than the checkout.
 *
 * @param built - The paths the build's sitemap names.
 * @param expected - The paths of the checkout's entries and decisions.
 * @returns The expected paths the sitemap lacks, sorted.
 *
 * @example
 * ```ts
 * pagesMissingFromBuild(['/a'], ['/a', '/b']) // => ['/b']
 * ```
 */
export function pagesMissingFromBuild(
  built: readonly string[],
  expected: readonly string[],
): string[] {
  const known = new Set(built)
  return expected.filter((path) => !known.has(path)).toSorted()
}

/**
 * Says what is wrong with a build whose sitemap lacks pages of the checkout.
 *
 * @param missing - The paths {@link pagesMissingFromBuild} found.
 * @returns One sentence, or none when nothing is missing.
 *
 * @example
 * ```ts
 * staleBuildProblems(['/atlas/color/hue']) // => ["The build's sitemap lacks 1 page of this checkout (/atlas/color/hue): it is older than the checkout; build again (pnpm build:e2e)."]
 * ```
 */
export function staleBuildProblems(missing: readonly string[]): string[] {
  // A build with every page of the checkout is the checkout's
  if (missing.length === 0) {
    return []
  }
  const shown = missing.slice(0, 5).join(', ')
  const rest = missing.length > 5 ? ` and ${missing.length - 5} more` : ''
  return [
    `The build's sitemap lacks ${missing.length} ${missing.length === 1 ? 'page' : 'pages'} of this checkout (${shown}${rest}): it is older than the checkout; build again (pnpm build:e2e).`,
  ]
}

/**
 * Reads the text of a build's sitemap: the paths it names, and what is wrong with a sitemap that is missing or lacks
 * pages of the checkout.
 *
 * @param text - The sitemap's text, or `undefined` when the file is not there.
 * @param file - The sitemap's path, which a missing file's sentence names.
 * @param expected - The paths of the checkout's entries and decisions.
 * @returns The sitemap's paths, and the problems; none when the build holds every page of the checkout.
 *
 * @example
 * ```ts
 * sitemapReading('<loc>https://example.org/a</loc>', HOSTED_BUILD_SITEMAP, ['/a']) // => { paths: ['/a'], problems: [] }
 * ```
 */
export function sitemapReading(
  text: string | undefined,
  file: string,
  expected: readonly string[],
): { paths: string[]; problems: string[] } {
  // A build with no sitemap lists nothing to open
  if (text === undefined) {
    return {
      paths: [],
      problems: [
        `There is no sitemap at ${file}: make the hosted build of this checkout first (pnpm build:hosted; pnpm build:e2e makes it with the build Page QA serves).`,
      ],
    }
  }
  const paths = sitemapPaths(text)
  return {
    paths,
    problems: staleBuildProblems(pagesMissingFromBuild(paths, expected)),
  }
}

/**
 * Reads the sitemap of a local hosted build from its file ({@link sitemapReading}). The deployed site's sitemap is
 * never asked for: it bills the request, and the hosted build of the commit holds the same paths. A hosted build left
 * from an older tree passes as long as it lacks no page of the checkout; `pnpm build:e2e` makes it with `dist/` in one
 * command, so that the two are of one tree.
 *
 * Page QA's runner reads the pages to open from it, and `pnpm qa:release <N> --round` the round's pages.
 *
 * @param file - The sitemap's path, from the project's root.
 * @param expected - The paths of the checkout's entries and decisions.
 * @returns The sitemap's paths, and the problems; none when the build holds every page of the checkout.
 *
 * @example
 * ```ts
 * readBuildSitemap(HOSTED_BUILD_SITEMAP, ['/atlas/components/drawer']).problems // => []
 * ```
 */
export function readBuildSitemap(
  file: string,
  expected: readonly string[],
): { paths: string[]; problems: string[] } {
  return sitemapReading(
    existsSync(file) ? readFileSync(file, 'utf8') : undefined,
    file,
    expected,
  )
}

/**
 * Writes what an error says on its first line, for the sentence of a page that could not be read.
 *
 * @param error - What was thrown.
 * @returns The first line of its message, or the thrown value as text.
 *
 * @example
 * ```ts
 * errorSentence(new Error('Timeout 45000ms exceeded.\nCall log: …')) // => 'Timeout 45000ms exceeded.'
 * ```
 */
export function errorSentence(error: unknown): string {
  return error instanceof Error
    ? (error.message.split('\n')[0] ?? '')
    : String(error)
}

/**
 * Gives the status of a page's answer.
 *
 * @param response - What the browser got for the page, or `null` when it got nothing.
 * @returns The status, or `null` for no answer.
 *
 * @example
 * ```ts
 * statusOf({ status: () => 200 }) // => 200
 * statusOf(null) // => null
 * ```
 */
export function statusOf(
  response: { readonly status: () => number } | null,
): number | null {
  return response === null ? null : response.status()
}

/**
 * Describes a page that could not be read at all (it timed out, or its script never came to rest): no answer, and the
 * errors the page had until then, with the reason.
 *
 * @param errors - The console errors and page errors the page had until then.
 * @param error - What was thrown when the page was read.
 * @param deployedRequests - The addresses of the deployed site the page asked for until then; none unless given.
 * @returns What the QA has of the page.
 *
 * @example
 * ```ts
 * unreadablePage([], new Error('Timeout 45000ms exceeded.')).errors // => ['The page could not be read: Timeout 45000ms exceeded.']
 * ```
 */
export function unreadablePage(
  errors: readonly string[],
  error: unknown,
  deployedRequests: readonly string[] = [],
): PageObservation {
  return {
    status: null,
    overflowPx: 0,
    furthest: null,
    errors: [...errors, `The page could not be read: ${errorSentence(error)}`],
    deployedRequests,
  }
}

/**
 * Says whether a run is sound and what to print of it: one line for a sound run, each problem for any other.
 *
 * @param result - The run's result.
 * @returns Whether the run found nothing wrong, and the text for the console.
 *
 * @example
 * ```ts
 * runVerdict(result) // => { isSound: true, text: 'Every page is sound: 18 page loads in 61 s.' }
 * ```
 */
export function runVerdict(result: QaResult): {
  isSound: boolean
  text: string
} {
  const problems = resultProblems(result)
  const flaky =
    result.flaky.length === 0
      ? ''
      : ` ${result.flaky.length} page loads failed once and passed on a second look (listed as flaky in the result).`
  return {
    isSound: problems.length === 0,
    text:
      problems.length === 0
        ? `Every page is sound: ${result.checked} page loads in ${Math.round(result.seconds)} s.${flaky}`
        : `${problems.join('\n')}${flaky === '' ? '' : `\n${flaky.trim()}`}`,
  }
}

/**
 * Decides what a second look at a page that failed once says: a fault that is there again is a fault, and one that is
 * gone was a moment of the machine (a browser or a server that a load slowed past a limit), which the run lists as
 * flaky and does not fail on. A request to the deployed site is no moment of the machine: it lasts, and fails the page
 * whatever the second look finds, so that no billed request passes as flaky.
 *
 * The runner calls it for each page that had a problem at its first look.
 *
 * @param first - The problems of the first look; at least one.
 * @param second - The problems of the second look.
 * @param lasting - The problems of the first look that a second look cannot forgive ({@link deployedRequestProblems}).
 * @returns The problems that stay, and the problems of the first look that did not come back.
 *
 * @example
 * ```ts
 * judgeSecondLook(['The page answered 404, not 200.'], []) // => { problems: [], flaky: ['The page answered 404, not 200.'] }
 * ```
 */
export function judgeSecondLook(
  first: readonly string[],
  second: readonly string[],
  lasting: readonly string[] = [],
): { problems: string[]; flaky: string[] } {
  // A fault that is there at the second look is the page's own, and the second look's words are the ones to show
  if (second.length > 0) {
    return { problems: [...new Set([...lasting, ...second])], flaky: [] }
  }
  return {
    problems: [...lasting],
    flaky: first.filter((problem) => !lasting.includes(problem)),
  }
}

/**
 * Says what is wrong with each request a page made to the deployed site: one sentence for each address the run aborted.
 *
 * {@link observationProblems} lists them with the page's other faults, and the runner hands them to
 * {@link judgeSecondLook} as faults that last.
 *
 * @param observation - What was read from the page.
 * @returns One sentence for each request to the deployed site; none for a page that made none.
 *
 * @example
 * ```ts
 * deployedRequestProblems({ status: 200, overflowPx: 0, furthest: null, errors: [], deployedRequests: [] }) // => []
 * ```
 */
export function deployedRequestProblems(
  observation: Pick<PageObservation, 'deployedRequests'>,
): string[] {
  return observation.deployedRequests.flatMap((address) => {
    const problem = deployedSiteRequestProblem(address)
    // Only an address of the deployed site is ever noted, and each has its sentence
    return problem === undefined ? [] : [problem]
  })
}

/**
 * The answer of a server to a browser that holds the page already and asks whether it has changed: it has not, and the
 * browser shows the copy it holds.
 */
const NOT_MODIFIED_STATUS = 304

/** Which of the two looks at a page an observation is: the first, or the second that a page with a problem gets. */
type PageLook = 'first' | 'second'

/**
 * Says what is wrong with one page as the QA read it: an answer that is not 200, a page wider than the window (with the
 * element that reaches furthest), a console error or a page error, and a request to the deployed site.
 *
 * At the second look an answer of 304 is the page's own too: Firefox asks the server again for a page it has just
 * loaded and is told that the page has not changed (Chromium and WebKit load it anew and get 200), so a second look
 * that read 304 as a fault could never come back clean there, and a moment of the machine failed the run in Firefox
 * alone. A first look holds no copy, so a 304 there is a fault.
 *
 * The runner calls it for each page in each window of each engine, and again with `'second'` for a page that had a
 * problem ({@link judgeSecondLook}).
 *
 * @param observation - What was read from the page.
 * @param look - Which look this is; the first unless said.
 * @returns One sentence for each fault; none when the page is sound.
 *
 * @example
 * ```ts
 * observationProblems({ status: 200, overflowPx: 0, furthest: null, errors: [], deployedRequests: [] }) // => []
 * observationProblems({ status: 304, overflowPx: 0, furthest: null, errors: [], deployedRequests: [] }) // => ['The page answered 304, not 200.']
 * observationProblems({ status: 304, overflowPx: 0, furthest: null, errors: [], deployedRequests: [] }, 'second') // => []
 * ```
 */
export function observationProblems(
  observation: PageObservation,
  look: PageLook = 'first',
): string[] {
  const { status, overflowPx, furthest, errors } = observation
  // At its second look a browser may hold the page already and be told that it has not changed
  const isAnswered =
    status === 200 || (look === 'second' && status === NOT_MODIFIED_STATUS)
  return [
    ...(isAnswered
      ? []
      : [`The page answered ${status ?? 'nothing'}, not 200.`]),
    ...(overflowPx > 0
      ? [
          `The page is ${overflowPx}px wider than the window${furthest === null ? '' : `, furthest ${furthest}`}.`,
        ]
      : []),
    ...errors.map((error) => `Error in the page: ${error}`),
    ...deployedRequestProblems(observation),
  ]
}

/**
 * Counts the page loads a result should hold: each address in each engine in each window.
 *
 * @param result - A result.
 * @returns The number of loads.
 *
 * @example
 * ```ts
 * expectedLoads({ addresses: 10, engines: ['chromium'], windows: QA_WINDOWS }) // => 40
 * ```
 */
export function expectedLoads(result: {
  readonly addresses: number
  readonly engines: readonly QaEngine[]
  readonly windows: readonly QaWindow[]
}): number {
  return result.addresses * result.engines.length * result.windows.length
}

/**
 * Lists everything that fails a result: the problems of the run itself, loads that were never made, and each failing
 * page.
 *
 * @param result - A result of a run or of one share.
 * @returns One sentence for each; none when the run passes.
 *
 * @example
 * ```ts
 * resultProblems(result) // => []
 * ```
 */
export function resultProblems(result: QaResult): string[] {
  const expected = expectedLoads(result)
  return [
    ...result.problems,
    ...(result.checked === expected
      ? []
      : [`${result.checked} of ${expected} page loads were made.`]),
    ...result.failures.flatMap((failure) =>
      failure.problems.map(
        (problem) =>
          `${failure.engine} ${windowName(failure)} ${failure.address}: ${problem}`,
      ),
    ),
  ]
}

/**
 * Runs a function over items with at most `limit` of them in flight at once.
 *
 * The runner opens the pages of one engine through it, a few at a time.
 *
 * @param items - What to run over.
 * @param limit - How many runs at most are in flight.
 * @param run - The function, called for each item.
 * @returns Nothing, once every item is done.
 * @throws What the first failing run throws.
 *
 * @example
 * ```ts
 * await inParallel(['/a', '/b'], 4, async (address) => { await open(address) })
 * ```
 */
export async function inParallel<Item>(
  items: readonly Item[],
  limit: number,
  run: (item: Item) => Promise<void>,
): Promise<void> {
  const queue = items[Symbol.iterator]()
  const worker = async (): Promise<void> => {
    // Each worker takes the next item until none is left
    for (let step = queue.next(); step.done !== true; step = queue.next()) {
      await run(step.value)
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  )
}
