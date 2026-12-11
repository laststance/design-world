import { parseArgs } from 'node:util'

import { z } from 'zod'

import { PRODUCTION_ADDRESS } from './live-site.ts'

/** The three engines the production QA opens every address in. */
const QA_ENGINES = ['chromium', 'firefox', 'webkit'] as const

/** One of the engines of the production QA. */
export type QaEngine = (typeof QA_ENGINES)[number]

/** The width of a phone's window that the production QA opens every address at, in pixels. */
const QA_PHONE_WIDTH_PX = 390

/** The width of a tablet's window, and of a narrow desktop window, that the production QA opens every address at, in pixels. */
const QA_TABLET_WIDTH_PX = 768

/** The width of a laptop's window that the production QA opens every address at, in pixels. */
const QA_LAPTOP_WIDTH_PX = 1280

/** The pointers a window of the production QA has: a touch screen's, which is coarse, or a mouse's, which is fine. */
const QA_POINTERS = ['touch', 'mouse'] as const

/** One window the production QA opens every address in: how wide it is, and which pointer it has. */
const QA_WINDOW = z.strictObject({
  width: z.int().positive(),
  pointer: z.enum(QA_POINTERS),
})

/** One window of the production QA. */
type QaWindow = z.infer<typeof QA_WINDOW>

/** The phone's window: 390 px with a touch screen. */
const QA_PHONE_WINDOW: QaWindow = { width: QA_PHONE_WIDTH_PX, pointer: 'touch' }

/** The laptop's window: 1280 px with a mouse. */
const QA_LAPTOP_WINDOW: QaWindow = {
  width: QA_LAPTOP_WIDTH_PX,
  pointer: 'mouse',
}

/**
 * The windows a run of the whole sitemap opens every address in: a phone, a tablet, a desktop window as narrow as the
 * tablet, and a laptop. A width is never judged in a desktop window alone, nor in a touch window alone: 768 px is a
 * tablet's width and a narrow desktop window's, and a page can fit with one pointer and not with the other (#507).
 */
export const QA_WINDOWS: readonly QaWindow[] = [
  QA_PHONE_WINDOW,
  { width: QA_TABLET_WIDTH_PX, pointer: 'touch' },
  { width: QA_TABLET_WIDTH_PX, pointer: 'mouse' },
  QA_LAPTOP_WINDOW,
]

/** The two kinds of run: the whole sitemap with every specimen page (`full`), or a deploy's plan (`changed`). */
export const QA_SCOPES = ['full', 'changed'] as const

/** The kind of a run of the production QA. */
export type QaScope = (typeof QA_SCOPES)[number]

/** The engines and the windows a run opens each of its addresses in. */
interface QaBrowsers {
  readonly engines: readonly QaEngine[]
  readonly windows: readonly QaWindow[]
}

/**
 * Where each kind of run opens its addresses (#794). A deploy's run (`changed`) asks production for what only
 * production can tell (each address answers 200, no console error, the page fits a phone and a laptop), so it opens
 * the plan's pages in Chromium alone, in the phone's window and the laptop's: a sixth of the loads of three engines in
 * four windows. How a page draws in each engine at each width is a property of the commit's HTML and CSS, which the E2E
 * suite reads on the runner before the merge, at no request to the host. The whole sitemap (`full`), once a week and
 * before a version, opens every address in the three engines and the four windows.
 *
 * The plan job gives the workflow's matrix its engines from here (`qa-plan.ts`), the runner its windows
 * (`qa-production.ts`), and the report the engines and windows it expects ({@link mergeQaResults}).
 */
export const QA_SCOPE_BROWSERS: Readonly<Record<QaScope, QaBrowsers>> = {
  full: { engines: QA_ENGINES, windows: QA_WINDOWS },
  changed: {
    engines: ['chromium'],
    windows: [QA_PHONE_WINDOW, QA_LAPTOP_WINDOW],
  },
}

/**
 * Names a window in a line of the report: its width and its pointer.
 *
 * The runner's log, the problems of a result and the comment on the pull request call it, so that a fault found at 768
 * px says which of the two windows of that width it showed in.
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

/** The height of the window the production QA opens a page in, in pixels. */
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
 * Says how the production QA opens one of its windows in one engine. A window with a mouse is a desktop window, whose
 * pointer is fine. The phone's window is opened as a phone: a desktop window 390 px wide has a fine pointer, and a page
 * that is wider only on a touch screen (a link that is made a 44 px target and cannot break a long word, found on
 * 2026-12-06) reads as sound in it. Chromium and WebKit get a mobile window with a touch screen; Firefox, whose
 * Playwright build has no mobile mode, gets the touch screen alone, which is the coarse pointer that causes the fault
 * but not a phone's layout viewport. The tablet's window (768 px with a touch screen) gets the touch screen in all three
 * engines, so that the coarse pointer's layout is measured there too.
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
 * What the production QA read from one page in one window of one engine: the answer's status, how far the page reaches
 * past the window, and every console error and page error.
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
}

