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

/** What the browser shows after an action, as a reader or their assistive technology would find it. */
export interface Observation {
  readonly address: string
  readonly title: string | null
  readonly selectedTab: string | null
  readonly prompt: string | null
  readonly copyLabel: string | null
  readonly frameTitle: string | null
  readonly frameAddress: string | null
  /** The document the frame runs, by a number the walker gives each one it meets; `null` without a frame. */
  readonly frameDocument: number | null
  /** Where the stage's frame stands (`ready` once its specimen runs), or `null` on a page without a stage. */
  readonly phase: string | null
  /** Whether the specimen's own page is out of the reader's reach, or `null` without one. */
  readonly isFrameHeld: boolean | null
  /** The words of the element the stage's view is named after. */
  readonly viewName: string | null
  readonly isEntered: boolean
  readonly focus: string
  readonly outcome: string | null
  readonly clipboard: string | null
  readonly hasHistoryState: boolean
  /** What on the page still moves: each view transition, animation or transition that ends and is running. */
  readonly moving: readonly string[]
}

/** The frame the walk saw last: which stay it belonged to, its address with its token, and the document it ran. */
export interface SeenFrame {
  readonly stay: number
  readonly address: string | null
  readonly document: number | null
}

/** What a variant's file says of it: the Prompt the page shows, and the whole text a copy puts on the clipboard. */
export interface VariantTexts {
  readonly prompt: string
  readonly copyText: string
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
 * Tells, in the page, whether nothing on it moves any more: it has not scrolled for a while (the walker's page notes
 * when it last did, `walk-page.ts`), and every animation that ends (a view transition's, a CSS animation's or
 * transition's) has ended. One that never ends is the page's own business, never a step's.
 *
 * The walker waits for it before it compares the page with its model ({@link arrival}), and the walk of steps that
 * cross each other before it judges the page (`cross.spec.ts`); it runs in the page, through `page.waitForFunction`.
 *
 * @param quietMs - How long the page must have gone without scrolling ({@link SCROLL_QUIET_MS}).
 * @returns Whether the page is still.
 *
 * @example
 * ```ts
 * await page.waitForFunction(isPageStill, SCROLL_QUIET_MS) // once the scroll, the slide and the fade are over
 * ```
 */
export function isPageStill(quietMs: number): boolean {
  const lastScrollAt: unknown = Reflect.get(window, 'walkLastScrollAt')
  const isScrolling =
    typeof lastScrollAt === 'number' &&
    performance.now() - lastScrollAt < quietMs
  return (
    !isScrolling &&
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== 'running' ||
          animation.effect?.getComputedTiming().iterations === Infinity,
      )
  )
}

/**
 * Tells, in the page, whether it is at rest as far as a step can move it: no other page asked for, the window loaded,
 * no switch of the stage under way (with motion the stage shows the variant a frame after the press, once the browser
 * has its picture), and the stage's specimen running on an entry.
 *
 * The walk of steps that cross each other waits for it, and for {@link isPageStill}, before it judges the page
 * (`cross.spec.ts`); it runs in the page, through `page.waitForFunction`.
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
 * Says, in the page, what on it still moves: each animation that ends and is running, by what it moves and where.
 *
 * @returns One line for each, as `<property or name> on <element>`.
 */
function movingParts(): string[] {
  return document
    .getAnimations()
    .filter(
      (animation) =>
        animation.playState === 'running' &&
        animation.effect?.getComputedTiming().iterations !== Infinity,
    )
    .map((animation) => {
      const what =
        animation instanceof CSSTransition
          ? animation.transitionProperty
          : animation instanceof CSSAnimation
            ? animation.animationName
            : 'an animation'
      const effect = animation.effect
      const target = effect instanceof KeyframeEffect ? effect.target : null
      const where =
        target === null
          ? 'nothing'
          : `${target.tagName.toLowerCase()}.${[...target.classList].join('.')}${effect instanceof KeyframeEffect ? (effect.pseudoElement ?? '') : ''}`
      return `${what} on ${where}`
    })
}

/**
 * Waits until the page is where the model says (its address, its title, its specimen running) and nothing on it moves
 * any more, then a little longer. A page that never gets there is compared all the same: each thing waited for here is
 * a rule of its own ({@link ADDRESS_RULES}), so the comparison says what is wrong.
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
      ({ address, title, specimen }) => {
        const { pathname, search, hash } = window.location
        const view = document.querySelector('.stage-view')
        const frame = document.querySelector('.stage-frame')
        const isRunning =
          view?.getAttribute('data-phase') === 'ready' &&
          (frame?.getAttribute('src') ?? '').startsWith(`${specimen}?`)
        return (
          `${pathname}${search}${hash}` === address &&
          document.querySelector('h1')?.textContent.trim() === title &&
          (specimen === null || isRunning)
        )
      },
      {
        address: addressOf(entry),
        title: PAGES[entry.page].title,
        specimen: variant === undefined ? null : `/specimens/${variant.id}`,
      },
      { timeout: ARRIVAL_TIMEOUT_MS, polling: 20 },
    )
    .catch(() => undefined)
  await page
    .waitForFunction(isPageStill, SCROLL_QUIET_MS, {
      timeout: ARRIVAL_TIMEOUT_MS,
      polling: 20,
    })
    .catch(() => undefined)
  await page.waitForTimeout(GRACE_MS)
}

/** The places focus can be that the model knows, and the element each is. */
const PLACES: readonly (readonly [string, string])[] = [
  ['frame', 'iframe.stage-frame'],
  ['box', '.copy-by-hand-text'],
  ['copy', '.first-screen-prompt > .copy-control > .copy-button'],
  ['operate', '.stage-operate'],
  ['prompt', '.first-screen-prompt'],
]

/**
 * Reads an attribute of the first element a selector finds.
 *
 * @param page - The page.
 * @param selector - The selector.
 * @param attribute - The attribute's name.
 * @returns Its value, or `null` without the element or the attribute.
 */
async function attributeOf(
  page: Page,
  selector: string,
  attribute: string,
): Promise<string | null> {
  return page.evaluate(
    ([where, name]) =>
      document.querySelector(String(where))?.getAttribute(String(name)) ?? null,
    [selector, attribute],
  )
}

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
 * Reads the stage's frame and its view: the frame's address and title, where it stands, whether the specimen's own
 * page (of the same origin) is out of reach, and what the view is named after.
 *
 * @param page - The page.
 * @returns What the stage says of itself; `null` each on a page without a stage.
 */
async function stageFacts(
  page: Page,
): Promise<
  Pick<
    Observation,
    | 'frameAddress'
    | 'frameTitle'
    | 'phase'
    | 'isFrameHeld'
    | 'isEntered'
    | 'viewName'
  >
> {
  return page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('.stage-frame')
    const view = document.querySelector('.stage-view')
    const nameId = view?.getAttribute('aria-labelledby') ?? ''
    return {
      frameAddress: frame?.getAttribute('src') ?? null,
      frameTitle: frame?.title ?? null,
      phase: view?.getAttribute('data-phase') ?? null,
      isFrameHeld:
        frame?.contentDocument?.documentElement.hasAttribute('inert') ?? null,
      isEntered: view?.hasAttribute('data-entered') === true,
      viewName: document.getElementById(nameId)?.textContent.trim() ?? null,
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
    if (!frameDocument) {
      return null
    }
    const given = Number(Reflect.get(frameDocument, 'walkNumber') ?? 0)
    if (given > 0) {
      return given
    }
    const next = Number(Reflect.get(window, 'walkDocuments') ?? 0) + 1
    Reflect.set(window, 'walkDocuments', next)
    Reflect.set(frameDocument, 'walkNumber', next)
    return next
  })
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
    const clipboard: unknown = Reflect.get(window, 'walkClipboardText')
    return {
      address: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      clipboard: typeof clipboard === 'string' ? clipboard : null,
      hasHistoryState: window.history.state !== null,
    }
  })
  return {
    ...place,
    title: await wordsIn(page, '#blume-content article > h1'),
    selectedTab: await wordsIn(page, '[role="tab"][aria-selected="true"]'),
    prompt: await wordsIn(page, '.first-screen-prompt-text'),
    copyLabel: await wordsIn(
      page,
      '.first-screen-prompt > .copy-control [data-face="label"] :not(:has(*))',
    ),
    ...(await stageFacts(page)),
    frameDocument: await documentOfFrame(page),
    focus: await placeOfFocus(page),
    outcome: await attributeOf(
      page,
      '.first-screen-prompt > .copy-control',
      'data-outcome',
    ),
    moving: await partsStillMoving(page),
  }
}

