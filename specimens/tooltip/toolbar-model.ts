/** The id of a button of the sample toolbar. */
export type ToolbarActionId =
  'bold' | 'italic' | 'link' | 'share' | 'archive' | 'trash'

/** One button of the sample screen: its name, the words of its tooltip, and whether it stays on once pressed. */
interface ToolbarAction {
  /** The button's id, unique in the toolbar. */
  readonly id: ToolbarActionId
  /** The button's name: the accessible name of an icon-only button, and the first words of its tooltip. */
  readonly name: string
  /** What the tooltip says while the button is ready: the name with its key, or a short sentence. */
  readonly tip: string
  /** Whether a press leaves the button on (Bold, Italic) or just runs once (Add link, Share). */
  readonly isToggle: boolean
  /** Whether the button writes its own name (Archive, Trash) or draws an icon and leaves the name to its label. */
  readonly showsName: boolean
}

/** The buttons of the sample screen: the four of the toolbar, left to right, then the two that stand at the edges of the box. */
export const TOOLBAR_ACTIONS: readonly ToolbarAction[] = [
  {
    id: 'bold',
    name: 'Bold',
    tip: 'Bold (Ctrl+B)',
    isToggle: true,
    showsName: false,
  },
  {
    id: 'italic',
    name: 'Italic',
    tip: 'Italic (Ctrl+I)',
    isToggle: true,
    showsName: false,
  },
  {
    id: 'link',
    name: 'Add link',
    tip: 'Add link (Ctrl+K)',
    isToggle: false,
    showsName: false,
  },
  {
    id: 'share',
    name: 'Share',
    tip: 'Share (Ctrl+Shift+S)',
    isToggle: false,
    showsName: false,
  },
  {
    id: 'archive',
    name: 'Archive',
    tip: 'Move the note to the archive',
    isToggle: false,
    showsName: true,
  },
  {
    id: 'trash',
    name: 'Trash',
    tip: 'Delete the note for good',
    isToggle: false,
    showsName: true,
  },
]

/** What the sample toolbar remembers. */
export interface ToolbarState {
  /** The toggle buttons that are on. */
  readonly onIds: readonly ToolbarActionId[]
  /** Whether the note has been saved: Share stays off until it has. */
  readonly isSaved: boolean
  /** The sentence the status line shows: what the last press did, for a reader who sees no tooltip. */
  readonly message: string
}

/** What a reader can do in the toolbar. */
type ToolbarEvent =
  | { readonly type: 'press'; readonly id: ToolbarActionId }
  | { readonly type: 'save' }
  | { readonly type: 'reset' }

/** The sentence the status line starts with, before anything is pressed. */
export const FIRST_MESSAGE =
  'Nothing pressed yet. A touch screen shows no tooltip: this line says what each tap did.'

/**
 * Gives the state the toolbar starts in, and goes back to on Reset.
 *
 * @returns Nothing on, the note not saved, and the first message.
 *
 * @example
 * ```ts
 * initialToolbarState() // => { onIds: [], isSaved: false, message: 'Nothing pressed yet. …' }
 * ```
 */
export function initialToolbarState(): ToolbarState {
  return { onIds: [], isSaved: false, message: FIRST_MESSAGE }
}

/**
 * Finds a button of the toolbar by its id.
 *
 * @param id - The button's id.
 * @returns The button.
 * @throws When no button has the id: a mistake of the caller, since the ids are a closed list.
 */
function actionOf(id: ToolbarActionId): ToolbarAction {
  const action = TOOLBAR_ACTIONS.find((candidate) => candidate.id === id)
  // The ids are a closed list, so a miss is a bug and not a case to handle
  if (action === undefined) {
    throw new Error(`The toolbar has no button with the id ${id}.`)
  }
  return action
}

/**
 * Tells whether a button can be pressed now. Share waits for a saved note; every other button is always ready.
 *
 * The toolbar calls it to set `aria-disabled` on a button and the reducer calls it to ignore a press that must do
 * nothing.
 *
 * @param id - The button's id.
 * @param isSaved - Whether the note has been saved.
 * @returns Whether a press does something.
 *
 * @example
 * ```ts
 * isActionReady('share', false) // => false
 * isActionReady('bold', false) // => true
 * ```
 */
export function isActionReady(id: ToolbarActionId, isSaved: boolean): boolean {
  return id !== 'share' || isSaved
}

/**
 * Writes what a tooltip says for a button: its name and its key, or for a button that is off the reason it is off,
 * so that a reader who finds the button dim learns why without a click that does nothing.
 *
 * @param id - The button's id.
 * @param isSaved - Whether the note has been saved.
 * @returns The tooltip's text: plain words, nothing to click.
 *
 * @example
 * ```ts
 * tooltipTextOf('bold', false) // => 'Bold (Ctrl+B)'
 * tooltipTextOf('share', false) // => 'Share is off until the note is saved'
 * ```
 */
export function tooltipTextOf(id: ToolbarActionId, isSaved: boolean): string {
  const action = actionOf(id)
  // A button that is off says why in place of its key
  if (!isActionReady(id, isSaved)) {
    return `${action.name} is off until the note is saved`
  }
  return action.tip
}

/**
 * Writes what the status line says after a press, so that a touch reader gets the words a hover reader got from the
 * tooltip, and the result as well.
 *
 * @param action - The button that was pressed.
 * @param isNowOn - Whether a toggle button is on after the press; ignored for a button that is no toggle.
 * @param isReady - Whether the press did anything.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * messageOf(TOOLBAR_ACTIONS[0], true, true) // => 'Bold is on.'
 * ```
 */
function messageOf(
  action: ToolbarAction,
  isNowOn: boolean,
  isReady: boolean,
): string {
  // A press on a button that is off explains and changes nothing
  if (!isReady) {
    return `${action.name} is off until the note is saved.`
  }
  // A toggle says its new position
  if (action.isToggle) {
    return `${action.name} is ${isNowOn ? 'on' : 'off'}.`
  }
  return `${action.name}: done.`
}

/**
 * The toolbar's reducer: a press toggles or runs a button, Save readies Share, Reset starts again.
 *
 * `useReducer` in the specimen calls it for every event.
 *
 * @param state - The state before the event.
 * @param event - What the reader did.
 * @returns The state after it; the same state for a press that must do nothing.
 *
 * @example
 * ```ts
 * toolbarReducer(initialToolbarState(), { type: 'press', id: 'bold' }).onIds // => ['bold']
 * ```
 */
export function toolbarReducer(
  state: ToolbarState,
  event: ToolbarEvent,
): ToolbarState {
  // Reset forgets everything
  if (event.type === 'reset') {
    return initialToolbarState()
  }
  // Save readies Share and says so
  if (event.type === 'save') {
    return { ...state, isSaved: true, message: 'Saved. Share is ready now.' }
  }
  const action = actionOf(event.id)
  const isReady = isActionReady(event.id, state.isSaved)
  // A press on a button that is off changes nothing but the sentence
  if (!isReady) {
    return { ...state, message: messageOf(action, false, false) }
  }
  // A button that is no toggle runs once and stays as it was
  if (!action.isToggle) {
    return { ...state, message: messageOf(action, false, true) }
  }
  const wasOn = state.onIds.includes(event.id)
  const onIds = wasOn
    ? state.onIds.filter((id) => id !== event.id)
    : [...state.onIds, event.id]
  return { ...state, onIds, message: messageOf(action, !wasOn, true) }
}
