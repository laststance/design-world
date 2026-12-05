import type { SpecimenState } from '../../lib/specimen-states.ts'

/** The ids of the three interruptions the specimen can raise. */
const ALERT_CASE_IDS = ['sync-error', 'discard-draft', 'long-message'] as const

/** The id of one interruption. */
type AlertCaseId = (typeof ALERT_CASE_IDS)[number]

/** One interruption: what opens it, what it says and what each answer does. */
interface AlertCase {
  /** The interruption's id, which names its opener on the page. */
  readonly id: AlertCaseId
  /** The words of the button that raises it. */
  readonly triggerLabel: string
  /** A sentence beside the opener that says what kind of interruption it is. */
  readonly caption: string
  /** The dialog's title, which a screen reader reads first. */
  readonly title: string
  /** The sentences under the title, which a screen reader reads next. */
  readonly description: string
  /** The words of the safe answer: the one focus lands on, and the only one of an error. */
  readonly safeLabel: string
  /** The words of the answer that cannot be taken back; `null` for an interruption with one button. */
  readonly dangerLabel: string | null
  /** The words of the danger button while the work runs. */
  readonly workingLabel: string
  /** The sentence the dialog's live region says while the work runs; empty for an interruption with no work. */
  readonly workingLine: string
  /** What the status line says after the safe answer. */
  readonly safeLine: string
  /** What the status line says after the danger answer's work ends. */
  readonly dangerLine: string
  /** What the status line says after Escape. */
  readonly escapeLine: string
}

/** The three interruptions by id. */
const CASES_BY_ID: Readonly<Record<AlertCaseId, AlertCase>> = {
  'sync-error': {
    id: 'sync-error',
    triggerLabel: 'Sync notes',
    caption:
      'An error to acknowledge: one button, because there is nothing to decide.',
    title: 'Sync stopped',
    description:
      'The storage on this device is full, so 3 changes to Trip ideas were not saved. Free some space, then sync again.',
    safeLabel: 'Got it',
    dangerLabel: null,
    workingLabel: 'Got it',
    workingLine: '',
    safeLine: 'Sync stopped: acknowledged with Got it.',
    dangerLine: 'Sync stopped: acknowledged with Got it.',
    escapeLine: 'Sync stopped: closed with Escape.',
  },
  'discard-draft': {
    id: 'discard-draft',
    triggerLabel: 'Close draft',
    caption:
      'A question with a cost: two buttons, and focus starts on the safe one.',
    title: 'Discard this draft?',
    description:
      'Trip ideas has 214 unsaved words. If you discard it, they cannot be brought back.',
    safeLabel: 'Keep editing',
    dangerLabel: 'Discard draft',
    workingLabel: 'Discarding…',
    workingLine: 'Discarding the draft. This takes a moment.',
    safeLine: 'Draft kept: Keep editing was chosen.',
    dangerLine: 'Draft discarded: 214 words were removed.',
    escapeLine: 'Draft kept: Escape gave the safe answer.',
  },
  'long-message': {
    id: 'long-message',
    triggerLabel: 'Import a file',
    caption:
      'Long words: the text wraps, an unbroken name breaks, and the buttons stack on a narrow screen.',
    title: 'The imported file differs from the one you have',
    description:
      'The file /imports/2026-12/team-handbook-final-copy-with-comments-and-tracked-changes-v7.docx holds 38 pages that are not in Team handbook. Replacing the original removes its 12 comments, and the comments cannot be brought back.',
    safeLabel: 'Keep the original document',
    dangerLabel: 'Replace with the imported version',
    workingLabel: 'Replacing…',
    workingLine: 'Replacing the document. This takes a moment.',
    safeLine: 'Original kept: the import was left out.',
    dangerLine: 'Document replaced with the imported version.',
    escapeLine: 'Original kept: Escape gave the safe answer.',
  },
}

/** The three interruptions, in the order the page lists them. */
export const ALERT_CASES: readonly AlertCase[] = ALERT_CASE_IDS.map(
  (caseId) => CASES_BY_ID[caseId],
)

/** What the page and its dialog remember between presses. */
interface AlertState {
  /** Which interruption is open, or `null` while none is. */
  readonly openCase: AlertCaseId | null
  /** The interruption raised last: it stays after the dialog closes, so that its words hold while it fades and focus returns to its opener. */
  readonly lastCase: AlertCaseId
  /** Whether the danger answer's work is running, with every button off until it ends. */
  readonly isWorking: boolean
  /** Whether a press outside was ignored since the dialog opened. */
  readonly isNudged: boolean
  /** What the status line says: the last answer, in words. */
  readonly message: string
}

