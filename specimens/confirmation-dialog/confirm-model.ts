import type { SpecimenState } from '../../lib/specimen-states.ts'

/** The ids of the three confirmations the specimen can ask. */
const CONFIRM_CASE_IDS = ['transfer', 'remove-members', 'delete'] as const

/** The id of one confirmation. */
type ConfirmCaseId = (typeof CONFIRM_CASE_IDS)[number]

/** What the reader must do before the confirm button turns on. */
type ConfirmGate =
  | { readonly kind: 'none' }
  | { readonly kind: 'type-name'; readonly name: string }
  | { readonly kind: 'tick'; readonly label: string }

/** One confirmation: what opens it, what it asks, what the confirm is called and what happens after. */
export interface ConfirmCase {
  /** The confirmation's id, which names its opener on the page. */
  readonly id: ConfirmCaseId
  /** The words of the settings row that holds the opener: what the action is. */
  readonly rowTitle: string
  /** A sentence under the row's title that says what the action does. */
  readonly rowText: string
  /** The words of the button that raises the confirmation. */
  readonly triggerLabel: string
  /** The dialog's title: a question that names the consequence. */
  readonly title: string
  /** The sentences under the title: what changes, and whether it can be undone. */
  readonly description: string
  /** The confirm button's words: the verb of the action, never OK. */
  readonly confirmLabel: string
  /** The confirm button's words while the work runs. */
  readonly workingLabel: string
  /** The sentence the dialog's live region says while the work runs. */
  readonly workingLine: string
  /** The safe button's words. */
  readonly cancelLabel: string
  /** Whether the confirm is the plain kind or the one that cannot be taken back. */
  readonly tone: 'default' | 'danger'
  /** What the reader must do before the confirm turns on. */
  readonly gate: ConfirmGate
  /** The line that says why the confirm is off; empty when there is no gate. */
  readonly gateHint: string
  /** What the status line says after the confirm's work ends. */
  readonly resultLine: string
  /** What the status line says after Cancel or Escape. */
  readonly cancelLine: string
}

/** The three confirmations by id. */
const CASES_BY_ID: Readonly<Record<ConfirmCaseId, ConfirmCase>> = {
  transfer: {
    id: 'transfer',
    rowTitle: 'Transfer ownership',
    rowText: 'Hand Ploverpip Notes to another member. You stay on as an admin.',
    triggerLabel: 'Transfer ownership',
    title: 'Transfer ownership of Ploverpip Notes?',
    description:
      'Alex Sample becomes the owner and you become an admin. Only the new owner can undo this.',
    confirmLabel: 'Transfer ownership',
    workingLabel: 'Transferring…',
    workingLine: 'Transferring ownership. This takes a moment.',
    cancelLabel: 'Cancel',
    tone: 'default',
    gate: { kind: 'none' },
    gateHint: '',
    resultLine: 'Ownership of Ploverpip Notes moved to Alex Sample.',
    cancelLine: 'Nothing changed: the transfer was cancelled.',
  },
  'remove-members': {
    id: 'remove-members',
    rowTitle: 'Remove all members',
    rowText: 'Everyone but you loses access to the project at once.',
    triggerLabel: 'Remove all members',
    title: 'Remove 6 members from Ploverpip Notes?',
    description:
      'They lose access to its 48 notes now. You can invite them again, one by one, later.',
    confirmLabel: 'Remove 6 members',
    workingLabel: 'Removing…',
    workingLine: 'Removing the members. This takes a moment.',
    cancelLabel: 'Cancel',
    tone: 'danger',
    gate: { kind: 'tick', label: 'I understand that 6 members lose access.' },
    gateHint: 'Remove 6 members stays off until the box is ticked.',
    resultLine: 'All 6 members were removed from Ploverpip Notes.',
    cancelLine: 'Nothing changed: the 6 members still have access.',
  },
  delete: {
    id: 'delete',
    rowTitle: 'Delete this project',
    rowText: 'Remove Ploverpip Notes and its 48 notes for good.',
    triggerLabel: 'Delete project',
    title: 'Delete Ploverpip Notes?',
    description:
      'This removes its 48 notes and the access of 6 members for good. Projects have no bin, so nothing can be brought back.',
    confirmLabel: 'Delete project',
    workingLabel: 'Deleting…',
    workingLine: 'Deleting the project. This takes a moment.',
    cancelLabel: 'Keep project',
    tone: 'danger',
    gate: { kind: 'type-name', name: 'ploverpip-notes' },
    gateHint: 'Delete project stays off until the name matches.',
    resultLine: 'Ploverpip Notes was deleted.',
    cancelLine: 'Nothing changed: Ploverpip Notes was kept.',
  },
}

