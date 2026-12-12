import type { SpecimenState } from '../../lib/specimen-states.ts'
import { OPEN_FILE, rowIdOf, SAMPLE_FILES } from '../shared/sample-files.ts'
import type { SampleFile } from '../shared/sample-files.ts'

/** The most documents the list holds: a Duplicate past it is refused in words. */
export const MAX_DOCUMENTS = 8

/** The id of the control that restores the sample documents, which focus goes to when the list is empty. */
export const RESTORE_ID = 'restore-documents'

/** The id of the first sample document, whose row takes the focus when the documents come back. */
const FIRST_DOCUMENT_ID = 'quarterly-plan'

/** The ids of the actions of a document's menu, in the order the menu lists them. */
const ACTION_IDS = ['rename', 'duplicate', 'move', 'publish', 'delete'] as const

/** The id of an action in a document's menu. */
export type ActionId = (typeof ACTION_IDS)[number]

/** One action of a document's menu, with how its item looks and whether it can be chosen. */
interface DocumentAction {
  /** The action's id. */
  readonly id: ActionId
  /** The words of its menu item: they end in an ellipsis where the command needs a further answer before it is done. */
  readonly label: string
  /** The action as a plain verb, which the status line and the chosen row use. */
  readonly verb: string
  /** Why the action cannot be chosen, said beside its label; `null` when it can. */
  readonly unavailableBecause: string | null
  /** Whether the action destroys something: its item is drawn in the danger colour and stands apart. */
  readonly isDanger: boolean
}

/** What each action is, by its id. */
const ACTION_FACTS: Readonly<Record<ActionId, Omit<DocumentAction, 'id'>>> = {
  rename: {
    label: 'Rename…',
    verb: 'Rename',
    unavailableBecause: null,
    isDanger: false,
  },
  duplicate: {
    label: 'Duplicate',
    verb: 'Duplicate',
    unavailableBecause: null,
    isDanger: false,
  },
  move: {
    label: 'Move to…',
    verb: 'Move to',
    unavailableBecause: null,
    isDanger: false,
  },
  publish: {
    label: 'Publish',
    verb: 'Publish',
    unavailableBecause: 'Offline',
    isDanger: false,
  },
  delete: {
    label: 'Delete',
    verb: 'Delete',
    unavailableBecause: null,
    isDanger: true,
  },
}

/**
 * Gives an action of a document's menu by its id.
 *
 * The reducer, the rows and the menu ask it.
 *
 * @param id - The action's id.
 * @returns The action.
 *
 * @example
 * ```ts
 * actionOf('move').label // => 'Move to…'
 * ```
 */
export function actionOf(id: ActionId): DocumentAction {
  return { id, ...ACTION_FACTS[id] }
}

/** The actions of every document's menu, in the order the menu lists them. */
export const DOCUMENT_ACTIONS: readonly DocumentAction[] =
  ACTION_IDS.map(actionOf)

/** How the three dots of every row are drawn: lying down or standing up. */
export type DotsOrientation = 'horizontal' | 'vertical'

/** The choices of the orientation control, with the words each one shows. */
export const ORIENTATION_CHOICES: readonly {
  readonly value: DotsOrientation
  readonly label: string
}[] = [
  { value: 'horizontal', label: 'Horizontal' },
  { value: 'vertical', label: 'Vertical' },
]

/** The last action the reader chose from a menu, which its row says in words. */
interface ChosenAction {
  /** The row the action was chosen in. */
  readonly documentId: string
  /** The action. */
  readonly action: ActionId
}

/** Everything the list of documents is: its rows, the open menu, the last choice and the words the status says. */
export interface ListState {
  /** The rows, top to bottom. */
  readonly documents: readonly SampleFile[]
  /** The id of the document whose menu is open, or `null` when none is. */
  readonly openMenuId: string | null
  /** The last action chosen, kept until the next menu opens; `null` before any. */
  readonly chosen: ChosenAction | null
  /** How the dots of every row are drawn. */
  readonly orientation: DotsOrientation
  /** The sentence the live region says. */
  readonly message: string
  /** The id of the control that must take focus once the page has drawn, or `null` when none must. */
  readonly focusRequest: string | null
  /** How many copies the list has made, so that a copy's id never repeats. */
  readonly copyCount: number
}

/** The action of a menu opening or closing. */
interface MenuOpenChange {
  readonly type: 'menu-open-change'
  /** The row whose menu changed. */
  readonly documentId: string
  /** Whether the menu is now open. */
  readonly isOpen: boolean
  /** Whether the menu closed because an item was pressed: the choice already said what happened. */
  readonly didChoose: boolean
}

/** The action of an item chosen from a menu. */
interface Choose {
  readonly type: 'choose'
  /** The row the menu belongs to. */
  readonly documentId: string
  /** The item's action. */
  readonly action: ActionId
}

