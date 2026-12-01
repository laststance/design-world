import type { Page } from '@playwright/test'

import {
  entryOf,
  follow,
  nameVariant,
  PAGES,
  travel,
  variantAt,
} from './walk-state.ts'
import type { WalkState } from './walk-state.ts'

/** One thing a reader can do: when it can be done, how it is done in the browser, and where it leaves the walk. */
export interface WalkAction {
  readonly name: string
  readonly isPossible: (state: WalkState) => boolean
  readonly perform: (page: Page, state: WalkState) => Promise<unknown>
  readonly next: (state: WalkState) => WalkState
}

/** The place "Skip to content" leads to, on every page. */
const CONTENT_HASH = '#blume-content'

/** The copy control of the first screen. */
const COPY_CONTROL = '.first-screen-prompt > .copy-control > .copy-button'

/**
 * What a keyboard press of the walker throws when its control did not take the focus: the key would go to whatever has
 * it. Its words say what kept the control from it, as Playwright says it of a press where it can (`element was detached
 * from the DOM`, `element is not visible`, `element is not enabled`, `element is inert`), or which element took the
 * focus instead.
 *
 * The keyboard presses of {@link ACTIONS} throw it; the walk of steps that cross each other tells a control that was
 * gone, a press that missed, from one that refused the press by these words (`walk-burst.ts`).
 *
 * @example
 * ```ts
 * throw new FocusNotTaken('element is not enabled')
 * ```
 */
export class FocusNotTaken extends Error {
  readonly hindrance: string

  constructor(hindrance: string) {
    super(`The control did not take the focus: ${hindrance}`)
    this.name = 'FocusNotTaken'
    this.hindrance = hindrance
  }
}

/**
 * Puts focus on a control, in the page, and says what kept it from taking it: done in one go, so that nothing of the
 * page comes between the focus and the look at where it went.
 *
 * @param control - The control.
 * @returns `null` once the control has the focus; otherwise what kept it from it: taken out of the page, hidden (also by
 * `visibility`), not enabled, inert, or the element that has the focus instead (by its tag and classes).
 */
function focusControl(control: Element): string | null {
  // An HTML or SVG element can take focus; an element of no such kind has none to take
  if (control instanceof HTMLElement || control instanceof SVGElement) {
    control.focus()
  }
  const focused = control.ownerDocument.activeElement
  // The control took it, whatever else it is
  if (focused === control) {
    return null
  }
  const reasons: readonly (readonly [boolean, string])[] = [
    [!control.isConnected, 'element was detached from the DOM'],
    [
      !control.checkVisibility({ visibilityProperty: true }),
      'element is not visible',
    ],
    [control.matches(':disabled'), 'element is not enabled'],
    [control.closest('[inert]') !== null, 'element is inert'],
  ]
  const where =
    focused === null
      ? 'nothing'
      : `${focused.tagName.toLowerCase()}${[...focused.classList].map((name) => `.${name}`).join('')}`
  return reasons.find(([isTrue]) => isTrue)?.[1] ?? `focus went to ${where}`
}

/**
 * Presses a control with the keyboard, which moves focus onto it in every engine (a pointer press does not in all),
 * once it has taken the focus: a control that does not take it (not enabled, inert, gone, or one whose focus another
 * element takes) is not pressed, and the press says why ({@link FocusNotTaken}).
 *
 * @param page - The page.
 * @param selector - The control.
 * @throws {@link FocusNotTaken} when the control did not take the focus.
 */
async function press(page: Page, selector: string): Promise<void> {
  const hindrance = await page.locator(selector).first().evaluate(focusControl)
  // The key would go to whatever has the focus instead
  if (hindrance !== null) {
    throw new FocusNotTaken(hindrance)
  }
  await page.keyboard.press('Enter')
}

