import type { Page } from '@playwright/test'

import { forgetKeyNote, takeKeyNote } from './walk-page.ts'
import type { KeyNote } from './walk-page.ts'
import {
  entryOf,
  follow,
  nameVariant,
  PAGES,
  travel,
  variantAt,
  withChangelogFilter,
} from './walk-state.ts'
import type { PageId, WalkState } from './walk-state.ts'

/** One thing a reader can do: when it can be done, how it is done in the browser, and where it leaves the walk. */
export interface WalkAction {
  readonly name: string
  readonly isPossible: (state: WalkState) => boolean
  readonly perform: (page: Page, state: WalkState) => Promise<unknown>
  readonly next: (state: WalkState) => WalkState
}

/** The place "Skip to content" leads to, on every page. */
const CONTENT_HASH = '#blume-content'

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
 * before any script of the page (`walk-page.ts`), and which hears only a key the browser itself delivered: the step
 * notes where the key went, what kept the control from it, and the names of both, as texts, at that very moment, and the
 * listener hands the note to the runner at once (`walkKeyNoted`), where {@link press} reads it, whatever became of the
 * document since. The control's own handlers can still hand the focus on before the key comes (in a moment queued as
 * it took it), and whatever gets the key, or a listener of the page heard after the walker's, can change the control
 * afterwards (hide it, and show it again, or give it another class) before anyone looks. Where no note comes, the step
 * says once asked whether the key came to the control's window at all (`walkKeyTaker`): a key that never came there is
 * told as one that went to nothing, since where it went cannot be read.
 *
 * @param control - The control.
 * @param key - The key the step presses.
 * @returns `null` once the control has the focus; otherwise what kept it from it: taken out of the page, hidden (also by
 * `visibility`), not enabled, inert, or the element that has the focus instead (by its tag and classes).
 */
function focusControl(control: Element, key: string): string | null {
  // Check nodeType across realms so elements inside a same-origin child iframe are named by tag and classes too
  const isElementNode = (value: EventTarget | null): value is Element =>
    value instanceof Element ||
    (value !== null &&
      typeof value === 'object' &&
      'nodeType' in value &&
      value.nodeType === Node.ELEMENT_NODE)
  const nameOf = (element: EventTarget | null): string =>
    isElementNode(element)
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
  // Whether the step's key has come to the control's window, and the control's name as it took the focus
  let hasKeyCome = false
  const meantWhenFocused = nameOf(control)
  // Called by the walker's own listener on the window for each key the browser delivers (`walk-page.ts`), which hands
  // the note to the runner: where the step's key went, what kept the control from it, and the names of both, as the key
  // came, before any handler of the page ran
  Reflect.set(window, 'walkKeyStep', (event: KeyboardEvent) => {
    // Any other key, or the step's key once more
    if (event.key !== key || hasKeyCome) {
      return null
    }
    hasKeyCome = true
    return {
      isOnControl: event.target === control,
      recipient: nameOf(event.target),
      meant: nameOf(control),
      hindrance: hindrance() ?? null,
    }
  })
  // Asked only when no note reached the runner: `null` when the key came to the control's window all the same, its note
  // lost on the way
  Reflect.set(window, 'walkKeyTaker', (): string | null => {
    Reflect.deleteProperty(window, 'walkKeyStep')
    // A key that came was noted and handed on; one that never came to the control's window (it went into a frame, say)
    // went to nothing: nothing says the control was gone
    return hasKeyCome
      ? null
      : `the key went to nothing, not to ${meantWhenFocused}`
  })
  return null
}

/**
 * Says what a note of a keyboard step's key tells of the step's control: a control gone as the key came was missed,
 * one that was there lost the key to another element.
 *
 * {@link hindranceOfKey} calls it on the note the control's window handed to the runner.
 *
 * @param note - The note.
 * @returns `null` when the key went to the control; otherwise what kept the control from it.
 */
function hindranceIn(note: KeyNote): string | null {
  return note.isOnControl
    ? null
    : (note.hindrance ??
        `the key went to ${note.recipient}, not to ${note.meant}`)
}

/**
 * Says what kept a keyboard press's control from its key, from the note the control's window handed to the runner as
 * the key came ({@link takeKeyNote}), or, where none came, from that window: a key that never came there went to
 * nothing, and a window that is not the one the step was armed in went with the control. A note that reaches the
 * runner only while the window is asked counts all the same, before what the window says.
 *
 * {@link press} calls it once its key is pressed.
 *
 * @param page - The page.
 * @returns `null` when the key went to the control; otherwise what kept the control from it, as {@link KeyNotTaken}
 * says it.
 * @throws When the key came to the control's window and its note never reached the runner.
 */
async function hindranceOfKey(page: Page): Promise<string | null> {
  const note = takeKeyNote(page)
  // The control's window noted the key as it came, whatever became of that window since
  if (note !== undefined) {
    return hindranceIn(note)
  }
  let told: string | null
  try {
    told = await page.evaluate(() => {
      const taker: unknown = Reflect.get(window, 'walkKeyTaker')
      Reflect.deleteProperty(window, 'walkKeyTaker')
      // A window without the step is another than the one the key was pressed in: the control went with its page
      if (typeof taker !== 'function') {
        return 'element was detached from the DOM'
      }
      const words: unknown = taker()
      return typeof words === 'string' ? words : null
    })
  } catch (error) {
    const noteAfterNavigation = takeKeyNote(page)
    // A key note captured just before navigation wins over the destroyed execution context error
    if (noteAfterNavigation !== undefined) {
      return hindranceIn(noteAfterNavigation)
    }
    throw error
  }
  const lateNote = takeKeyNote(page)
  // The note came while the window was asked: it tells where the key went, whatever the window said meanwhile
  if (lateNote !== undefined) {
    return hindranceIn(lateNote)
  }
  // The key came to the control's window, and its note was handed on, but never reached the runner
  if (told === null) {
    throw new Error("The note of the step's key never reached the walker.")
  }
  return told
}

