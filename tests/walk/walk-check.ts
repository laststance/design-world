import type { Page } from '@playwright/test'

import {
  addressOf,
  entryAtAddress,
  entryOf,
  PAGES,
  START,
  variantAt,
} from './walk-state.ts'
import type { WalkState } from './walk-state.ts'

/** What the browser shows of the changelog filter on `/changelog`, or `null` on any other page. */
export interface ChangelogObservation {
  readonly filtersHidden: boolean
  readonly pressedAreas: readonly string[]
  readonly query: string
  readonly status: string
  readonly clearHidden: boolean
  readonly baselineOpen: boolean
  readonly expectedStatus: string
  readonly wrongHiddenRows: readonly string[]
  readonly wrongHiddenNames: readonly string[]
}

/** What the browser shows after an action, as a reader or their assistive technology would find it. */
export interface Observation {
  readonly address: string
  readonly title: string | null
  readonly selectedTab: string | null
  /** The words under "Used for" in the first screen's side column, or `null` where the page shows none. */
  readonly usedFor: string | null
  readonly frameTitle: string | null
  /** The address the stage gave its frame (the `src`, with the token of the stage's latest load). */
  readonly frameAddress: string | null
  /**
   * The address (path and query) of the document the frame runs, read from that document itself: history can bring
   * another one into the frame and leave its `src` as it was. `null` without a frame or where its document cannot be
   * read (the browser's own page of a failed load).
   */
  readonly frameRunning: string | null
  /** The document the frame runs, by a number the walker gives each one it meets; `null` without a frame. */
  readonly frameDocument: number | null
  /** Whether the specimen's own drawer, panel or dialog is open, as its page shows it; `null` where it cannot be read. */
  readonly isOverlayOpen: boolean | null
  /**
   * Where the stage's frame stands (`ready` once its specimen runs), or `null` where no view of a stage says so: on a
   * page without one, or where its view has no mark of it.
   */
  readonly phase: string | null
  /**
   * The parts of a stage the page holds ({@link STAGE_PARTS}), each by its name, whatever they show: all of them on an
   * entry, none on a page without a stage.
   */
  readonly stageParts: readonly string[]
  /** Whether the specimen's own page is out of the reader's reach, or `null` without one. */
  readonly isFrameHeld: boolean | null
  /** The words of the element the stage's view is named after. */
  readonly viewName: string | null
  readonly isEntered: boolean
  readonly focus: string
  readonly hasHistoryState: boolean
  /** Whether another page was asked for and has not come yet (the head line's mark, `lib/page-moves-line.ts`). */
  readonly isPageAsked: boolean
  /** Whether a switch of the stage to another variant is under way (its mark, `variant-switch.ts`). */
  readonly isStageSwitching: boolean
  /** How far the document has loaded (`document.readyState`). */
  readonly readyState: string
  /**
   * What on the page still moves: its scroll, a document that still loads (the page's, or the frame's), a frame whose
   * next document is still on its way, and each view transition, animation or transition that ends and runs.
   */
  readonly moving: readonly string[]
  /** What the changelog filter shows on `/changelog`, or `null` on any other page. */
  readonly changelog: ChangelogObservation | null
}

/** The frame the walk saw last: which stay it belonged to, its address with its token, and the document it ran. */
export interface SeenFrame {
  readonly stay: number
  readonly address: string | null
  readonly document: number | null
}

/** What a variant's file says of it: the "Used for" text of its entry, which the page shows whichever variant is on the stage. */
export interface VariantTexts {
  readonly usedFor: string
}

/** How long a page may take to become what the model says before the walker compares it anyway. */
const ARRIVAL_TIMEOUT_MS = 4000

/** How long the walker lets a page that has arrived go on, so that something late (a stolen focus) still shows. */
const GRACE_MS = 40

/**
 * How long a page must have gone without scrolling to be still: a smooth scroll (the site's, with motion) is no
 * animation of the page's, and carries what lies under a resting pointer into its hover.
 */
export const SCROLL_QUIET_MS = 100

/**
 * How long a page must have stayed still, without a scroll and without anything that ends running, before the walker
 * calls it settled: a movement may begin a moment after the page was still, as the hover that Firefox gives what a
 * scroll has carried under the pointer does, 100ms after the scroll's last step.
 */
export const SETTLED_MS = 250

/**
 * Tells, in the page, whether nothing on it has moved for a while: no animation that ends (a view transition's, a CSS
 * animation's or transition's) runs and no document still loads, in the page or in a frame it can read (the specimen in
 * the stage's frame, of the same origin), nor is a frame's next document on its way, and none has, nor has the page
 * scrolled, within the quiet time. The walker's page and each of its frames note when they started, when they loaded,
 * when they last scrolled and when a CSS transition or animation of theirs last ended (`walk-page.ts`), all in the page
 * itself and by its clock, since a frame's document is replaced on every load; this look notes what it finds running
 * or loading, so that the end of any animation, and any load, starts the quiet time anew: a document whose load a slow
 * resource holds back is no still one, as what it starts once loaded is still to come. Nor is a frame asked for another
 * document (its address set, or it put into the page with one, or its document sent elsewhere), which shows its old
 * one, long loaded, until the new one comes or the navigation ends without one (`walkFramesOnTheirWay`, kept by the
 * page). One animation that never ends is the page's own business, never a step's.
 *
 * The walker waits for it, for {@link SETTLED_MS}, before it compares the page with its model ({@link arrival}) and
 * before it says what still moves ({@link observe}), and the walk of steps that cross each other before it judges the
 * page (`walk-burst.ts`); it runs in the page, through `page.waitForFunction`. A page that does not stay still long
 * enough in time is judged all the same, by what still moves ({@link movingParts}: the scroll, a load and the frame
 * too).
 *
 * @param quietMs - How long the page must have gone without moving ({@link SCROLL_QUIET_MS}, {@link SETTLED_MS}).
 * @returns Whether the page is still.
 *
 * @example
 * ```ts
 * await page.waitForFunction(isPageStill, SETTLED_MS) // once the scroll, the slide and the fade are over, and a moment
 * ```
 */
