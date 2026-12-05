/**
 * The rules of the setup checklist: which items there are, how each is done by a real action in the made-up application
 * (never by ticking a box), how many are done, which of the named states the checklist is in, how the reader sets it
 * aside and gets it back, and what the live region says after each action. Pure TypeScript with no DOM, so that every
 * rule is tested without a browser; the specimen's components only draw what {@link checklistReducer} has decided.
 */

/** The ids of the checklist's items. */
export type ItemId = 'name' | 'note' | 'invite' | 'reminder'

/** One item of the checklist: what it asks, and the words that say where to do it. */
export interface ChecklistItem {
  /** The item's id. */
  readonly id: ItemId
  /** The item's title, in the imperative. */
  readonly title: string
  /** A short line of what doing it means. */
  readonly help: string
}

/** The items, in the order the checklist lists them. */
export const ITEMS: readonly ChecklistItem[] = [
  {
    id: 'name',
    title: 'Name your notebook',
    help: 'Type a name in the Notebook card and save it.',
  },
  {
    id: 'note',
    title: 'Write your first note',
    help: 'Choose New note in the Notes card.',
  },
  {
    id: 'invite',
    title: 'Invite a teammate',
    help: 'Send an invite from the Team card.',
  },
  {
    id: 'reminder',
    title: 'Turn on the daily reminder',
    help: 'Switch the reminder on in the Reminders card.',
  },
]

/**
 * The id of the control in the application that does each item, which the item's Show me button moves focus to. The
 * checklist and the application's cards both read it, so that a row never points at a control that is not there.
 */
export const FIELD_IDS: Readonly<Record<ItemId, string>> = {
  name: 'onboarding-name',
  note: 'onboarding-new-note',
  invite: 'onboarding-email',
  reminder: 'onboarding-reminder',
}

/** The name a new notebook has, which does not count as a name the reader gave. */
const DEFAULT_NOTEBOOK_NAME = 'Untitled notebook'

/** The most notes the pretend notebook holds. */
export const MAX_NOTES = 3

/** The most characters a notebook name has. */
export const MAX_NAME_LENGTH = 40

/** Everything the checklist's rules know. */
export interface ChecklistState {
  /** The notebook's saved name. */
  readonly notebookName: string
  /** The titles of the notes written so far. */
  readonly notes: readonly string[]
  /** The addresses that were invited. */
  readonly invited: readonly string[]
  /** Whether the daily reminder is on. */
  readonly isReminderOn: boolean
  /** Whether the reader set the checklist aside. The count keeps going while it is aside. */
  readonly isDismissed: boolean
  /** What is wrong with the name the reader tried to save, or `null`. */
  readonly nameError: string | null
  /** What is wrong with the address the reader tried to invite, or `null`. */
  readonly inviteError: string | null
  /** The sentence the live region says: what the last action did. */
  readonly message: string
  /** How many times focus has had to move to a heading or a button; 0 until the reader's first such press. */
  readonly focusRequest: number
}

/** What the reader can do. */
export type ChecklistAction =
  | { readonly type: 'rename'; readonly name: string }
  | { readonly type: 'add-note' }
  | { readonly type: 'invite'; readonly email: string }
  | { readonly type: 'reminder'; readonly isOn: boolean }
  | { readonly type: 'dismiss' }
  | { readonly type: 'reopen' }
  | { readonly type: 'reset' }

/** The named states of the checklist, which the page and its key say in words. */
type ChecklistPhase = 'empty' | 'in-progress' | 'all-set' | 'dismissed'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<ChecklistPhase, string>> = {
  empty: 'Nothing done yet',
  'in-progress': 'In progress',
  'all-set': 'All set',
  dismissed: 'Set aside',
}

/** The sentence that says what is wrong with an address that is not one. */
export const INVITE_ERROR = 'Enter an address like name@example.org.'

/** The sentence that says what is wrong with a name that is empty. */
const NAME_ERROR = 'Type a name first, so there is something to save.'

/** What the live region says before the reader has done anything. */
const READY_MESSAGE =
  'Setup checklist: 0 of 4 done. Each item is done by using the app, not by ticking a box.'

/**
 * Makes the state the specimen starts in and the state Start over returns to: nothing done, the checklist open.
 *
 * @returns The first state of the checklist.
 *
 * @example
 * ```ts
 * initialChecklistState().notes // => []
 * ```
 */
export function initialChecklistState(): ChecklistState {
  return {
    notebookName: DEFAULT_NOTEBOOK_NAME,
    notes: [],
    invited: [],
    isReminderOn: false,
    isDismissed: false,
    nameError: null,
    inviteError: null,
    message: READY_MESSAGE,
    focusRequest: 0,
  }
}

/**
 * Tells whether an item is done. Each is worked out from what the reader did in the application, so that undoing the
 * action (switching the reminder off) takes the tick back and the count never disagrees with the application.
 *
 * @param state - The checklist's state.
 * @param id - The item's id.
 * @returns Whether the item is done.
 *
 * @example
 * ```ts
 * isItemDone(initialChecklistState(), 'note') // => false
 * ```
 */
export function isItemDone(state: ChecklistState, id: ItemId): boolean {
  // Each item is worked out from what the reader did in the application
  switch (id) {
    case 'name':
      return state.notebookName !== DEFAULT_NOTEBOOK_NAME
    case 'note':
      return state.notes.length > 0
    case 'invite':
      return state.invited.length > 0
    case 'reminder':
      return state.isReminderOn
  }
}

