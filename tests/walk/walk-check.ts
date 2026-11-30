import type { Page } from '@playwright/test'

import { addressOf, entryOf, PAGES, variantAt } from './walk-state.ts'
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
  readonly isEntered: boolean
  readonly focus: string
  readonly outcome: string | null
  readonly clipboard: string | null
  readonly hasHistoryState: boolean
}

/** The frame the walk saw last: which visit and stay it belonged to, and its address with its token. */
export interface SeenFrame {
  readonly stay: number
  readonly address: string | null
}

/** How long a page may take to become what the model says before the walker compares it anyway. */
const ARRIVAL_TIMEOUT_MS = 4000

/** How long the walker lets a page that has arrived go on, so that something late (a stolen focus) still shows. */
const GRACE_MS = 40

/**
 * Waits until the page is where the model says (its address, its title, its specimen running), then a little longer.
 * A page that never gets there is compared all the same, and the comparison says what is wrong.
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
    frameTitle: await attributeOf(page, '.stage-frame', 'title'),
    frameAddress: await attributeOf(page, '.stage-frame', 'src'),
    isEntered:
      (await attributeOf(page, '.stage-view', 'data-entered')) !== null,
    focus: await placeOfFocus(page),
    outcome: await attributeOf(
      page,
      '.first-screen-prompt > .copy-control',
      'data-outcome',
    ),
  }
}

/** One rule about what a reader finds, with the words that say how the page breaks it, or `null` when it holds. */
type Rule = (
  seen: Observation,
  state: WalkState,
  prompts: ReadonlyMap<string, string>,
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

/** What has to hold after every action. */
const RULES: readonly Rule[] = [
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
  (seen, state, prompts) => {
    const id = variantAt(entryOf(state))?.id
    return id === undefined
      ? null
      : differs('Prompt', seen.prompt, prompts.get(id))
  },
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
  // The reader is in the specimen when they went in, and not otherwise
  (seen, state) =>
    differs('inside the specimen', seen.isEntered, state.isEntered),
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
  // "Copied" is said only of what the clipboard holds, and the text to copy by hand is there only after a refusal
  (seen, state, prompts) => {
    const prompt = prompts.get(variantAt(entryOf(state))?.id ?? '') ?? ''
    return seen.outcome === 'copied' &&
      !(seen.clipboard ?? '').startsWith(prompt)
      ? 'copied: the clipboard holds another text'
      : null
  },
  (seen, state) =>
    differs(
      'text to copy by hand',
      seen.outcome === 'refused',
      state.isBoxOpen,
    ),
  // Every entry of the history is one the router can come back to
  (seen) => (seen.hasHistoryState ? null : 'history: the entry has no state'),
]

/**
 * Says how a page breaks the rules, if it does.
 *
 * The walker calls it after every action.
 *
 * @param seen - What the page shows.
 * @param state - Where the model says the walk stands.
 * @param prompts - Each variant's Prompt, by the variant's id.
 * @param last - The frame the walk saw before this action, or `null` at its start.
 * @returns The broken rules in words; none when the page is right.
 *
 * @example
 * ```ts
 * violations(seen, START, prompts, null) // => []
 * ```
 */
export function violations(
  seen: Observation,
  state: WalkState,
  prompts: ReadonlyMap<string, string>,
  last: SeenFrame | null,
): string[] {
  const broken = RULES.map((rule) => rule(seen, state, prompts))
  const isSameStay = last?.stay === state.stay
  // While the reader stays on a page and a variant, the specimen is not loaded again
  if (isSameStay) {
    broken.push(
      last.address === seen.frameAddress
        ? null
        : 'frame: the specimen was loaded again',
    )
  }
  return broken.filter((words) => words !== null)
}