export function isPageStill(quietMs: number): boolean {
  const now = performance.now()
  // Read the scroll position directly as well as via scroll events so a script-driven scroll or slow frame is never missed (#157)
  const noteScrollChange = (): void => {
    const pos = `${window.scrollX},${window.scrollY}`
    const seen: unknown = Reflect.get(window, 'walkSeenScrollPos')
    Reflect.set(window, 'walkSeenScrollPos', pos)
    // A change in scroll position since the last look counts as motion right away
    if (typeof seen === 'string' && seen !== pos) {
      Reflect.set(window, 'walkLastScrollAt', now)
      Reflect.set(window, 'walkLastMotionAt', now)
    }
  }
  noteScrollChange()
  // The page's own document, and the document of each frame it can read: the specimen on the stage moves in its own
  const documents = [
    document,
    ...[...document.querySelectorAll('iframe')].flatMap(
      (frame) => frame.contentDocument ?? [],
    ),
  ]
  const isRunning = documents.some((shown) =>
    shown.getAnimations().some(
      (animation) =>
        animation.playState === 'running' &&
        animation.effect?.getComputedTiming().iterations !== Infinity &&
        // An animation that a scroll drives (a row of the page tree under its names) runs for as long as its box can
        // scroll, and moves nothing on a clock
        !(animation.timeline && 'source' in animation.timeline),
    ),
  )
  // A frame asked for another document still shows its old one, long loaded: the new one has its load to come
  const framesOnTheirWay: unknown = Reflect.get(window, 'walkFramesOnTheirWay')
  const asked: unknown =
    typeof framesOnTheirWay === 'function' ? framesOnTheirWay() : []
  const isLoading =
    documents.some((shown) => shown.readyState !== 'complete') ||
    (Array.isArray(asked) && asked.length > 0)
  // What runs or loads now is a movement: its end, whenever it comes, starts the quiet time anew
  if (isRunning || isLoading) {
    Reflect.set(window, 'walkLastMotionAt', now)
  }
  const lastMotionAt: unknown = Reflect.get(window, 'walkLastMotionAt')
  const isQuiet =
    typeof lastMotionAt !== 'number' || now - lastMotionAt >= quietMs
  return !isRunning && !isLoading && isQuiet
}

/**
 * Tells, in the page, whether it is at rest as far as a step can move it: no other page asked for, the window loaded,
 * no switch of the stage under way (with motion the stage shows the variant a frame after the press, once the browser
 * has its picture), and the stage's specimen running on an entry.
 *
 * The walk of steps that cross each other waits for it, and for {@link isPageStill}, before it judges the page
 * (`walk-burst.ts`); it runs in the page, through `page.waitForFunction`. A page that never gets there is judged all
 * the same: each thing waited for here is a rule of its own ({@link REST_RULES}, and the stage's phase in
 * {@link ADDRESS_RULES}), so the judgement says which one the page never reached.
 *
 * @returns Whether the page is at rest.
 *
 * @example
 * ```ts
 * await page.waitForFunction(isAtRest) // once the variant the reader pressed runs on the stage
 * ```
 */
export function isAtRest(): boolean {
  const root = document.documentElement
  const phase = document
    .querySelector('.stage-view')
    ?.getAttribute('data-phase')
  return (
    !root.hasAttribute('data-page-asked') &&
    !root.hasAttribute('data-stage-switch') &&
    document.readyState === 'complete' &&
    (phase === undefined || phase === 'ready')
  )
}

/**
 * Says, in the page, what on it still moves: its scroll, when it has scrolled within the quiet time
 * ({@link isPageStill} waits for that too), each document that still loads, each frame whose next document is still on
 * its way, and each animation that ends and is running, in the page or in the document of a frame it can read (the
 * specimen in the stage's frame), by what it moves and where.
 *
 * @param quietMs - How long the page must have gone without scrolling ({@link SCROLL_QUIET_MS}).
 * @returns One line for each: `scroll of the page`, `loading of the document` (`… in the frame`), `navigation of the
 * frame to <path>`, and `<property or name> on <element>` (`… in the frame`).
 */