/** One page that failed, in one engine in one window, and why. */
const QA_FAILURE = z.strictObject({
  engine: z.enum(QA_ENGINES),
  width: z.int().positive(),
  pointer: z.enum(QA_POINTERS),
  address: z.string().min(1),
  problems: z.array(z.string().min(1)).min(1),
})

/** What one run of the production QA wrote: a whole run, or one shard of one engine. */
const QA_RESULT = z.strictObject({
  origin: z.string().min(1),
  commit: z.string().nullable(),
  shard: z.strictObject({
    index: z.int().positive(),
    count: z.int().positive(),
  }),
  engines: z.array(z.enum(QA_ENGINES)).min(1),
  windows: z.array(QA_WINDOW).min(1),
  addresses: z.int().min(0),
  checked: z.int().min(0),
  seconds: z.number().min(0),
  problems: z.array(z.string()),
  failures: z.array(QA_FAILURE),
  flaky: z.array(QA_FAILURE).default([]),
})

/** One page that failed, in one engine in one window. */
export type QaFailure = z.infer<typeof QA_FAILURE>

/** The result of the production QA, as the JSON file holds it. */
export type QaResult = z.infer<typeof QA_RESULT>

/**
 * Checks the text of a result file against its schema.
 *
 * The report step calls it on each file a page job uploaded: an artifact is read from the disk, not trusted.
 *
 * @param text - The file's JSON text.
 * @returns The result.
 * @throws When the text is no JSON or does not have the shape of a result.
 *
 * @example
 * ```ts
 * parseQaResult(text).failures.length // => 0
 * ```
 */