/**
 * Gives a movement that is under way the time a movement may take, then says what still moves. Read last, after
 * everything else: a movement that began a moment after the page arrived (the "Operate" label fading in under the
 * pointer, once the reader has left the specimen) has its time all the same.
 *
 * @param page - The page.
 * @returns What still moves once that time is up; none when everything has come to rest.
 */
async function partsStillMoving(page: Page): Promise<string[]> {
  await page
    .waitForFunction(isPageStill, SCROLL_QUIET_MS, {
      timeout: ARRIVAL_TIMEOUT_MS,
      polling: 20,
    })
    .catch(() => undefined)
  return page.evaluate(movingParts)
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
 * What has to hold after every action, whatever came before: everything the page shows agrees with its own address.
 * The walk of steps that cross each other ({@link addressViolations}) can judge a page by these alone.
 */
const ADDRESS_RULES: readonly Rule[] = [
  // The address and the page on screen are the same place
  (seen, state) => differs('address', seen.address, addressOf(entryOf(state))),
  (seen, state) =>
    differs('title', seen.title, PAGES[entryOf(state).page].title),
  // Everything the first screen says is about one variant
  (seen, state) => {
    const hasTabs = PAGES[entryOf(state).page].variants.length > 1
    return hasTabs
      ? differs('selected tab', seen.selectedTab, titleOf(state))
      : null
  },
  (seen, state, texts) => {
    const id = variantAt(entryOf(state))?.id
    return id === undefined
      ? null
      : differs('Prompt', seen.prompt, texts.get(id)?.prompt)
  },
  (seen, state) => {
    const title = titleOf(state)
    return title === undefined
      ? null
      : differs('name of the view', seen.viewName, title)
  },
  // The specimen of that variant runs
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
  (seen, state) =>
    titleOf(state) === undefined ? null : differs('stage', seen.phase, 'ready'),
  (seen, state) => {
    const title = titleOf(state)
    const isNamed =
      title === undefined ||
      (seen.copyLabel ?? '').includes(title) ||
      seen.outcome === 'copied'
    return isNamed
      ? null
      : `copy label: "${seen.copyLabel}" does not name ${title}`
  },
  (seen, state) => {
    const title = titleOf(state)
    return title === undefined
      ? null
      : differs(
          'frame title',
          seen.frameTitle,
          `${PAGES[entryOf(state).page].title}, the ${title} variant, running`,
        )
  },
  (seen, state, texts) => {
    const shown = texts.get(variantAt(entryOf(state))?.id ?? '')
    return seen.outcome === 'copied' && seen.clipboard !== shown?.copyText
      ? 'copied: the clipboard holds another text'
      : null
  },
  // Every entry of the history is one the router can come back to
  (seen) => (seen.hasHistoryState ? null : 'history: the entry has no state'),
  // A movement ends: a page has arrived within a second, and nothing on it still moves seconds after a step
  (seen) =>
    seen.moving.length === 0
      ? null
      : `motion: still moving: ${seen.moving.join(', ')}`,
]

/** What has to hold after every action, by what the model says the reader has done: focus, the specimen, the copies. */
const MODEL_RULES: readonly Rule[] = [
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
  // Focus is where the reader put it
  (seen, state) => {
    const isAllowedGone = state.mayFocusBeGone && seen.focus === 'elsewhere'
    return state.focus === null || isAllowedGone
      ? null
      : differs('focus', seen.focus, state.focus)
  },
  (seen, state) =>
    state.focus === null &&
    ['frame', 'box'].includes(seen.focus) &&
    !state.isEntered
      ? `focus: it went into the ${seen.focus} by itself`
      : null,
  // The clipboard holds the whole text of the last copy the browser accepted, and nothing else
  (seen, state, texts) =>
    differs(
      'clipboard',
      seen.clipboard,
      texts.get(state.clipboard ?? '')?.copyText ?? null,
    ),
  // "Copied" is said of a copy that has just been accepted, and only of what the clipboard holds; the text to copy by
  // hand is there only after a refusal
  (seen, state) =>
    state.isJustCopied ? differs('outcome', seen.outcome, 'copied') : null,
  (seen, state) =>
    differs(
      'text to copy by hand',
      seen.outcome === 'refused',
      state.isBoxOpen,
    ),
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

/** The address of the page every walk's page has before its first one (`about:blank`): Back past that one leads there. */
const BEFORE_THE_WALK = 'blank'

/**
 * Says how a page breaks the rules that hold whatever came before ({@link ADDRESS_RULES}): the page on screen, its
 * stage, its Prompt, its copy control and its history entry all agree with its address. Back past the walk's first page
 * leaves the site for the page before it, which then shows nothing of the site: no title and no stage.
 *
 * The walk of steps that cross each other calls it once its steps have come to rest, where no model can say which of
 * them won.
 *
 * @param seen - What the page shows.
 * @param texts - Each variant's texts, by the variant's id.
 * @returns The broken rules in words; none when the page agrees with its address.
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
  // Back has left the site: what agrees with that address is a page with nothing of the site on it
  if (seen.address === BEFORE_THE_WALK) {
    return seen.title === null && seen.phase === null
      ? []
      : [
          `before the walk: the page still shows ${String(seen.title)}, with a stage that is ${String(seen.phase)}`,
        ]
  }
  const entry = entryAtAddress(seen.address)
  // Any other address outside the walk's pages is a place no step leads to
  if (entry === null) {
    return [`address: ${seen.address} is none of the walk's pages`]
  }
  const state: WalkState = { ...START, entries: [entry], at: 0 }
  return ADDRESS_RULES.map((rule) => rule(seen, state, texts)).filter(
    (words) => words !== null,
  )
}