function movingParts(quietMs: number): string[] {
  const lastScrollAt: unknown = Reflect.get(window, 'walkLastScrollAt')
  const isScrolling =
    typeof lastScrollAt === 'number' &&
    performance.now() - lastScrollAt < quietMs
  // A scroll that goes on is a movement like any other: it carries what lies under the pointer
  const scroll = isScrolling ? ['scroll of the page'] : []
  // The page's own document, and the document of each frame it can read, told apart in the words
  const places = [
    { shown: document, place: '' },
    ...[...document.querySelectorAll('iframe')].flatMap((frame) =>
      frame.contentDocument === null
        ? []
        : [{ shown: frame.contentDocument, place: ' in the frame' }],
    ),
  ]
  // A document that still loads has its load, and what it starts then, still to come
  const loads = places
    .filter(({ shown }) => shown.readyState !== 'complete')
    .map(({ place }) => `loading of the document${place}`)
  // So has the document a frame was asked for, while the frame still shows its old one
  const framesOnTheirWay: unknown = Reflect.get(window, 'walkFramesOnTheirWay')
  const asked: unknown =
    typeof framesOnTheirWay === 'function' ? framesOnTheirWay() : []
  const navigations = (Array.isArray(asked) ? asked : []).map(
    (url) => `navigation of the frame to ${new URL(String(url)).pathname}`,
  )
  const animations = places.flatMap(({ shown, place }) => {
    // Each document has classes of its own: what runs in a frame is an instance of the frame's
    const realm = shown.defaultView
    // A document that has lost its window (a frame's, as another replaces it) runs nothing any more
    if (realm === null) {
      return []
    }
    return shown
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().iterations !== Infinity &&
          // An animation that a scroll drives moves nothing on a clock (the test of the look above)
          !(animation.timeline && 'source' in animation.timeline),
      )
      .map((animation) => {
        const what =
          animation instanceof realm.CSSTransition
            ? animation.transitionProperty
            : animation instanceof realm.CSSAnimation
              ? animation.animationName
              : 'an animation'
        const effect =
          animation.effect instanceof realm.KeyframeEffect
            ? animation.effect
            : null
        const target = effect?.target ?? null
        const where =
          target === null
            ? 'nothing'
            : `${target.tagName.toLowerCase()}.${[...target.classList].join('.')}${effect?.pseudoElement ?? ''}`
        return `${what} on ${where}${place}`
      })
  })
  return [...scroll, ...loads, ...navigations, ...animations]
}

/**
 * Tells, in the page, whether its stage runs a specimen: the stage says so (`ready`), it asked its frame for that
 * specimen, and the frame's own document is the load it asked for (its path and token), not one that history brought
 * into the frame.
 *
 * {@link arrival} waits for it on an entry; it runs in the page, through `page.waitForFunction`.
 *
 * @param specimen - The specimen's address, `/specimens/<variant id>`.
 * @returns Whether the stage runs it.
 *
 * @example
 * ```ts
 * await page.waitForFunction(isRunningSpecimen, '/specimens/drawer--push')
 * ```
 */
function isRunningSpecimen({
  specimen,
  isHeld,
}: {
  readonly specimen: string
  readonly isHeld: boolean
}): boolean {
  const frame = document.querySelector<HTMLIFrameElement>('.stage-frame')
  return (
    document.querySelector('.stage-view')?.getAttribute('data-phase') ===
      'ready' &&
    frame?.getAttribute('src')?.startsWith(`${specimen}?`) === true &&
    frame.contentDocument?.URL === frame.src &&
    // Wait for the frame's reach to reflect whether the reader entered it, which arrives by a task (#15)
    frame.contentDocument.documentElement.hasAttribute('inert') === isHeld
  )
}

/**
 * Waits until the page is where the model says (its address, its title, its history state, its specimen running and
 * its frame's reach) and nothing on it moves any more, then a little longer. A page that never gets there is compared
 * all the same: each thing waited for here is a rule of its own ({@link ADDRESS_RULES}, {@link MODEL_RULES}), so the
 * comparison says what is wrong.
 *
 * The walker calls it after every action.
 *
 * @param page - The page.
 * @param state - Where the model says the walk stands.
 *
 * @example
 * ```ts
 * await arrival(page, START)
 * ```
 */
export async function arrival(page: Page, state: WalkState): Promise<void> {
  const entry = entryOf(state)
  const variant = variantAt(entry)
  await page
    .waitForFunction(
      ({ address, title }) => {
        const { pathname, search, hash } = window.location
        return (
          `${pathname}${search}${hash}` === address &&
          document.querySelector('h1')?.textContent.trim() === title &&
          // The history entry's state arrives in a task on hashchange after a skip link (#15)
          window.history.state !== null
        )
      },
      { address: addressOf(entry), title: PAGES[entry.page].title },
      { timeout: ARRIVAL_TIMEOUT_MS, polling: 20 },
    )
    .catch(() => undefined)
  // On an entry, the stage runs the specimen of the variant and its reach matches whether the reader entered it
  if (variant !== undefined) {
    await page
      .waitForFunction(
        isRunningSpecimen,
        { specimen: `/specimens/${variant.id}`, isHeld: !state.isEntered },
        {
          timeout: ARRIVAL_TIMEOUT_MS,
          polling: 20,
        },
      )
      .catch(() => undefined)
  }
  // On the changelog page, wait until the filter script has revealed its controls
  if (entry.page === 'changelog') {
    await page
      .waitForFunction(
        () =>
          document
            .querySelector('[data-changelog-filters]')
            ?.hasAttribute('hidden') === false,
        undefined,
        { timeout: ARRIVAL_TIMEOUT_MS, polling: 20 },
      )
      .catch(() => undefined)
  }
  await page
    .waitForFunction(isPageStill, SETTLED_MS, {
      timeout: ARRIVAL_TIMEOUT_MS,
      polling: 20,
    })
    .catch(() => undefined)
  await page.waitForTimeout(GRACE_MS)
}