/** The three confirmations, in the order the page lists them. */
export const CONFIRM_CASES: readonly ConfirmCase[] = CONFIRM_CASE_IDS.map(
  (caseId) => CASES_BY_ID[caseId],
)

/** What the page and its dialog remember between presses. */
export interface ConfirmState {
  /** Which confirmation is open, or `null` while none is. */
  readonly openCase: ConfirmCaseId | null
  /** The confirmation raised last: it stays after the dialog closes, so that its words hold while it fades and focus returns to its opener. */
  readonly lastCase: ConfirmCaseId
  /** What the reader has typed in the name field. */
  readonly typed: string
  /** Whether the box is ticked. */
  readonly isTicked: boolean
  /** Whether the confirm's work is running, with both buttons off until it ends. */
  readonly isWorking: boolean
  /** What the status line says: the last result, in words. */
  readonly message: string
}

/** What a press or a key can change. */
type ConfirmAction =
  | { readonly type: 'open'; readonly caseId: ConfirmCaseId }
  | { readonly type: 'type'; readonly text: string }
  | { readonly type: 'tick'; readonly isTicked: boolean }
  | { readonly type: 'confirm' }
  | { readonly type: 'finish' }
  | { readonly type: 'cancel' }

/** The words of the status line before any confirmation is answered. */
const CONFIRM_INITIAL_MESSAGE = 'Nothing has been confirmed yet.'

/**
 * Finds the confirmation with an id.
 *
 * @param caseId - The confirmation's id.
 * @returns The confirmation.
 *
 * @example
 * ```ts
 * caseById('delete').confirmLabel // => 'Delete project'
 * ```
 */
export function caseById(caseId: ConfirmCaseId): ConfirmCase {
  return CASES_BY_ID[caseId]
}

/**
 * Gives the id of the button that raises a confirmation: the dialog's `triggerId` while it is open, and the id focus
 * returns to when it closes.
 *
 * @param caseId - The confirmation's id.
 * @returns The opener's id.
 *
 * @example
 * ```ts
 * triggerIdOf('delete') // => 'confirm-trigger-delete'
 * ```
 */
export function triggerIdOf(caseId: ConfirmCaseId): string {
  return `confirm-trigger-${caseId}`
}

/**
 * Finds which confirmation an opener raises, from the id Base UI reports as the trigger of a change.
 *
 * @param triggerId - The id of the element that opened the dialog, when Base UI names one.
 * @returns The confirmation's id, or `null` when the id is no opener's.
 *
 * @example
 * ```ts
 * caseIdOfTrigger('confirm-trigger-transfer') // => 'transfer'
 * caseIdOfTrigger('other') // => null
 * ```
 */
export function caseIdOfTrigger(
  triggerId: string | undefined,
): ConfirmCaseId | null {
  return (
    CONFIRM_CASE_IDS.find((caseId) => triggerIdOf(caseId) === triggerId) ?? null
  )
}

/**
 * Tells whether the reader has done what the confirmation waits for.
 *
 * The confirm button reads it for its look and the form reads it before it acts, so a button that only looks off still
 * does nothing.
 *
 * @param confirmCase - The confirmation.
 * @param typed - What the reader has typed in the name field.
 * @param isTicked - Whether the box is ticked.
 * @returns `true` when there is no gate, the typed name matches, or the box is ticked.
 *
 * @example
 * ```ts
 * isGateMet(caseById('delete'), 'ploverpip-notes', false) // => true
 * isGateMet(caseById('delete'), 'ploverpip', false) // => false
 * ```
 */
export function isGateMet(
  confirmCase: ConfirmCase,
  typed: string,
  isTicked: boolean,
): boolean {
  // Each kind of gate has its own test of whether it is met
  switch (confirmCase.gate.kind) {
    case 'none':
      return true
    case 'type-name':
      // The name counts when it is typed whole; spaces at either end are no part of it
      return typed.trim() === confirmCase.gate.name
    case 'tick':
      return isTicked
  }
}