/**
 * Counts the items that are done.
 *
 * @param state - The checklist's state.
 * @returns A number from 0 to the number of items.
 *
 * @example
 * ```ts
 * doneCountOf(initialChecklistState()) // => 0
 * ```
 */
export function doneCountOf(state: ChecklistState): number {
  return ITEMS.filter((item) => isItemDone(state, item.id)).length
}

/**
 * Writes the count in words: "2 of 4 done".
 *
 * @param state - The checklist's state.
 * @returns The count.
 *
 * @example
 * ```ts
 * countWordsOf(initialChecklistState()) // => '0 of 4 done'
 * ```
 */
export function countWordsOf(state: ChecklistState): string {
  return `${String(doneCountOf(state))} of ${String(ITEMS.length)} done`
}

/**
 * Tells which named state the checklist is in. A checklist the reader set aside is Set aside whatever it holds.
 *
 * @param state - The checklist's state.
 * @returns The state's name key.
 *
 * @example
 * ```ts
 * phaseOf(initialChecklistState()) // => 'empty'
 * ```
 */
export function phaseOf(state: ChecklistState): ChecklistPhase {
  // A checklist the reader set aside is named so, whatever it holds
  if (state.isDismissed) {
    return 'dismissed'
  }
  const done = doneCountOf(state)
  // Every item done is the all-set state
  if (done === ITEMS.length) {
    return 'all-set'
  }
  return done === 0 ? 'empty' : 'in-progress'
}

/**
 * Tells whether text is an address the pretend invite takes: something, an at sign, something, a dot, something, and no
 * space. It is a check of the shape and nothing more, because only the reader's own mail server can say an address exists.
 *
 * @param email - What the reader typed.
 * @returns `true` for an address of that shape.
 *
 * @example
 * ```ts
 * isEmailShape('sam@example.org') // => true
 * isEmailShape('sam@example') // => false
 * ```
 */
export function isEmailShape(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)
}

/**
 * Writes what the live region says after an action that changed what is done: the lead, then the count, and a line of
 * its own when that was the last item.
 *
 * @param lead - What the action did, in a sentence.
 * @param after - The state after the action.
 * @returns The sentence for the live region.
 */
function reportOf(lead: string, after: ChecklistState): string {
  // The last item is a milestone, so it is said in its own words
  if (doneCountOf(after) === ITEMS.length) {
    return `${lead} All ${String(ITEMS.length)} items are done. You are all set.`
  }
  return `${lead} ${countWordsOf(after)}.`
}

/**
 * Applies one action to the checklist.
 *
 * The specimen passes it to `useReducer`. An action that does nothing where it is (a fourth note, an address that was
 * invited already) says so in the live region and changes nothing else.
 *
 * @param state - The state before the action.
 * @param action - What the reader did.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * checklistReducer(initialChecklistState(), { type: 'add-note' }).notes.length // => 1
 * ```
 */
export function checklistReducer(
  state: ChecklistState,
  action: ChecklistAction,
): ChecklistState {
  // Each kind of action has its own rule, and each says what it did in words
  switch (action.type) {
    case 'rename': {
      const name = action.name.trim().slice(0, MAX_NAME_LENGTH)
      // A blank name is refused in words, and the old name stays
      if (name === '') {
        return {
          ...state,
          nameError: NAME_ERROR,
          message: `The name was not saved. ${NAME_ERROR}`,
        }
      }
      const next = { ...state, notebookName: name, nameError: null }
      return {
        ...next,
        message: reportOf(`Notebook named ${name}.`, next),
      }
    }
    case 'add-note': {
      // The pretend notebook holds a few notes, and the button says why it stopped
      if (state.notes.length >= MAX_NOTES) {
        return {
          ...state,
          message: `The notebook holds ${String(MAX_NOTES)} notes in this demo.`,
        }
      }
      const title = `Note ${String(state.notes.length + 1)}`
      const next = { ...state, notes: [...state.notes, title] }
      return { ...next, message: reportOf(`${title} added.`, next) }
    }
    case 'invite': {
      const email = action.email.trim()
      // An address of the wrong shape is refused in words
      if (!isEmailShape(email)) {
        return {
          ...state,
          inviteError: INVITE_ERROR,
          message: `The invite was not sent. ${INVITE_ERROR}`,
        }
      }
      // The same address twice is one invite
      if (state.invited.includes(email)) {
        return {
          ...state,
          inviteError: null,
          message: `${email} was invited already.`,
        }
      }
      const next = {
        ...state,
        invited: [...state.invited, email],
        inviteError: null,
      }
      return { ...next, message: reportOf(`Invite sent to ${email}.`, next) }
    }
    case 'reminder': {
      const next = { ...state, isReminderOn: action.isOn }
      // Switching it off takes the item's tick back, and the live region says so
      if (!action.isOn) {
        return {
          ...next,
          message: `Daily reminder off. ${countWordsOf(next)}.`,
        }
      }
      return { ...next, message: reportOf('Daily reminder on.', next) }
    }
    case 'dismiss':
      // Set aside from the checklist's own button, so focus has to land on the button that brings it back
      return {
        ...state,
        isDismissed: true,
        message: `Checklist set aside at ${countWordsOf(state)}. Choose Show checklist to bring it back.`,
        focusRequest: state.focusRequest + 1,
      }
    case 'reopen':
      return {
        ...state,
        isDismissed: false,
        message: `Checklist is back: ${countWordsOf(state)}.`,
        focusRequest: state.focusRequest + 1,
      }
    case 'reset':
      return {
        ...initialChecklistState(),
        message: 'The demo was reset. Setup checklist: 0 of 4 done.',
        focusRequest: state.focusRequest,
      }
  }
}
