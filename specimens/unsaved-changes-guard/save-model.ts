import type { SpecimenState } from '../../lib/specimen-states.ts'

/** What the settings page holds in its three controls. */
interface SettingsValues {
  /** The application's name, which the page's heading also shows once it is saved. */
  readonly name: string
  /** The support address box's text. */
  readonly support: string
  /** Whether test mode is on. */
  readonly isTestMode: boolean
}

/** The three moments of the page's work: the reader is editing, a save is on its way, or a save just ended. */
type SavePhase = 'editing' | 'saving' | 'saved'

/** What the settings page keeps: what was saved, what the controls hold now, and the moment. */
interface SaveState {
  /** What the last save kept; the heading shows its name. */
  readonly saved: SettingsValues
  /** What the controls hold now. */
  readonly draft: SettingsValues
  /** The moment the page is in. */
  readonly phase: SavePhase
}

/** What can happen to the settings page. */
type SaveAction =
  /** The reader changed a control. */
  | { readonly type: 'edit'; readonly change: Partial<SettingsValues> }
  /** The reader pressed Reset. */
  | { readonly type: 'reset' }
  /** The reader pressed Save. */
  | { readonly type: 'save' }
  /** The pretend save ended and the values were kept. */
  | { readonly type: 'finish' }
  /** The words that say the save worked have been on show long enough. */
  | { readonly type: 'dismiss' }

/**
 * What the bar shows: nothing, or one of five looks. `blocked` is a bar whose Save is off because the name is empty.
 */
export type BarView = 'hidden' | 'unsaved' | 'blocked' | 'saving' | 'saved'

/** How long the pretend save lasts, in milliseconds: long enough to see the buttons dim. */
export const SAVE_DELAY_MS = 1000

/** How long the words that say the save worked stay on show, in milliseconds, before the bar leaves. */
export const SAVED_SHOWN_MS = 4000

/** What the page keeps from the start: a made-up application with its saved values. */
const SAVED_VALUES: SettingsValues = {
  name: 'Fieldnote',
  support: '',
  isTestMode: true,
}

/** The one edit that `?state=open` starts with: the name was typed over, so the bar is up. The page arrives without it. */
const EDITED_NAME = 'Fieldnote Beta'

/**
 * Gives the state the specimen starts in. The page arrives closed: nothing is changed and no bar stands, as the key
 * under the cards says. With `?state=open` the name has been typed over and the bar is up.
 *
 * The specimen calls it once, when it first renders.
 *
 * @param initial - The state the specimen host hands it: `open` or `closed`.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialSaveState('closed').draft.name // => 'Fieldnote'
 * initialSaveState('open').draft.name // => 'Fieldnote Beta'
 * ```
 */
export function initialSaveState(initial: SpecimenState): SaveState {
  return {
    saved: SAVED_VALUES,
    draft:
      initial === 'open'
        ? { ...SAVED_VALUES, name: EDITED_NAME }
        : SAVED_VALUES,
    phase: 'editing',
  }
}

/**
 * Tells whether the controls hold something else than the last save kept. This is the dirty flag: it is true only when
 * a value really differs, so that typing the old value back makes it false again.
 *
 * @param state - The page as it is.
 * @returns Whether there are unsaved changes.
 *
 * @example
 * ```ts
 * isDirty(initialSaveState('open')) // => true
 * ```
 */
export function isDirty(state: SaveState): boolean {
  return (
    state.draft.name !== state.saved.name ||
    state.draft.support !== state.saved.support ||
    state.draft.isTestMode !== state.saved.isTestMode
  )
}

/**
 * Tells whether the draft can be saved: the name is not empty.
 *
 * @param draft - What the controls hold.
 * @returns Whether a save would be taken.
 *
 * @example
 * ```ts
 * isSavable({ name: '', support: '', isTestMode: true }) // => false
 * ```
 */
export function isSavable(draft: SettingsValues): boolean {
  return draft.name.trim() !== ''
}

/**
 * Says what the bar shows. The bar is up while there are unsaved changes, while the save is on its way and while the
 * words of a good save are on show; otherwise it is not there.
 *
 * @param state - The page as it is.
 * @returns The bar's look.
 *
 * @example
 * ```ts
 * barView(initialSaveState('closed')) // => 'hidden'
 * ```
 */
export function barView(state: SaveState): BarView {
  // A save that is on its way, or just ended, speaks before anything else
  if (state.phase === 'saving') {
    return 'saving'
  }
  // The words of a good save stand in the same place the buttons did
  if (state.phase === 'saved') {
    return 'saved'
  }
  // With nothing changed there is nothing to guard
  if (!isDirty(state)) {
    return 'hidden'
  }
  return isSavable(state.draft) ? 'unsaved' : 'blocked'
}

/** The sentence of the live line for each look of the bar; the line is empty while the bar is not there. */
export const BAR_LINE: Readonly<Record<BarView, string>> = {
  hidden: '',
  unsaved: 'You have unsaved changes.',
  blocked: 'You have unsaved changes. Add a name to save them.',
  saving: 'Saving your changes.',
  saved: 'Your changes were saved.',
}

/** The words on the bar's face for each look of it; the saved look is the face that stands in the same place. */
export const BAR_LABEL: Readonly<Record<BarView, string>> = {
  hidden: '',
  unsaved: 'Unsaved changes',
  blocked: 'Name needed',
  saving: 'Saving…',
  saved: 'Changes saved',
}

/**
 * Moves the settings page from one moment to the next.
 *
 * @param state - The page as it is.
 * @param action - What happened.
 * @returns The page as it is after, or the same object when nothing changes.
 *
 * @example
 * ```ts
 * saveReducer(initialSaveState('open'), { type: 'reset' }).draft.name // => 'Fieldnote'
 * ```
 */
export function saveReducer(state: SaveState, action: SaveAction): SaveState {
  // Each action is read against the moment the page is in
  switch (action.type) {
    case 'edit':
      // The controls are off while a save is on its way
      return state.phase === 'saving'
        ? state
        : {
            ...state,
            draft: { ...state.draft, ...action.change },
            phase: 'editing',
          }
    case 'reset':
      return state.phase === 'saving'
        ? state
        : { ...state, draft: state.saved, phase: 'editing' }
    case 'save':
      // Only a changed and acceptable draft is sent, once
      return state.phase === 'editing' &&
        isDirty(state) &&
        isSavable(state.draft)
        ? { ...state, phase: 'saving' }
        : state
    case 'finish':
      return state.phase === 'saving'
        ? { ...state, saved: state.draft, phase: 'saved' }
        : state
    case 'dismiss':
      return state.phase === 'saved' ? { ...state, phase: 'editing' } : state
  }
}