/**
 * The parts of an entry's stage, each by its name and what only it has, so that one a page before left behind alone is
 * found too: the stage, its bar, the tabs, its view and its frame, and the side column beside it (its "Used for" and
 * its checks), and each control a reader can operate on its own, whatever holds it: "Skip the specimen", a tab, the
 * bar's tools ("Accessibility tree", "Open in a new tab"), a step at an end of the tabs ("Show 3 later variants"),
 * "Operate the specimen", the view's other buttons and links ("Play", "Try again", the notice's "Open in a new tab"), the
 * strip that says how to leave the specimen, its "Leave the specimen" and its words (whose own style sheet hides them
 * only on an entry page), the words at the cut that say how to scroll the specimen, and the accessibility tree.
 */
const STAGE_PARTS: readonly (readonly [string, string])[] = [
  ['a stage', '.stage'],
  ['a link that skips a specimen', '.stage-skip'],
  ['a stage bar', '.stage-bar'],
  ['a capsule that holds tabs of variants', '.stage-tabs-frame'],
  ['tabs of variants', '.stage-tabs'],
  ['a tab of a variant', '.stage-tab'],
  ['a step at an end of tabs of variants', '.stage-tabs-step'],
  ['a tool of a stage bar', '.stage-tool'],
  ['a stage view', '.stage-view'],
  ['a button that lets a reader into a specimen', '.stage-operate'],
  ['a button or link of a stage view', 'button.stage-pill, a.stage-pill'],
  ['a strip that says how to leave a specimen', '.stage-leave'],
  ['a button that lets a reader out of a specimen', '.stage-leave-button'],
  ['words that say how to leave a specimen', '.stage-leave-hint'],
  ['words that say how to scroll a specimen', '.stage-more'],
  ['an accessibility tree of a variant', '.stage-tree'],
  ['a stage frame', '.stage-frame'],
  ['a side column beside a stage', '.first-screen-side'],
]

/** The places focus can be that the model knows, and the element each is. */
const PLACES: readonly (readonly [string, string])[] = [
  ['frame', 'iframe.stage-frame'],
  ['operate', '.stage-operate'],
  ['side', '.first-screen-side'],
]

/**
 * Reads the words the page shows in the elements a selector finds, leaving out the ones it hides.
 *
 * @param page - The page.
 * @param selector - The selector.
 * @returns The visible words, or `null` when nothing shows.
 */
async function wordsIn(page: Page, selector: string): Promise<string | null> {
  return page.evaluate((where) => {
    const words = [...document.querySelectorAll(where)]
      .filter((element) => element.checkVisibility())
      .map((element) => element.textContent.trim())
    return words.length === 0 ? null : words.join(' ')
  }, selector)
}

/**
 * Says where focus is, in the model's words.
 *
 * @param page - The page.
 * @returns A place of {@link PLACES}, `tab:` and the tab's words, or `elsewhere`.
 */
async function placeOfFocus(page: Page): Promise<string> {
  return page.evaluate((places) => {
    const active = document.activeElement
    const place = places.find(([, selector]) => active?.matches(selector))
    const tab = active?.matches('[role="tab"]') ? active.textContent.trim() : ''
    return tab === '' ? String(place?.[0] ?? 'elsewhere') : `tab:${tab}`
  }, PLACES)
}

/**
 * Reads the stage's frame and its view: the frame's title, where it stands, and what the view is named after.
 *
 * @param page - The page.
 * @returns What the stage says of itself; `null` each on a page without a stage.
 */
async function stageFacts(
  page: Page,
): Promise<
  Pick<Observation, 'frameTitle' | 'phase' | 'isEntered' | 'viewName'>
> {
  return page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('.stage-frame')
    const view = document.querySelector('.stage-view')
    const nameId = view?.getAttribute('aria-labelledby') ?? ''
    return {
      frameTitle: frame?.title ?? null,
      phase: view?.getAttribute('data-phase') ?? null,
      isEntered: view?.hasAttribute('data-entered') === true,
      viewName: document.getElementById(nameId)?.textContent.trim() ?? null,
    }
  })
}

/**
 * Lists the parts of a stage the page holds ({@link STAGE_PARTS}), whatever they show or say of themselves: a view
 * without its mark of where it stands is a view all the same.
 *
 * @param page - The page.
 * @returns Their names, in the order of {@link STAGE_PARTS}; none on a page without a stage.
 */
async function stagePartsOf(page: Page): Promise<string[]> {
  return page.evaluate(
    (parts) =>
      parts
        .filter(([, selector]) => document.querySelector(selector) !== null)
        .map(([name]) => name),
    STAGE_PARTS,
  )
}

/**
 * Reads what the stage's frame holds: the address the stage gave it and the one its document runs, and, in the
 * specimen's own page (of the same origin), whether that page is out of reach and its drawer, panel or dialog open (the
 * specimens mark it `data-specimen-overlay`, and `data-open` while it is open).
 *
 * @param page - The page.
 * @returns What the frame holds; `null` each without a frame, and all but its address without a document it lets the
 * page read (the browser's own page of a failed load).
 */
async function frameFacts(
  page: Page,
): Promise<
  Pick<
    Observation,
    'frameAddress' | 'frameRunning' | 'isFrameHeld' | 'isOverlayOpen'
  >
> {
  return page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('.stage-frame')
    const frameAddress = frame?.getAttribute('src') ?? null
    const frameDocument = frame?.contentDocument
    // Without a frame, or without a document the page can read, the frame says only where the stage sent it
    if (!frameDocument) {
      return {
        frameAddress,
        frameRunning: null,
        isFrameHeld: null,
        isOverlayOpen: null,
      }
    }
    const { pathname, search } = frameDocument.location
    return {
      frameAddress,
      frameRunning: `${pathname}${search}`,
      isFrameHeld: frameDocument.documentElement.hasAttribute('inert'),
      isOverlayOpen:
        frameDocument.querySelector('[data-specimen-overlay][data-open]') !==
        null,
    }
  })
}