/**
 * Gives the line under the gate's control: what turns the confirm on while the gate is unmet, and that it is on once the
 * gate is met.
 *
 * The dialog shows it in a live region, so that a screen reader hears the confirm turn on without finding it.
 *
 * @param confirmCase - The confirmation.
 * @param isMet - Whether the reader has done what the confirmation waits for.
 * @returns The line, or an empty string when there is no gate.
 *
 * @example
 * ```ts
 * gateLineOf(caseById('delete'), false) // => 'Delete project stays off until the name matches.'
 * gateLineOf(caseById('delete'), true) // => 'The name matches. Delete project is on.'
 * gateLineOf(caseById('transfer'), true) // => ''
 * ```
 */
export function gateLineOf(confirmCase: ConfirmCase, isMet: boolean): string {
  // A confirmation with no gate has no line
  if (confirmCase.gate.kind === 'none') {
    return ''
  }
  // The gate is unmet: say what turns the confirm on
  if (!isMet) {
    return confirmCase.gateHint
  }
  const metWords =
    confirmCase.gate.kind === 'type-name'
      ? 'The name matches.'
      : 'The box is ticked.'
  return `${metWords} ${confirmCase.confirmLabel} is on.`
}

/**
 * Says where focus goes when a confirmation opens: the name field when the reader must type, because that is the only
 * way forward, and the safe button everywhere else. A touch screen always gets the safe button, so that the keyboard
 * of the phone does not rise by itself.
 *
 * The dialog's `initialFocus` calls it with the kind of input that opened the dialog.
 *
 * @param confirmCase - The confirmation.
 * @param openedBy - How the dialog was opened: `mouse`, `touch`, `pen` or `keyboard`.
 * @returns `field` for the name field, `cancel` for the safe button.
 *
 * @example
 * ```ts
 * initialFocusOf(caseById('delete'), 'keyboard') // => 'field'
 * initialFocusOf(caseById('delete'), 'touch') // => 'cancel'
 * initialFocusOf(caseById('transfer'), 'mouse') // => 'cancel'
 * ```
 */
export function initialFocusOf(
  confirmCase: ConfirmCase,
  openedBy: string,
): 'field' | 'cancel' {
  return confirmCase.gate.kind === 'type-name' && openedBy !== 'touch'
    ? 'field'
    : 'cancel'
}

/**
 * Gives the state a specimen starts in: the delete confirmation open with its field empty, or nothing open.
 *
 * The specimen calls it once, when it mounts.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialConfirmState('open').openCase // => 'delete'
 * ```
 */
export function initialConfirmState(initialState: SpecimenState): ConfirmState {
  return {
    openCase: initialState === 'open' ? 'delete' : null,
    lastCase: 'delete',
    typed: '',
    isTicked: false,
    isWorking: false,
    message: CONFIRM_INITIAL_MESSAGE,
  }
}

/**
 * Works out the state after a press, a key or the end of the work.
 *
 * The specimen calls it for every action: opening a confirmation (which clears the gate), typing, ticking, the confirm
 * press (which only starts work when the gate is met), the end of the work, and Cancel or Escape (which the work in
 * flight turns away).
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * confirmReducer(initialConfirmState('open'), { type: 'type', text: 'ploverpip-notes' }).typed // => 'ploverpip-notes'
 * ```
 */
export function confirmReducer(
  state: ConfirmState,
  action: ConfirmAction,
): ConfirmState {
  // One branch for each kind of action
  switch (action.type) {
    case 'open':
      return {
        ...state,
        openCase: action.caseId,
        lastCase: action.caseId,
        typed: '',
        isTicked: false,
        isWorking: false,
      }
    case 'type':
      // Work in flight leaves the field as it is
      return state.isWorking ? state : { ...state, typed: action.text }
    case 'tick':
      return state.isWorking ? state : { ...state, isTicked: action.isTicked }
    case 'confirm': {
      // A press with no dialog open, with work already running, or with the gate unmet does nothing
      if (
        state.openCase === null ||
        state.isWorking ||
        !isGateMet(caseById(state.openCase), state.typed, state.isTicked)
      ) {
        return state
      }
      return { ...state, isWorking: true }
    }
    case 'finish':
      // The end of work that is not running changes nothing
      if (!state.isWorking) {
        return state
      }
      return {
        ...state,
        openCase: null,
        isWorking: false,
        message: caseById(state.lastCase).resultLine,
      }
    case 'cancel':
      // Work that has begun cannot be called off: the dialog stays until it ends
      if (state.isWorking || state.openCase === null) {
        return state
      }
      return {
        ...state,
        openCase: null,
        message: caseById(state.openCase).cancelLine,
      }
  }
}