/** What a press or a key can change. */
type AlertAction =
  | { readonly type: 'open'; readonly caseId: AlertCaseId }
  | { readonly type: 'close'; readonly via: 'safe' | 'escape' }
  | { readonly type: 'start-danger' }
  | { readonly type: 'finish-danger' }
  | { readonly type: 'outside-press' }

/** The words of the status line before any dialog is answered. */
const ALERT_INITIAL_MESSAGE = 'No dialog has been answered yet.'

/**
 * Finds the interruption with an id.
 *
 * The specimen calls it with `lastCase`, which is always an id of the list.
 *
 * @param caseId - The interruption's id.
 * @returns The interruption.
 *
 * @example
 * ```ts
 * caseById('discard-draft').dangerLabel // => 'Discard draft'
 * ```
 */
export function caseById(caseId: AlertCaseId): AlertCase {
  return CASES_BY_ID[caseId]
}

/**
 * Gives the id of the button that raises an interruption: the dialog's `triggerId` while it is open, and the id focus
 * returns to when it closes.
 *
 * @param caseId - The interruption's id.
 * @returns The opener's id.
 *
 * @example
 * ```ts
 * triggerIdOf('sync-error') // => 'alert-trigger-sync-error'
 * ```
 */
export function triggerIdOf(caseId: AlertCaseId): string {
  return `alert-trigger-${caseId}`
}

/**
 * Finds which interruption an opener raises, from the id Base UI reports as the trigger of a change.
 *
 * @param triggerId - The id of the element that opened the dialog, when Base UI names one.
 * @returns The interruption's id, or `null` when the id is no opener's.
 *
 * @example
 * ```ts
 * caseIdOfTrigger('alert-trigger-discard-draft') // => 'discard-draft'
 * caseIdOfTrigger('other') // => null
 * ```
 */
export function caseIdOfTrigger(
  triggerId: string | undefined,
): AlertCaseId | null {
  return (
    ALERT_CASE_IDS.find((caseId) => triggerIdOf(caseId) === triggerId) ?? null
  )
}

/**
 * Gives the state a specimen starts in: the discard question open, or nothing open with that opener as the one
 * focus would return to.
 *
 * The specimen calls it once, when it mounts.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialAlertState('open').openCase // => 'discard-draft'
 * initialAlertState('closed').openCase // => null
 * ```
 */
export function initialAlertState(initialState: SpecimenState): AlertState {
  return {
    openCase: initialState === 'open' ? 'discard-draft' : null,
    lastCase: 'discard-draft',
    isWorking: false,
    isNudged: false,
    message: ALERT_INITIAL_MESSAGE,
  }
}

/**
 * Works out the state after a press or a key.
 *
 * The specimen calls it for every action: opening an interruption, closing it by the safe answer or Escape, the start
 * and the end of the danger answer's work, and a press outside, which is ignored on purpose and only marks the dialog.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * alertReducer(initialAlertState('closed'), { type: 'open', caseId: 'sync-error' }).openCase // => 'sync-error'
 * ```
 */
export function alertReducer(
  state: AlertState,
  action: AlertAction,
): AlertState {
  // One branch for each kind of action
  switch (action.type) {
    case 'open':
      return {
        ...state,
        openCase: action.caseId,
        lastCase: action.caseId,
        isWorking: false,
        isNudged: false,
      }
    case 'close': {
      // Work that has begun cannot be called off: the dialog stays until it ends
      if (state.isWorking || state.openCase === null) {
        return state
      }
      const alertCase = caseById(state.openCase)
      return {
        ...state,
        openCase: null,
        isNudged: false,
        message:
          action.via === 'escape' ? alertCase.escapeLine : alertCase.safeLine,
      }
    }
    case 'start-danger':
      // Only an open dialog with a danger button starts work, and only once
      if (
        state.openCase === null ||
        state.isWorking ||
        caseById(state.openCase).dangerLabel === null
      ) {
        return state
      }
      return { ...state, isWorking: true }
    case 'finish-danger':
      // The end of work that is not running changes nothing
      if (!state.isWorking) {
        return state
      }
      return {
        ...state,
        openCase: null,
        isWorking: false,
        isNudged: false,
        message: caseById(state.lastCase).dangerLine,
      }
    case 'outside-press':
      // A press outside is ignored: the dialog only shows that it saw it
      return state.openCase === null ? state : { ...state, isNudged: true }
  }
}