/**
 * Tells which document the stage's frame runs. A document keeps the number it was given; one that was loaded since, at
 * whatever address, has none yet and gets the next.
 *
 * @param page - The page.
 * @returns The document's number, or `null` without a frame.
 */
async function documentOfFrame(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('.stage-frame')
    const frameDocument = frame?.contentDocument
    // Without a frame, or without a document the page can read, there is no document to number
    if (!frameDocument) {
      return null
    }
    const given = Number(Reflect.get(frameDocument, 'walkNumber') ?? 0)
    // A document seen before keeps its number, so that the load of another one shows as a new number
    if (given > 0) {
      return given
    }
    const next = Number(Reflect.get(window, 'walkDocuments') ?? 0) + 1
    Reflect.set(window, 'walkDocuments', next)
    Reflect.set(frameDocument, 'walkNumber', next)
    return next
  })
}

/** Raw version row snapshot read from `[data-changelog-version]`. */
interface RawChangelogVersion {
  readonly id: string
  readonly hidden: boolean
  readonly names: readonly {
    readonly area: string
    readonly text: string
    readonly hidden: boolean
  }[]
}

/** Evaluated result for a single changelog version row. */
interface VersionEvaluation {
  readonly shownCount: number
  readonly isRowShown: boolean
  readonly wrongRow: boolean
  readonly wrongNames: readonly string[]
}

/**
 * Evaluates one changelog version row against the active filter.
 *
 * @param version - The version row snapshot.
 * @param area - Pressed area id, or empty string for all areas.
 * @param words - Lowercased trimmed search query.
 * @param isFiltering - Whether any filter is active.
 * @returns Matched count, row visibility and any hidden-state mismatches.
 */
function evaluateChangelogVersion(
  version: RawChangelogVersion,
  area: string,
  words: string,
  isFiltering: boolean,
): VersionEvaluation {
  const matchesOf = (item: RawChangelogVersion['names'][number]): boolean =>
    (area === '' || item.area === area) && item.text.includes(words)
  const wrongNames = version.names
    .filter((item) => item.hidden === matchesOf(item))
    .map((item) => `${version.id}:${item.text}`)
  const shownCount = version.names.filter(matchesOf).length
  const expectedRowHidden = isFiltering && shownCount === 0
  return {
    shownCount,
    isRowShown: !expectedRowHidden,
    wrongRow: version.hidden !== expectedRowHidden,
    wrongNames,
  }
}

/**
 * Formats the expected status line for the changelog filter.
 *
 * @param isFiltering - Whether any filter is active.
 * @param shownNames - Number of matching names across shown versions.
 * @param shownVersions - Number of visible versions.
 * @returns The expected status text, or empty string when unfiltered.
 */
function formatChangelogStatus(
  isFiltering: boolean,
  shownNames: number,
  shownVersions: number,
): string {
  // Status stays empty when no filter is active
  if (!isFiltering) {
    return ''
  }
  const nameUnit = shownNames === 1 ? 'name' : 'names'
  const versionUnit = shownVersions === 1 ? 'version' : 'versions'
  return `Showing ${String(shownNames)} ${nameUnit} in ${String(shownVersions)} ${versionUnit}.`
}

/**
 * Reads the changelog filter's controls and version rows from the DOM and checks each row's and name's `hidden`
 * attribute against the active filter (`area` and `query`).
 *
 * {@link observe} calls it on every step.
 *
 * @param page - The page.
 * @returns The changelog observation, or `null` on a page without `[data-changelog]`.
 */
async function changelogFacts(
  page: Page,
): Promise<ChangelogObservation | null> {
  const controls = await page.evaluate(() => {
    const root = document.querySelector('[data-changelog]')
    // A page without a changelog holds nothing to read
    if (root === null) {
      return null
    }
    const readText = (selector: string): string =>
      (root.querySelector(selector)?.textContent ?? '').trim()
    const isHidden = (selector: string): boolean =>
      root.querySelector(selector)?.hasAttribute('hidden') !== false
    const field = root.querySelector<HTMLInputElement>('[data-changelog-query]')
    const details = root.querySelector<HTMLDetailsElement>(
      '[data-version="baseline"] details',
    )
    return {
      filtersHidden: isHidden('[data-changelog-filters]'),
      pressedAreas: [
        ...root.querySelectorAll('[data-changelog-area][aria-pressed="true"]'),
      ].map((button) => button.getAttribute('data-changelog-area') ?? ''),
      query: field ? field.value : '',
      status: readText('[data-changelog-status]'),
      clearHidden: isHidden('[data-changelog-clear]'),
      baselineOpen: Boolean(details?.open),
    }
  })
  // Non-changelog pages carry no filter state
  if (controls === null) {
    return null
  }
  const versions = await page.evaluate((): RawChangelogVersion[] =>
    [...document.querySelectorAll<HTMLElement>('[data-changelog-version]')].map(
      (version) => ({
        id: version.getAttribute('data-version') ?? '',
        hidden: version.hasAttribute('hidden'),
        names: [
          ...version.querySelectorAll<HTMLElement>('[data-changelog-name]'),
        ].map((name) => ({
          area: name.getAttribute('data-area') ?? '',
          text: name.getAttribute('data-name') ?? '',
          hidden: name.hasAttribute('hidden'),
        })),
      }),
    ),
  )
  const area = controls.pressedAreas[0] ?? ''
  const words = controls.query.trim().toLowerCase()
  const isFiltering = area !== '' || words !== ''
  const checked = versions.map((version) =>
    evaluateChangelogVersion(version, area, words, isFiltering),
  )
  const shownVersions = checked.filter((item) => item.isRowShown).length
  const shownNames = checked.reduce((sum, item) => sum + item.shownCount, 0)
  return {
    ...controls,
    expectedStatus: formatChangelogStatus(
      isFiltering,
      isFiltering ? shownNames : 0,
      shownVersions,
    ),
    wrongHiddenRows: versions
      .filter((_, index) => checked[index]?.wrongRow === true)
      .map((version) => version.id),
    wrongHiddenNames: checked.flatMap((item) => item.wrongNames),
  }
}