/**
 * Presses a control with the keyboard, which moves focus onto it in every engine (a pointer press does not in all),
 * once it has taken the focus, and checks that the key went to it: a control that does not take the focus (not enabled,
 * inert, gone, or one whose focus another element takes) is not pressed, and a key that went to another element (one
 * the control handed the focus on to, a moment after it took it) did whatever that element does, which is no press of
 * the control, judged by the control as it was when the key came; either way the press says why ({@link KeyNotTaken}).
 * Only the key the browser itself delivers counts. The note of the key goes to the runner as the key comes, so a key
 * that goes astray and loads another document is told as such too.
 *
 * The key is pressed once the page has answered one more time after the focus. A browser sends a key to where it
 * takes the focus to be, and it hears of a focus the control hands on as it takes it (into a frame, say) only after
 * the script that focused the control has answered: a key sent at once went, in WebKit on a busy machine, to the
 * page's own window, where nothing had the focus any more, which no reader's key does.
 *
 * @param page - The page.
 * @param selector - The control.
 * @throws {@link KeyNotTaken} when the control did not take the focus, or the key went to another element.
 * @throws When the key came to the control's window and its note never reached the runner.
 */
async function press(page: Page, selector: string): Promise<void> {
  // A note of an earlier step is none of this one's
  forgetKeyNote(page)
  const hindrance = await page
    .locator(selector)
    .first()
    .evaluate(focusControl, PRESS_KEY)
  // The key would go to whatever has the focus instead
  if (hindrance !== null) {
    throw new KeyNotTaken(hindrance)
  }
  // One more answer from the page before the key: it comes after whatever the control queued as it took the focus,
  // and after the browser has heard where the focus went, so that the key goes where a reader's would
  await page.evaluate(() => undefined)
  await page.keyboard.press(PRESS_KEY)
  const keyHindrance = await hindranceOfKey(page)
  // The key went to another element than the control, or the control has gone
  if (keyHindrance !== null) {
    throw new KeyNotTaken(keyHindrance)
  }
}

/**
 * Tells whether the walk is on an entry's page, which has a stage and a side column.
 *
 * @param state - Where the walk stands.
 * @returns Whether it is.
 */
function isOnEntry(state: WalkState): boolean {
  return PAGES[entryOf(state).page].variants.length > 0
}

/**
 * Tells whether the walk is on `/changelog`, where the changelog filter actions apply.
 *
 * @param state - Where the walk stands.
 * @returns Whether it is.
 */
function isOnChangelog(state: WalkState): boolean {
  return entryOf(state).page === 'changelog'
}

/**
 * Builds the action of navigating to a page via its footer link (Principles, For agents, Changelog).
 *
 * @param name - The action's name in failure reports.
 * @param target - The target page id.
 * @returns The action.
 */
function goToFooterPage(name: string, target: PageId): WalkAction {
  return {
    name,
    isPossible: (state) => entryOf(state).page !== target,
    perform: async (page): Promise<void> =>
      press(page, `footer a[href="${PAGES[target].path}"]`),
    next: (state) => follow(state, { page: target, variant: null, hash: '' }),
  }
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
function sideHash(state: WalkState): string {
  return `#${entryOf(state).page}-first-screen-side`
}

/** The thirteen actions. */
export const ACTIONS: readonly WalkAction[] = [
  pressTab('Overlay', 'drawer--overlay'),
  pressTab('Push', 'drawer--push'),
  pressTab('Inline', 'drawer--inline'),
  {
    name: 'skip the specimen',
    isPossible: isOnEntry,
    perform: async (page): Promise<void> => press(page, '.stage-skip'),
    next: (state) => goToPlace(state, sideHash(state), 'side'),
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
    isPossible: (state) => entryOf(state).page === 'index' || isOnEntry(state),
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
  goToFooterPage('Principles', 'about'),
  goToFooterPage('For agents', 'agents'),
  goToFooterPage('Changelog', 'changelog'),
  {
    name: 'changelog area Components',
    isPossible: isOnChangelog,
    perform: async (page): Promise<void> =>
      press(page, '[data-changelog-area="components"]'),
    next: (state) => withChangelogFilter(state, { area: 'components' }),
  },
  {
    name: 'changelog search',
    isPossible: isOnChangelog,
    perform: async (page): Promise<void> => {
      await page.locator('[data-changelog-query]').first().fill('dra')
    },
    next: (state) => withChangelogFilter(state, { query: 'dra' }),
  },
  {
    name: 'changelog clear',
    isPossible: (state) =>
      isOnChangelog(state) &&
      (state.changelog.area !== '' || state.changelog.query !== ''),
    perform: async (page): Promise<void> =>
      press(page, '[data-changelog-clear]'),
    next: (state) => withChangelogFilter(state, { area: '', query: '' }),
  },
  {
    name: 'changelog open row',
    isPossible: isOnChangelog,
    perform: async (page): Promise<void> =>
      press(page, '[data-version="baseline"] summary'),
    next: (state) => ({
      ...state,
      isEntered: false,
      focus: null,
      mayFocusBeGone: false,
      changelog: {
        ...state.changelog,
        isBaselineOpen: !state.changelog.isBaselineOpen,
      },
    }),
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
      // Outside a specimen the key does nothing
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
