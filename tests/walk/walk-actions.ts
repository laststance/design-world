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

/** The key a keyboard press of the walker presses its control with. */
const PRESS_KEY = 'Enter'

/**
 * What a keyboard press of the walker throws when its key did not reach its control: the control did not take the
 * focus, and the key would go to whatever has it, or it took it and handed it on before the key came, and the key went
 * there. Its words say what kept the control from it, as Playwright says it of a press where it can (`element was
 * detached from the DOM`, `element is not visible`, `element is not enabled`, `element is inert`), or which element
 * took the focus, or the key, instead.
 *
 * The keyboard presses of {@link ACTIONS} throw it; the walk of steps that cross each other tells a control that was
 * gone, a press that missed, from one that refused the press by these words (`walk-burst.ts`).
 *
 * @example
 * ```ts
 * throw new KeyNotTaken('element is not enabled')
 * ```
 */
export class KeyNotTaken extends Error {
  readonly hindrance: string

  constructor(hindrance: string) {
    super(`The key did not reach the control: ${hindrance}`)
    this.name = 'KeyNotTaken'
    this.hindrance = hindrance
  }
}

/**
 * Puts focus on a control, in the page, and says what kept it from taking it: done in one go, so that nothing of the
 * page comes between the focus and the look at where it went. From a control that took it, it arms the walker's own
 * listener for the step's key (`walkKeyStep`), which the page's init script puts on the window, in the capture phase,
 * before any script of the page (`walk-page.ts`), and which hears only a key the browser itself delivered: it notes
 * where the key went, what kept the control from it, and the names of both, as texts, at that very moment. The
 * control's own handlers can still hand the focus on before the key comes (in a moment queued as it took it), and
 * whatever gets the key, or a listener of the page heard after the walker's, can change the control afterwards (hide
 * it, and show it again, or give it another class) before anyone looks. What it noted is told once the key has come
 * (`walkKeyTaker`, which {@link press} reads): a key that went elsewhere while the control was there is told as such,
 * whatever became of the control after, and a key that never came to the control's window is told as one that went to
 * nothing, since where it went cannot be read. The note lives in the page: a key that goes astray and loads another
 * document takes it along, and the press then reads as one whose control went away (a limit of the walker).
 *
 * @param control - The control.
 * @param key - The key the step presses.
 * @returns `null` once the control has the focus; otherwise what kept it from it: taken out of the page, hidden (also by
 * `visibility`), not enabled, inert, or the element that has the focus instead (by its tag and classes).
 */
function focusControl(control: Element, key: string): string | null {
  const nameOf = (element: EventTarget | null): string =>
    element instanceof Element
      ? `${element.tagName.toLowerCase()}${[...element.classList].map((name) => `.${name}`).join('')}`
      : 'nothing'
  // What keeps the control from the focus or from a key, in Playwright's words
  const hindrance = (): string | undefined => {
    const reasons: readonly (readonly [boolean, string])[] = [
      [!control.isConnected, 'element was detached from the DOM'],
      [
        !control.checkVisibility({ visibilityProperty: true }),
        'element is not visible',
      ],
      [control.matches(':disabled'), 'element is not enabled'],
      [control.closest('[inert]') !== null, 'element is inert'],
    ]
    return reasons.find(([isTrue]) => isTrue)?.[1]
  }
  // An HTML or SVG element can take focus; an element of no such kind has none to take
  if (control instanceof HTMLElement || control instanceof SVGElement) {
    control.focus()
  }
  const focused = control.ownerDocument.activeElement
  // The control did not take it, whatever else it is
  if (focused !== control) {
    return hindrance() ?? `focus went to ${nameOf(focused)}`
  }
  // Where the step's key went, what kept the control from it, and the names of both, as the key came, before any
  // handler of the page ran
  let arrival: {
    readonly isOnControl: boolean
    readonly recipient: string
    readonly meant: string
    readonly hindrance: string | undefined
  } | null = null
  const meantWhenFocused = nameOf(control)
  // Called by the walker's own listener on the window for each key the browser delivers (`walk-page.ts`); a key that
  // loads another document takes the note along with this page (a limit of the walker)
  Reflect.set(window, 'walkKeyStep', (event: KeyboardEvent): void => {
    // The step's key, the first time it comes
    if (event.key === key && arrival === null) {
      arrival = {
        isOnControl: event.target === control,
        recipient: nameOf(event.target),
        meant: nameOf(control),
        hindrance: hindrance(),
      }
    }
  })
  Reflect.set(window, 'walkKeyTaker', (): string | null => {
    Reflect.deleteProperty(window, 'walkKeyStep')
    // The key never came to the control's window (it went into a frame, say): nothing says the control was gone
    if (arrival === null) {
      return `the key went to nothing, not to ${meantWhenFocused}`
    }
    // The key went to the control
    if (arrival.isOnControl) {
      return null
    }
    // A control gone as the key came was missed; one that was there lost the key to another element
    return (
      arrival.hindrance ??
      `the key went to ${arrival.recipient}, not to ${arrival.meant}`
    )
  })
  return null
}

/**
 * Presses a control with the keyboard, which moves focus onto it in every engine (a pointer press does not in all),
 * once it has taken the focus, and checks that the key went to it: a control that does not take the focus (not enabled,
 * inert, gone, or one whose focus another element takes) is not pressed, and a key that went to another element (one
 * the control handed the focus on to, a moment after it took it) did whatever that element does, which is no press of
 * the control, judged by the control as it was when the key came; either way the press says why ({@link KeyNotTaken}).
 * Only the key the browser itself delivers counts. A key that goes astray and loads another document takes the
 * walker's note along with its page, and such a press reads as one whose control went away: a limit of the walker,
 * not a case it covers.
 *
 * @param page - The page.
 * @param selector - The control.
 * @throws {@link KeyNotTaken} when the control did not take the focus, or the key went to another element.
 */
async function press(page: Page, selector: string): Promise<void> {
  const hindrance = await page
    .locator(selector)
    .first()
    .evaluate(focusControl, PRESS_KEY)
  // The key would go to whatever has the focus instead
  if (hindrance !== null) {
    throw new KeyNotTaken(hindrance)
  }
  await page.keyboard.press(PRESS_KEY)
  const keyHindrance = await page.evaluate(() => {
    const taker: unknown = Reflect.get(window, 'walkKeyTaker')
    Reflect.deleteProperty(window, 'walkKeyTaker')
    // A window without the note is another than the one the key was pressed in: the control went with its page
    if (typeof taker !== 'function') {
      return 'element was detached from the DOM'
    }
    const told: unknown = taker()
    return typeof told === 'string' ? told : null
  })
  // The key went to another element than the control, or the control has gone
  if (keyHindrance !== null) {
    throw new KeyNotTaken(keyHindrance)
  }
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