/**
 * Reads the page as a reader finds it.
 *
 * The walker calls it after every action, once {@link arrival} has let the page settle.
 *
 * @param page - The page.
 * @returns What the page shows.
 *
 * @example
 * ```ts
 * (await observe(page)).title // => 'Drawer'
 * ```
 */
export async function observe(page: Page): Promise<Observation> {
  const place = await page.evaluate(() => {
    const root = document.documentElement
    return {
      address: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      hasHistoryState: window.history.state !== null,
      isPageAsked: root.hasAttribute('data-page-asked'),
      isStageSwitching: root.hasAttribute('data-stage-switch'),
      readyState: document.readyState,
    }
  })
  return {
    ...place,
    title: await wordsIn(page, '#blume-content article > h1'),
    selectedTab: await wordsIn(page, '[role="tab"][aria-selected="true"]'),
    usedFor: await wordsIn(page, '.first-screen-side .entry-used-for'),
    ...(await stageFacts(page)),
    stageParts: await stagePartsOf(page),
    ...(await frameFacts(page)),
    frameDocument: await documentOfFrame(page),
    focus: await placeOfFocus(page),
    moving: await partsStillMoving(page),
    changelog: await changelogFacts(page),
  }
}

/**
 * Gives the page the time a movement may take to stay still for {@link SETTLED_MS} in a row, then says what still
 * moves if it never did. Read last, after everything else: a movement that begins a moment after the page was still
 * (the "Operate" label fading in under the pointer, once the reader has left the specimen, or once a scroll has
 * carried it there) has its time all the same, and one that never ends is reported. What begins only after the page
 * has stayed still that long is the next step's: no look is taken after the page has settled.
 *
 * @param page - The page.
 * @returns What still moves once that time is up; none when the page has settled.
 */
async function partsStillMoving(page: Page): Promise<string[]> {
  const isSettled = await page
    .waitForFunction(isPageStill, SETTLED_MS, {
      timeout: ARRIVAL_TIMEOUT_MS,
      polling: 20,
    })
    .then(
      () => true,
      () => false,
    )
  // A page that has stayed still for the whole time has nothing that still moves
  if (isSettled) {
    return []
  }
  const parts = await page.evaluate(movingParts, SCROLL_QUIET_MS)
  // Between two movements the page can be still for a moment, never for long enough
  return parts.length > 0
    ? parts
    : [`the page never stayed still for ${SETTLED_MS}ms`]
}

/** One rule about what a reader finds, with the words that say how the page breaks it, or `null` when it holds. */
type Rule = (
  seen: Observation,
  state: WalkState,
  texts: ReadonlyMap<string, VariantTexts>,
) => string | null

/**
 * Compares two values and says so in words when they differ.
 *
 * @param what - What is compared.
 * @param seen - What the page shows.
 * @param expected - What the model says.
 * @returns The words, or `null` when the values are the same.
 */
function differs(
  what: string,
  seen: unknown,
  expected: unknown,
): string | null {
  return seen === expected
    ? null
    : `${what}: the page has ${JSON.stringify(seen)}, not ${JSON.stringify(expected)}`
}

/** The title of the variant the model says is on the stage, or `undefined` on a page without a stage. */
const titleOf = (state: WalkState): string | undefined =>
  variantAt(entryOf(state))?.title

/**
 * Reads the token of a load of the stage's frame from an address of it: the stage gives each load a token of its own
 * (`?token=`), so two documents of the same specimen differ by it.
 *
 * @param address - The address, from the site's root, or `null`.
 * @returns The token, or `null` when there is none.
 *
 * @example
 * ```ts
 * tokenOf('/specimens/drawer--push?token=k2') // => 'k2'
 * ```
 */
function tokenOf(address: string | null): string | null {
  return address === null
    ? null
    : new URL(address, 'http://walk.invalid').searchParams.get('token')
}

/**
 * What has to hold after every action, whatever came before: everything the page shows agrees with its own address,
 * and a page whose address has no stage shows no part of one. The walk of steps that cross each other
 * ({@link addressViolations}) can judge a page by these alone.
 */