export function parseQaResult(text: string): QaResult {
  const parsed = QA_RESULT.safeParse(JSON.parse(text))
  // A file of another shape is no result: the run that wrote it did not finish
  if (!parsed.success) {
    throw new Error(`A QA result file:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

/**
 * Lists the paths a sitemap names.
 *
 * The runner calls it on the deployed site's `sitemap.xml`. Each address is read as a path on the site that is
 * checked, whichever host the sitemap writes into it.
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
 * @param sitemap - The paths the deployed sitemap names.
 * @param specimens - The paths of the specimen pages of the commit's variants.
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

/** What a run of the production QA was asked: where, which engines, which share, where to write, how fast. */
export interface QaOptions {
  /** The site to open, without a closing slash. */
  readonly origin: string
  /** The engines to open every address in; `null` for the engines of the run's scope ({@link QA_SCOPE_BROWSERS}). */
  readonly engines: readonly QaEngine[] | null
  /** The share of the addresses this run opens. */
  readonly shard: { readonly index: number; readonly count: number }
  /** The file the result is written to. */
  readonly out: string
  /** How many pages one engine has open at once. */
  readonly concurrency: number
  /** How long the run waits for the deployed site to hold every page of the commit, in minutes. */
  readonly waitMinutes: number
  /** The commit the deployment is of, or `null` when not told. */
  readonly commit: string | null
  /** The file of the plan the run follows (`pnpm qa:plan`), or `null` for a run of the whole sitemap. */
  readonly plan: string | null
}

/**
 * Reads the command line of `pnpm qa:production`: `--engine` (once for each engine; the scope's without it), `--shard
 * n/m` (1/1), `--origin` (the production site), `--out` (`.qa-production/result.json`), `--concurrency` (2),
 * `--wait-minutes` (0), `--commit` and `--plan` (a plan file; the whole sitemap without one).
 *
 * @param argv - The arguments after the script's name.
 * @returns The options.
 * @throws When an option is unknown, an engine is none of the three, or a number is not a whole number.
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
      origin: { type: 'string', default: PRODUCTION_ADDRESS },
      out: { type: 'string', default: '.qa-production/result.json' },
      concurrency: { type: 'string', default: '2' },
      'wait-minutes': { type: 'string', default: '0' },
      commit: { type: 'string' },
      plan: { type: 'string' },
    },
    strict: true,
  })
  return {
    origin: values.origin.replace(/\/+$/u, ''),
    engines:
      values.engine === undefined
        ? null
        : z.array(z.enum(QA_ENGINES)).min(1).parse(values.engine),
    shard: parseShard(values.shard),
    out: values.out,
    concurrency: z.coerce.number().int().positive().parse(values.concurrency),
    waitMinutes: z.coerce.number().int().min(0).parse(values['wait-minutes']),
    commit: values.commit ?? null,
    plan: values.plan ?? null,
  }
}

/**
 * Lists the pages of a commit that the deployed site does not have in its sitemap: a deployment older than the commit.
 *
 * The runner waits and asks again while it finds any, and fails the run when the time is out.
 *
 * @param deployed - The paths the deployed sitemap names.
 * @param expected - The paths of the commit's entries and decisions.
 * @returns The expected paths the sitemap lacks, sorted.
 *
 * @example
 * ```ts
 * pagesMissingFromDeploy(['/a'], ['/a', '/b']) // => ['/b']
 * ```
 */
export function pagesMissingFromDeploy(
  deployed: readonly string[],
  expected: readonly string[],
): string[] {
  const known = new Set(deployed)
  return expected.filter((path) => !known.has(path)).toSorted()
}

/**
 * Says what is wrong with a deployed site that lacks pages of the commit it should serve.
 *
 * @param missing - The paths {@link pagesMissingFromDeploy} found.
 * @returns One sentence, or none when nothing is missing.
 *
 * @example
 * ```ts
 * staleDeployProblems(['/atlas/color/hue']) // => ['The deployed site lacks 1 page of this commit (/atlas/color/hue): it is older than the commit.']
 * ```
 */
export function staleDeployProblems(missing: readonly string[]): string[] {
  // A deployment with every page of the commit is the commit's
  if (missing.length === 0) {
    return []
  }
  const shown = missing.slice(0, 5).join(', ')
  const rest = missing.length > 5 ? ` and ${missing.length - 5} more` : ''
  return [
    `The deployed site lacks ${missing.length} ${missing.length === 1 ? 'page' : 'pages'} of this commit (${shown}${rest}): it is older than the commit.`,
  ]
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
): PageObservation {
  return {
    status: null,
    overflowPx: 0,
    furthest: null,
    errors: [...errors, `The page could not be read: ${errorSentence(error)}`],
  }
}

/** What the deployed site answered when its sitemap was asked for. */
interface SitemapAnswer {
  /** The answer's status; `null` when nothing answered. */
  readonly status: number | null
  /** The answer's text. */
  readonly text: string
}

/**
 * Asks the deployed site for its sitemap.
 *
 * The runner and the plan job call it.
 *
 * @param origin - The site.
 * @returns What it answered; no status when nothing answered.
 *
 * @example
 * ```ts
 * (await askForSitemap('https://design-world-two.vercel.app')).status // => 200
 * ```
 */
export async function askForSitemap(origin: string): Promise<SitemapAnswer> {
  const answer = await fetch(`${origin}/sitemap.xml`).catch(() => null)
  return answer === null
    ? { status: null, text: '' }
    : { status: answer.status, text: await answer.text() }
}

/**
 * Reads the deployed site's answer for its sitemap: the paths it names, and what is wrong with a sitemap that is
 * missing or lacks pages of the commit.
 *
 * @param answer - What the site answered.
 * @param expected - The paths of the commit's entries and decisions.
 * @returns The sitemap's paths, and the problems; none when the deployment holds every page of the commit.
 *
 * @example
 * ```ts
 * sitemapReading({ status: 200, text: '<loc>https://example.org/a</loc>' }, ['/a']) // => { paths: ['/a'], problems: [] }
 * ```
 */
export function sitemapReading(
  answer: SitemapAnswer,
  expected: readonly string[],
): { paths: string[]; problems: string[] } {
  // A sitemap that is not there lists nothing to open
  if (answer.status !== 200) {
    return {
      paths: [],
      problems: [
        `The sitemap answered ${answer.status ?? 'nothing'}, not 200.`,
      ],
    }
  }
  const paths = sitemapPaths(answer.text)
  return {
    paths,
    problems: staleDeployProblems(pagesMissingFromDeploy(paths, expected)),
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
 * gone was a moment of the host (a deployment that swapped the page's files while it loaded, a network that dropped a
 * file), which the run lists as flaky and does not fail on.
 *
 * The runner calls it for each page that had a problem at its first look.
 *
 * @param first - The problems of the first look; at least one.
 * @param second - The problems of the second look.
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
): { problems: string[]; flaky: string[] } {
  // A fault that is there at the second look is the page's own, and the second look's words are the ones to show
  if (second.length > 0) {
    return { problems: [...second], flaky: [] }
  }
  return { problems: [], flaky: [...first] }
}

/**
 * The answer of a host to a browser that holds the page already and asks whether it has changed: it has not, and the
 * browser shows the copy it holds.
 */
const NOT_MODIFIED_STATUS = 304

/** Which of the two looks at a page an observation is: the first, or the second that a page with a problem gets. */
type PageLook = 'first' | 'second'

/**
 * Says what is wrong with one page as the QA read it: an answer that is not 200, a page wider than the window (with the
 * element that reaches furthest), a console error or a page error.
 *
 * At the second look an answer of 304 is the page's own too: Firefox asks the host again for a page it has just loaded
 * and is told that the page has not changed (Chromium and WebKit load it anew and get 200), so a second look that read
 * 304 as a fault could never come back clean there, and a moment of the host failed the run in Firefox alone. A first
 * look holds no copy, so a 304 there is a fault.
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
 * observationProblems({ status: 200, overflowPx: 0, furthest: null, errors: [] }) // => []
 * observationProblems({ status: 304, overflowPx: 0, furthest: null, errors: [] }) // => ['The page answered 304, not 200.']
 * observationProblems({ status: 304, overflowPx: 0, furthest: null, errors: [] }, 'second') // => []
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
 * @param result - A result, of one shard or merged.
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
 * Puts the results of the shards of a run together: one result of the whole run, which also says which shards did not
 * report. The run's engines and windows are those its scope asks for ({@link QA_SCOPE_BROWSERS}), not those the
 * results name, so that an engine whose every job died is missed and a load that was never made is counted.
 *
 * The report step calls it on the files the page jobs uploaded. A job that failed before it wrote its file is a hole,
 * and a hole fails the run.
 *
 * @param results - The results of the shards that reported.
 * @param run - The run's scope, and the origin and the commit to name when no shard reported at all.
 * @returns The merged result.
 *
 * @example
 * ```ts
 * mergeQaResults([chromiumOne, chromiumTwo], { origin: 'https://example.org', commit: null, scope: 'changed' }).shard // => { index: 1, count: 1 }
 * ```
 */
export function mergeQaResults(
  results: readonly QaResult[],
  run: {
    readonly origin: string
    readonly commit: string | null
    readonly scope: QaScope
  },
): QaResult {
  const { engines, windows } = QA_SCOPE_BROWSERS[run.scope]
  const [first] = results
  // No shard reported: the run is a hole, and says so
  if (first === undefined) {
    return {
      origin: run.origin,
      commit: run.commit,
      shard: { index: 1, count: 1 },
      engines: [...engines],
      windows: [...windows],
      addresses: 0,
      checked: 0,
      seconds: 0,
      problems: ['No page job reported a result.'],
      failures: [],
      flaky: [],
    }
  }
  const shardCount = first.shard.count
  const shardsOf = (engine: QaEngine): QaResult[] =>
    results.filter(
      (result) =>
        result.engines.includes(engine) && result.shard.count === shardCount,
    )
  // A shard of an engine of the scope that no result holds did not report
  const missing = engines.flatMap((engine) =>
    Array.from({ length: shardCount }, (_unused, position) => position + 1)
      .filter(
        (index) =>
          !shardsOf(engine).some((result) => result.shard.index === index),
      )
      .map((index) => `${engine} shard ${index}/${shardCount} did not report.`),
  )
  return {
    origin: first.origin,
    commit: first.commit,
    shard: { index: 1, count: 1 },
    engines: [...engines],
    windows: [...windows],
    // Every engine opens the same addresses: the most any engine's shards add up to is the run's whole list
    addresses: Math.max(
      ...engines.map((engine) =>
        shardsOf(engine).reduce((sum, result) => sum + result.addresses, 0),
      ),
    ),
    checked: results.reduce((sum, result) => sum + result.checked, 0),
    seconds: Math.max(...results.map((result) => result.seconds)),
    problems: [
      ...new Set([...results.flatMap((result) => result.problems), ...missing]),
    ],
    failures: results.flatMap((result) => result.failures),
    flaky: results.flatMap((result) => result.flaky),
  }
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