/**
 * Sets how the page's clipboard answers from now on (the walker's stand-in for `navigator.clipboard`).
 *
 * @param page - The page.
 * @param answer - Accepts, refuses, or keeps the answer until the walk is over.
 */
async function answerCopies(
  page: Page,
  answer: 'accept' | 'refuse' | 'wait',
): Promise<void> {
  await page.evaluate((mode) => {
    Reflect.set(window, 'walkClipboardAnswer', mode)
  }, answer)
}

/**
 * Tells whether the walk is on an entry's page, which has a stage and a copy control.
 *
 * @param state - Where the walk stands.
 * @returns Whether it is.
 */
function isOnEntry(state: WalkState): boolean {
  return entryOf(state).page !== 'index'
}

/**
 * Makes the action of pressing a tab of the Drawer's stage.
 *
 * @param title - The variant's title, the tab's words.
 * @param id - The variant's id.
 * @returns The action.
 */
function pressTab(title: string, id: string): WalkAction {
  return {
    name: `tab ${title}`,
    isPossible: (state) => entryOf(state).page === 'drawer',
    perform: async (page): Promise<void> =>
      press(page, `[role="tab"]:text-is("${title}")`),
    next: (state) => {
      const isShown = variantAt(entryOf(state))?.id === id
      const moved = isShown ? state : nameVariant(state, id)
      return focused({ ...moved, isEntered: false }, `tab:${title}`)
    },
  }
}

/**
 * Puts the walk's focus where an action leaves it, for sure.
 *
 * @param state - Where the walk stands.
 * @param focus - Where focus is, or `null` when the action leaves that open.
 * @returns Where the walk stands.
 */
function focused(state: WalkState, focus: string | null): WalkState {
  return { ...state, focus, mayFocusBeGone: false }
}

/**
 * Follows a link to a place on the page: a new history entry, or the same one when the address already ends there.
 *
 * @param state - Where the walk stands.
 * @param hash - The place.
 * @param focus - Where the link leaves focus, when that is known.
 * @returns Where the walk stands.
 */
function goToPlace(
  state: WalkState,
  hash: string,
  focus: string | null,
): WalkState {
  const entry = entryOf(state)
  const moved = entry.hash === hash ? state : follow(state, { ...entry, hash })
  return focused({ ...moved, isEntered: false }, focus)
}

/**
 * Names the place "Skip the specimen" leads to.
 *
 * @param state - Where the walk stands.
 * @returns The fragment.
 */
function promptHash(state: WalkState): string {
  return `#${entryOf(state).page}-first-screen-prompt`
}

/**
 * Works out what a press on the copy control leads to.
 *
 * @param state - Where the walk stands.
 * @param outcome - What the press changes.
 * @returns Where the walk stands.
 */
function copy(state: WalkState, outcome: Partial<WalkState>): WalkState {
  return {
    ...state,
    isEntered: false,
    pending: null,
    mayFocusBeGone: false,
    focus: 'copy',
    ...outcome,
  }
}