const ADDRESS_RULES: readonly Rule[] = [
  // The address and the page on screen are the same place
  (seen, state) => differs('address', seen.address, addressOf(entryOf(state))),
  (seen, state) =>
    differs('title', seen.title, PAGES[entryOf(state).page].title),
  // The tab selected is the variant on the stage
  (seen, state) => {
    const hasTabs = PAGES[entryOf(state).page].variants.length > 1
    return hasTabs
      ? differs('selected tab', seen.selectedTab, titleOf(state))
      : null
  },
  // Used for is the entry's own text: the words of the file of the variant on the stage, and the same words whichever
  // variant that is (a file that follows its variant would show a page that follows the stage)
  (seen, state, texts) => {
    const id = variantAt(entryOf(state))?.id
    const entryId = PAGES[entryOf(state).page].variants[0]?.id
    // A page without a stage has no Used for
    if (id === undefined || entryId === undefined) {
      return null
    }
    return (
      differs('Used for', seen.usedFor, texts.get(id)?.usedFor) ??
      differs(
        'Used for of the entry',
        seen.usedFor,
        texts.get(entryId)?.usedFor,
      )
    )
  },
  (seen, state) => {
    const title = titleOf(state)
    return title === undefined
      ? null
      : differs('name of the view', seen.viewName, title)
  },
  // The specimen of that variant runs: the stage asked for it, and the frame's own document is it, from the stage's
  // latest load (history can bring another document into the frame and leave its address as it was)
  (seen, state) => {
    const id = variantAt(entryOf(state))?.id
    return id === undefined
      ? null
      : differs(
          'specimen',
          seen.frameAddress?.split('?')[0],
          `/specimens/${id}`,
        )
  },
  (seen, state) => {
    const id = variantAt(entryOf(state))?.id
    return id === undefined
      ? null
      : differs(
          'specimen running',
          seen.frameRunning?.split('?')[0],
          `/specimens/${id}`,
        )
  },
  (seen, state) =>
    titleOf(state) === undefined ||
    tokenOf(seen.frameRunning) === tokenOf(seen.frameAddress)
      ? null
      : 'specimen running: the frame runs another load than the one the stage asked for',
  // On an entry the stage runs its specimen; a page without a stage holds no part of one, not even one that the page
  // before it left behind (its view, whatever it says of where it stands, its frame, its bar, the side column beside it)
  (seen, state) => {
    // An entry's stage says where it stands
    if (titleOf(state) !== undefined) {
      return differs('stage', seen.phase, 'ready')
    }
    return seen.stageParts.length === 0
      ? null
      : `stage: the page holds ${seen.stageParts.join(', ')}, though its address has no stage`
  },
  // The frame is titled after the variant it runs; a page without a stage has no frame at all
  (seen, state) => {
    const title = titleOf(state)
    return differs(
      'frame title',
      seen.frameTitle,
      title === undefined
        ? null
        : `${PAGES[entryOf(state).page].title}, the ${title} variant, running`,
    )
  },
  // Every entry of the history is one the router can come back to
  (seen) => (seen.hasHistoryState ? null : 'history: the entry has no state'),
  // A movement ends: a page has arrived within a second, and nothing on it still moves seconds after a step
  (seen) =>
    seen.moving.length === 0
      ? null
      : `motion: still moving: ${seen.moving.join(', ')}`,
  // On `/changelog`, the filter controls are shown and agree with the active filter; no other page holds a changelog
  (seen, state) => {
    const isChangelog = entryOf(state).page === 'changelog'
    // Non-changelog pages must not carry stale changelog filter elements
    if (!isChangelog) {
      return seen.changelog === null
        ? null
        : 'changelog: page holds a changelog outside /changelog'
    }
    return seen.changelog === null
      ? 'changelog: missing changelog on /changelog'
      : null
  },
  (seen, state) =>
    entryOf(state).page !== 'changelog' || seen.changelog === null
      ? null
      : differs(
          'changelog filters hidden',
          seen.changelog.filtersHidden,
          false,
        ),
  (seen, state) =>
    entryOf(state).page !== 'changelog' || seen.changelog === null
      ? null
      : differs(
          'changelog pressed area count',
          seen.changelog.pressedAreas.length,
          1,
        ),
  (seen, state) =>
    entryOf(state).page !== 'changelog' || seen.changelog === null
      ? null
      : differs(
          'changelog status',
          seen.changelog.status,
          seen.changelog.expectedStatus,
        ),
  (seen, state) => {
    // Only check the clear button visibility on `/changelog`
    if (entryOf(state).page !== 'changelog' || seen.changelog === null) {
      return null
    }
    const isFiltering =
      (seen.changelog.pressedAreas[0] ?? '') !== '' ||
      seen.changelog.query.trim() !== ''
    return differs(
      'changelog clear button hidden',
      seen.changelog.clearHidden,
      !isFiltering,
    )
  },
  (seen, state) =>
    entryOf(state).page !== 'changelog' ||
    seen.changelog === null ||
    seen.changelog.wrongHiddenRows.length === 0
      ? null
      : `changelog rows hidden mismatch: ${seen.changelog.wrongHiddenRows.join(', ')}`,
  (seen, state) =>
    entryOf(state).page !== 'changelog' ||
    seen.changelog === null ||
    seen.changelog.wrongHiddenNames.length === 0
      ? null
      : `changelog names hidden mismatch: ${seen.changelog.wrongHiddenNames.join(', ')}`,
]

