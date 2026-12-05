import { tileOf } from './tv-data.ts'

/** What the touched screen remembers. */
interface TouchState {
  /** The id of the tile whose screen is showing, or `null`. */
  readonly openedId: string | null
  /** The sentence the live region says: what the last tap did. */
  readonly message: string
}

/** What a tap or a click does. */
type TouchAction =
  { readonly type: 'select'; readonly id: string } | { readonly type: 'close' }

/**
 * Makes the touched screen as it starts: nothing showing.
 *
 * @returns The screen's state.
 *
 * @example
 * ```ts
 * initialTouchState().openedId // => null
 * ```
 */
export function initialTouchState(): TouchState {
  return {
    openedId: null,
    message:
      'Tap a poster, a button or a tab. Nothing needs a focus to be moved first.',
  }
}

/**
 * Makes the touched screen that a specimen starts in: nothing showing for the closed state, and a poster showing for the
 * open one.
 *
 * @param isOpen - Whether to start with a poster showing.
 * @returns The screen's state.
 *
 * @example
 * ```ts
 * startingTouchState(true).openedId // => 'continue-1'
 * ```
 */
export function startingTouchState(isOpen: boolean): TouchState {
  return isOpen
    ? touchReducer(initialTouchState(), { type: 'select', id: 'continue-1' })
    : initialTouchState()
}

/**
 * The reducer of the touched screen: a tap on a tile opens it, a tap on a tile that is not out yet says so, and Close puts
 * the screen away. A touch screen has no Back button on a remote, so Close is a button on the page.
 *
 * `useReducer` in the touch variant calls it for every tap.
 *
 * @param state - The screen.
 * @param action - What was tapped.
 * @returns The screen after the tap.
 *
 * @example
 * ```ts
 * touchReducer(initialTouchState(), { type: 'select', id: 'continue-0' }).openedId // => 'continue-0'
 * ```
 */
export function touchReducer(
  state: TouchState,
  action: TouchAction,
): TouchState {
  // Close puts the showing poster away
  if (action.type === 'close') {
    return {
      openedId: null,
      message:
        state.openedId === null
          ? 'Nothing is showing.'
          : `${tileOf(state.openedId).title} was closed with the Close button.`,
    }
  }
  const tile = tileOf(action.id)
  // A tile that is not out yet is tapped and does nothing, and says why
  if (tile.isDisabled) {
    return {
      ...state,
      message: `${tile.title} is not out yet, so a tap opens nothing.`,
    }
  }
  return {
    openedId: tile.id,
    message: `${tile.title} is showing. Tap Close to put it away.`,
  }
}