/** What happens to a {@link ListState}. */
export type ListAction =
  | MenuOpenChange
  | Choose
  | { readonly type: 'orientation'; readonly orientation: DotsOrientation }
  | { readonly type: 'restore' }
  | { readonly type: 'focus-handled' }

/**
 * Gives the state a list starts in: every sample document, no menu open and the status waiting for the reader. The
 * open state starts with the menu of the sample files' open row (the second one, so that rows stand above and below
 * its menu) open.
 *
 * The specimen calls it once when it mounts.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialListState('closed').openMenuId // => null
 * initialListState('open').openMenuId // => 'release-notes'
 * ```
 */
export function initialListState(initialState: SpecimenState): ListState {
  const isOpen = initialState === 'open'
  return {
    documents: SAMPLE_FILES,
    openMenuId: isOpen ? OPEN_FILE.id : null,
    chosen: null,
    orientation: 'horizontal',
    // The sentence matches the state, so that a screen reader is told what the first look shows
    message: isOpen
      ? `Menu open for ${OPEN_FILE.name}.`
      : 'Press the three dots of a document to see what you can do with it.',
    focusRequest: null,
    copyCount: 0,
  }
}

/**
 * Names a copy of a document so that no name repeats: "Budget sheet copy", then "Budget sheet copy 2".
 *
 * {@link listReducer} calls it when Duplicate is chosen.
 *
 * @param name - The name of the document that is copied.
 * @param taken - The names the list already has.
 * @returns A name that no row has.
 *
 * @example
 * ```ts
 * nameOfCopy('Budget sheet', ['Budget sheet']) // => 'Budget sheet copy'
 * nameOfCopy('Budget sheet', ['Budget sheet', 'Budget sheet copy']) // => 'Budget sheet copy 2'
 * ```
 */
export function nameOfCopy(name: string, taken: readonly string[]): string {
  let candidate = `${name} copy`
  let number = 2
  // The number goes up until the name is free
  while (taken.includes(candidate)) {
    candidate = `${name} copy ${String(number)}`
    number += 1
  }
  return candidate
}

/** A row of the list with the place it stands in. */
interface Row {
  /** The document. */
  readonly file: SampleFile
  /** Its place in the list, from the top. */
  readonly index: number
}

/**
 * Finds a row of the list by its document's id.
 *
 * @param state - The list.
 * @param documentId - The document's id.
 * @returns The row, or `null` when no row has the id (a row that went while an event was on its way).
 */
function rowOf(state: ListState, documentId: string): Row | null {
  const index = state.documents.findIndex((file) => file.id === documentId)
  const file = state.documents[index]
  return file === undefined ? null : { file, index }
}

/**
 * Works out the list after a menu opens or closes: an opening is said and ends the last choice's mark, a closing says
 * "Menu closed" unless an item press caused it, and the closing of a menu that is not the open one changes nothing.
 *
 * @param state - The state before.
 * @param change - Which row's menu changed and how.
 * @returns The state after.
 */
function afterMenuOpenChange(
  state: ListState,
  change: MenuOpenChange,
): ListState {
  const row = rowOf(state, change.documentId)
  // A row that went while its menu was changing has nothing to say
  if (row === null) {
    return state
  }
  // A menu opening is said once, and it ends the last choice's mark
  if (change.isOpen) {
    return {
      ...state,
      openMenuId: change.documentId,
      chosen: null,
      message: `Menu open for ${row.file.name}.`,
    }
  }
  // Another row's menu closing says nothing about this one
  if (state.openMenuId !== change.documentId) {
    return state
  }
  // A close that an item caused keeps the sentence of the choice
  return {
    ...state,
    openMenuId: null,
    message: change.didChoose ? state.message : 'Menu closed.',
  }
}

/**
 * Works out the list after Delete: the row goes, and focus is asked to move to the row that took its place (the
 * previous row when the last one went), or to the Restore control when none is left.
 *
 * @param state - The state before.
 * @param row - The row that goes.
 * @returns The state after.
 */
function afterDelete(state: ListState, row: Row): ListState {
  const documents = state.documents.filter((file) => file.id !== row.file.id)
  // The row that took its place, or the one before it when the last row went; none when the list is empty
  const neighbour = documents[Math.min(row.index, documents.length - 1)]
  const left =
    documents.length === 1
      ? '1 document'
      : `${String(documents.length)} documents`
  return {
    ...state,
    documents,
    openMenuId: null,
    chosen: null,
    message:
      neighbour === undefined
        ? `Deleted ${row.file.name}. No documents are left.`
        : `Deleted ${row.file.name}. ${left} left.`,
    focusRequest: neighbour === undefined ? RESTORE_ID : rowIdOf(neighbour.id),
  }
}