/** What has to hold after every action, by what the model says the reader has done: focus, specimen and changelog filter. */
const MODEL_RULES: readonly Rule[] = [
  // On `/changelog`, the pressed area, query and Baseline open state match the model
  (seen, state) =>
    entryOf(state).page !== 'changelog' || seen.changelog === null
      ? null
      : differs(
          'changelog pressed area',
          seen.changelog.pressedAreas[0] ?? null,
          state.changelog.area,
        ),
  (seen, state) =>
    entryOf(state).page !== 'changelog' || seen.changelog === null
      ? null
      : differs('changelog query', seen.changelog.query, state.changelog.query),
  (seen, state) =>
    entryOf(state).page !== 'changelog' || seen.changelog === null
      ? null
      : differs(
          'changelog baseline open',
          seen.changelog.baselineOpen,
          state.changelog.isBaselineOpen,
        ),
  // The reader is in the specimen when they went in, and not otherwise
  (seen, state) =>
    differs('inside the specimen', seen.isEntered, state.isEntered),
  (seen, state) =>
    titleOf(state) === undefined
      ? null
      : differs(
          "the specimen's page out of reach",
          seen.isFrameHeld,
          !state.isEntered,
        ),
  // The specimen's drawer, panel or dialog is open until the reader puts it away (Escape inside the specimen), and
  // again in a specimen loaded anew
  (seen, state) =>
    titleOf(state) === undefined
      ? null
      : differs(
          "the specimen's overlay open",
          seen.isOverlayOpen,
          state.isOverlayOpen,
        ),
  // Focus is where the reader put it
  (seen, state) => {
    const isAllowedGone = state.mayFocusBeGone && seen.focus === 'elsewhere'
    return state.focus === null || isAllowedGone
      ? null
      : differs('focus', seen.focus, state.focus)
  },
  (seen, state) =>
    state.focus === null && seen.focus === 'frame' && !state.isEntered
      ? 'focus: it went into the frame by itself'
      : null,
]

/**
 * Says how a page breaks the rules, if it does.
 *
 * The walker calls it after every action.
 *
 * @param seen - What the page shows.
 * @param state - Where the model says the walk stands.
 * @param texts - Each variant's texts, by the variant's id.
 * @param last - The frame the walk saw before this action, or `null` at its start.
 * @returns The broken rules in words; none when the page is right.
 *
 * @example
 * ```ts
 * violations(seen, START, texts, null) // => []
 * ```
 */
export function violations(
  seen: Observation,
  state: WalkState,
  texts: ReadonlyMap<string, VariantTexts>,
  last: SeenFrame | null,
): string[] {
  const broken = [...ADDRESS_RULES, ...MODEL_RULES].map((rule) =>
    rule(seen, state, texts),
  )
  const isSameStay = last?.stay === state.stay
  // While the reader stays on a page and a variant, the specimen is not loaded again
  if (isSameStay) {
    broken.push(
      last.address === seen.frameAddress && last.document === seen.frameDocument
        ? null
        : 'frame: the specimen was loaded again',
    )
  }
  return broken.filter((words) => words !== null)
}

/**
 * What has to hold of a page at rest, whatever its address: what the walk of steps that cross each other waits for
 * ({@link isAtRest}) before it judges a page, each a rule of its own, so that a page that never comes to rest is
 * reported with what it never reached.
 */
const REST_RULES: readonly ((seen: Observation) => string | null)[] = [
  (seen) => (seen.isPageAsked ? 'rest: another page is still asked for' : null),
  (seen) =>
    seen.isStageSwitching
      ? 'rest: a switch of the stage is still under way'
      : null,
  (seen) =>
    seen.readyState === 'complete'
      ? null
      : `rest: the document is still ${seen.readyState}`,
]

/** The address of the page every walk's page has before its first one (`about:blank`): Back past that one leads there. */
const BEFORE_THE_WALK = 'blank'

/**
 * Says how a page breaks the rules that hold whatever came before: it is at rest ({@link REST_RULES}), and the page
 * on screen, its stage, its Used for and its history entry all agree with its address
 * ({@link ADDRESS_RULES}): a page whose address has no stage (the index) holds no part of one ({@link STAGE_PARTS}),
 * as a page before it could leave behind. Back past the walk's first page leaves the site for the page before it,
 * which then shows nothing of the site: no title and no part of a stage.
 *
 * The walk of steps that cross each other calls it once its steps have come to rest, or have had the time to, where
 * no model can say which of them won.
 *
 * @param seen - What the page shows.
 * @param texts - Each variant's texts, by the variant's id.
 * @returns The broken rules in words; none when the page is at rest and agrees with its address.
 *
 * @example
 * ```ts
 * addressViolations(seen, texts) // => []
 * ```
 */
export function addressViolations(
  seen: Observation,
  texts: ReadonlyMap<string, VariantTexts>,
): string[] {
  const unrested = REST_RULES.map((rule) => rule(seen)).filter(
    (words) => words !== null,
  )
  // Back has left the site: what agrees with that address is a page with nothing of the site on it
  if (seen.address === BEFORE_THE_WALK) {
    const siteParts = [
      ...(seen.title === null ? [] : [`the title "${seen.title}"`]),
      ...seen.stageParts,
    ]
    return siteParts.length === 0
      ? unrested
      : [
          ...unrested,
          `before the walk: the page still shows ${siteParts.join(', ')}`,
        ]
  }
  const entry = entryAtAddress(seen.address)
  // Any other address outside the walk's pages is a place no step leads to
  if (entry === null) {
    return [...unrested, `address: ${seen.address} is none of the walk's pages`]
  }
  const state: WalkState = { ...START, entries: [entry], at: 0 }
  return [
    ...unrested,
    ...ADDRESS_RULES.map((rule) => rule(seen, state, texts)).filter(
      (words) => words !== null,
    ),
  ]
}