/** The sixteen actions. */
export const ACTIONS: readonly WalkAction[] = [
  pressTab('Overlay', 'drawer--overlay'),
  pressTab('Push', 'drawer--push'),
  pressTab('Inline', 'drawer--inline'),
  {
    name: 'skip the specimen',
    isPossible: isOnEntry,
    perform: async (page): Promise<void> => press(page, '.stage-skip'),
    next: (state) => goToPlace(state, promptHash(state), 'prompt'),
  },
  {
    name: 'skip to content',
    isPossible: () => true,
    perform: async (page): Promise<void> =>
      press(page, `a[href="${CONTENT_HASH}"]`),
    next: (state) => goToPlace(state, CONTENT_HASH, null),
  },
  {
    name: 'back',
    isPossible: (state) => state.at > 0,
    perform: async (page): Promise<void> => page.evaluate(() => history.back()),
    next: (state) => travel(state, state.at - 1),
  },
  {
    name: 'forward',
    isPossible: (state) => state.at < state.entries.length - 1,
    perform: async (page): Promise<void> =>
      page.evaluate(() => history.forward()),
    next: (state) => travel(state, state.at + 1),
  },
  {
    name: 'the other entry',
    isPossible: () => true,
    perform: async (page, state): Promise<void> => {
      const path =
        PAGES[entryOf(state).page === 'drawer' ? 'modal' : 'drawer'].path
      await press(page, `main a[href="${path}"]`)
    },
    next: (state) => {
      const page = entryOf(state).page === 'drawer' ? 'modal' : 'drawer'
      return follow(state, { page, variant: null, hash: '' })
    },
  },
  {
    name: 'the index',
    isPossible: isOnEntry,
    perform: async (page): Promise<void> =>
      press(
        page,
        `[data-blume-nav-tree] a[href="${PAGES.index.path}"]:visible`,
      ),
    next: (state) => follow(state, { page: 'index', variant: null, hash: '' }),
  },
  {
    name: 'copy, accepted',
    isPossible: isOnEntry,
    perform: async (page): Promise<void> => {
      await answerCopies(page, 'accept')
      await press(page, COPY_CONTROL)
    },
    next: (state) =>
      copy(state, {
        clipboard: variantAt(entryOf(state))?.id ?? null,
        isJustCopied: true,
        isBoxOpen: false,
      }),
  },
  {
    name: 'copy, refused',
    isPossible: isOnEntry,
    perform: async (page): Promise<void> => {
      await answerCopies(page, 'refuse')
      await press(page, COPY_CONTROL)
    },
    next: (state) => copy(state, { isBoxOpen: true, focus: 'box' }),
  },
  {
    name: 'copy, answered late',
    isPossible: isOnEntry,
    perform: async (page): Promise<void> => {
      await answerCopies(page, 'wait')
      await press(page, COPY_CONTROL)
    },
    next: (state) =>
      copy(state, {
        pending: {
          variant: variantAt(entryOf(state))?.id ?? '',
          stay: state.stay,
        },
      }),
  },
  {
    name: 'operate the specimen',
    isPossible: (state) => isOnEntry(state) && !state.isEntered,
    perform: async (page): Promise<void> => press(page, '.stage-operate'),
    next: (state) => focused({ ...state, isEntered: true }, 'frame'),
  },
  {
    name: 'escape',
    isPossible: () => true,
    perform: async (page): Promise<void> => page.keyboard.press('Escape'),
    next: (state) => {
      const isInControl = state.focus === 'box' || state.focus === 'copy'
      // In the copy control it puts the text to copy by hand away, with a copy that still waits, and the reader is on
      // the control
      if (state.isBoxOpen && isInControl) {
        return focused({ ...state, isBoxOpen: false, pending: null }, 'copy')
      }
      // Anywhere else outside a specimen the key does nothing
      if (!state.isEntered) {
        return state
      }
      return state.isOverlayOpen
        ? { ...state, isOverlayOpen: false }
        : focused({ ...state, isEntered: false }, 'operate')
    },
  },
  {
    name: 'press outside',
    isPossible: () => true,
    // The words under the page's title: outside the specimen, and never a picture of a page transition, which takes no
    // press while it runs (the title is one as a page arrives, `lib/shared-transitions.ts`)
    perform: async (page): Promise<void> =>
      page
        .locator('#blume-content article > h1 + p')
        .click({ position: { x: 4, y: 4 } }),
    next: (state) => focused({ ...state, isEntered: false }, null),
  },
  {
    name: 'hide and show the tab',
    isPossible: () => true,
    perform: async (page): Promise<void> =>
      page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          value: 'hidden',
        })
        document.dispatchEvent(new Event('visibilitychange'))
        Reflect.deleteProperty(document, 'visibilityState')
        document.dispatchEvent(new Event('visibilitychange'))
      }),
    next: (state) => state,
  },
]