/**
 * Works out the list after Duplicate: a copy stands right under the row it came from, or the list says it is full.
 *
 * @param state - The state before.
 * @param row - The row that is copied.
 * @returns The state after.
 */
function afterDuplicate(state: ListState, row: Row): ListState {
  // A list that is full takes no copy, and says why
  if (state.documents.length >= MAX_DOCUMENTS) {
    return {
      ...state,
      openMenuId: null,
      chosen: null,
      message: `The list holds ${String(MAX_DOCUMENTS)} documents. Delete one before you duplicate.`,
    }
  }
  const copyCount = state.copyCount + 1
  const copyName = nameOfCopy(
    row.file.name,
    state.documents.map((file) => file.name),
  )
  const copy: SampleFile = {
    ...row.file,
    id: `copy-${String(copyCount)}`,
    name: copyName,
    status: 'Draft',
    edited: 'Edited just now',
  }
  return {
    ...state,
    documents: [
      ...state.documents.slice(0, row.index + 1),
      copy,
      ...state.documents.slice(row.index + 1),
    ],
    openMenuId: null,
    chosen: { documentId: copy.id, action: 'duplicate' },
    message: `Duplicated ${row.file.name} as ${copyName}.`,
    copyCount,
  }
}

/**
 * Works out the list after an item is chosen: Delete and Duplicate change the rows, an item that cannot be chosen
 * changes nothing, and the others say what was chosen and mark the row.
 *
 * @param state - The state before.
 * @param choice - Which row's menu and which item.
 * @returns The state after.
 */
function afterChoose(state: ListState, choice: Choose): ListState {
  const chosenAction = actionOf(choice.action)
  const row = rowOf(state, choice.documentId)
  // A row that is gone, or an item that cannot be chosen, changes nothing
  if (row === null || chosenAction.unavailableBecause !== null) {
    return state
  }
  // Delete takes the row away and Duplicate adds one: each has its own work
  if (choice.action === 'delete') {
    return afterDelete(state, row)
  }
  // A copy is added after the row that was copied
  if (choice.action === 'duplicate') {
    return afterDuplicate(state, row)
  }
  // Rename and Move to only say what was chosen, and mark the row
  return {
    ...state,
    openMenuId: null,
    chosen: { documentId: choice.documentId, action: choice.action },
    message: `${chosenAction.verb} chosen for ${row.file.name}.`,
  }
}

/**
 * Works out the state after something happens to the list: a menu opens or closes, an action is chosen, the dots turn,
 * the sample documents come back, or focus has been moved where it was asked to go.
 *
 * The specimen runs it as its reducer.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * listReducer(initialListState('closed'), { type: 'choose', documentId: 'budget-sheet', action: 'rename' }).message
 * // => 'Rename chosen for Budget sheet.'
 * ```
 */
export function listReducer(state: ListState, action: ListAction): ListState {
  // Each kind of action has its own next state
  switch (action.type) {
    case 'menu-open-change':
      return afterMenuOpenChange(state, action)
    case 'choose':
      return afterChoose(state, action)
    case 'orientation':
      return {
        ...state,
        orientation: action.orientation,
        message: `The dots are now ${action.orientation}.`,
      }
    case 'restore':
      return {
        ...state,
        documents: SAMPLE_FILES,
        openMenuId: null,
        chosen: null,
        message: `Restored ${String(SAMPLE_FILES.length)} documents.`,
        focusRequest: rowIdOf(FIRST_DOCUMENT_ID),
      }
    case 'focus-handled':
      return { ...state, focusRequest: null }
  }
}

/** The names of the list's states, which the status line shows. */
const PHASE_NAMES = {
  rest: 'Rest',
  open: 'Menu open',
  chosen: 'Chosen',
  empty: 'Empty list',
} as const

/**
 * Names the state the list is in, for the status line: a menu open, an action just chosen, no documents, or rest.
 *
 * The specimen calls it on every render.
 *
 * @param state - The list's state.
 * @returns One of the names of {@link PHASE_NAMES}.
 *
 * @example
 * ```ts
 * phaseOf(initialListState('open')) // => 'Menu open'
 * ```
 */
export function phaseOf(
  state: ListState,
): (typeof PHASE_NAMES)[keyof typeof PHASE_NAMES] {
  // An open menu outranks everything the page says
  if (state.openMenuId !== null) {
    return PHASE_NAMES.open
  }
  // A list with no rows is empty, whatever was chosen last
  if (state.documents.length === 0) {
    return PHASE_NAMES.empty
  }
  // A choice that is not yet followed by another menu is said as chosen
  if (state.chosen !== null) {
    return PHASE_NAMES.chosen
  }
  return PHASE_NAMES.rest
}
