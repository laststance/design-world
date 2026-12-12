/** The ids of the two sheets the specimen can raise. */
const SHEET_IDS = ['more', 'close-note'] as const

/** The id of one sheet. */
type SheetId = (typeof SHEET_IDS)[number]

/** The id of the Cancel row, which is no action of a sheet but is a stop of its keys. */
export const CANCEL_ROW_ID = 'cancel'

/** One choice of a sheet. */
interface SheetAction {
  /** The choice's id, unique within its sheet. */
  readonly id: string
  /** The choice's words, which are a verb phrase. */
  readonly label: string
  /** Whether the choice destroys something: it is set apart in red and comes first, above every other choice. */
  readonly isDestructive: boolean
  /** Why the choice cannot be used now; `null` for a choice that works. */
  readonly disabledReason: string | null
}

/** One sheet: what raises it and what it offers. */
interface ActionSheet {
  /** The sheet's id, which names its opener on the page. */
  readonly id: SheetId
  /** The words of the button that raises it. */
  readonly triggerLabel: string
  /** A sentence beside the opener that says what kind of sheet it is. */
  readonly caption: string
  /** The visible title; `null` for a sheet whose opener is its title. */
  readonly title: string | null
  /** The visible message under the title; `null` when the title is enough. */
  readonly message: string | null
  /** The name a screen reader hears when the sheet has no visible title. */
  readonly accessibleName: string
  /** The choices, top to bottom. */
  readonly actions: readonly SheetAction[]
}

/** The two sheets by id. */
const SHEETS_BY_ID: Readonly<Record<SheetId, ActionSheet>> = {
  more: {
    id: 'more',
    triggerLabel: 'More',
    caption:
      'No title and no message: the button just pressed is the title. One row is off, and one label is long.',
    title: null,
    message: null,
    accessibleName: 'More actions for Trip ideas',
    actions: [
      {
        id: 'share-link',
        label: 'Share link',
        isDestructive: false,
        disabledReason: null,
      },
      {
        id: 'duplicate',
        label: 'Duplicate',
        isDestructive: false,
        disabledReason: null,
      },
      {
        id: 'move',
        label: 'Move to folder',
        isDestructive: false,
        disabledReason: 'Needs a second folder',
      },
      {
        id: 'export',
        label: 'Export as PDF with comments and tracked changes',
        isDestructive: false,
        disabledReason: null,
      },
    ],
  },
  'close-note': {
    id: 'close-note',
    triggerLabel: 'Close note',
    caption:
      'A title and a message because the choices need explaining, and the destructive row at the top.',
    title: 'Trip ideas has unsaved changes',
    message: 'Choose what happens to your edits.',
    accessibleName: 'Trip ideas has unsaved changes',
    actions: [
      {
        id: 'delete-draft',
        label: 'Delete draft',
        isDestructive: true,
        disabledReason: null,
      },
      {
        id: 'save-draft',
        label: 'Save draft',
        isDestructive: false,
        disabledReason: null,
      },
    ],
  },
}

/** The two sheets, in the order the page lists them. */
export const ACTION_SHEETS: readonly ActionSheet[] = SHEET_IDS.map(
  (sheetId) => SHEETS_BY_ID[sheetId],
)

/** How a sheet was cancelled: with its Cancel row, a press on the backdrop, or Escape. */
type CancelWay = 'cancel-row' | 'backdrop' | 'escape'

/** What the page remembers between presses. */
interface ActionSheetState {
  /** Which sheet is open, or `null` while none is. */
  readonly openSheet: SheetId | null
  /** The sheet raised last: it stays after the sheet closes, so that its rows hold while it slides away and focus returns to its opener. */
  readonly lastSheet: SheetId
  /** What the status line says: the last choice or cancel, in words. */
  readonly message: string
}

/** What a press or a key can change. */
type ActionSheetAction =
  | { readonly type: 'open'; readonly sheetId: SheetId }
  | { readonly type: 'choose'; readonly actionId: string }
  | { readonly type: 'cancel'; readonly via: CancelWay }

/** The words of the status line before any sheet is answered. */
const SHEET_INITIAL_MESSAGE = 'Nothing has been chosen yet.'

/** What the status line says for each way of cancelling. */
const CANCEL_LINES: Readonly<Record<CancelWay, string>> = {
  'cancel-row': 'Cancelled with the Cancel row. Nothing changed.',
  backdrop: 'Cancelled by a press on the backdrop. Nothing changed.',
  escape: 'Cancelled with Escape. Nothing changed.',
}

/**
 * Names the way a sheet was cancelled from the reason Base UI gives for the change: Escape, a press outside the sheet
 * (which is a press on the backdrop), or the Cancel row's own press.
 *
 * The specimen calls it from `onOpenChange` whenever the sheet closes by itself.
 *
 * @param reason - The reason of Base UI's change event.
 * @returns How it was cancelled.
 *
 * @example
 * ```ts
 * cancelWayOf('outside-press') // => 'backdrop'
 * cancelWayOf('escape-key') // => 'escape'
 * cancelWayOf('close-press') // => 'cancel-row'
 * ```
 */
export function cancelWayOf(reason: string): CancelWay {
  // Each reason Base UI gives maps to one way of cancelling
  switch (reason) {
    case 'escape-key':
      return 'escape'
    case 'outside-press':
      return 'backdrop'
    default:
      return 'cancel-row'
  }
}

/**
 * Finds the sheet with an id.
 *
 * @param sheetId - The sheet's id.
 * @returns The sheet.
 *
 * @example
 * ```ts
 * sheetById('close-note').actions.length // => 2
 * ```
 */
export function sheetById(sheetId: SheetId): ActionSheet {
  return SHEETS_BY_ID[sheetId]
}

/**
 * Gives the id of the button that raises a sheet: the dialog's `triggerId` while it is open, and the id focus returns to
 * when it closes.
 *
 * @param sheetId - The sheet's id.
 * @returns The opener's id.
 *
 * @example
 * ```ts
 * triggerIdOf('more') // => 'sheet-trigger-more'
 * ```
 */
export function triggerIdOf(sheetId: SheetId): string {
  return `sheet-trigger-${sheetId}`
}

/**
 * Finds which sheet an opener raises, from the id Base UI reports as the trigger of a change.
 *
 * @param triggerId - The id of the element that opened the dialog, when Base UI names one.
 * @returns The sheet's id, or `null` when the id is no opener's.
 *
 * @example
 * ```ts
 * sheetIdOfTrigger('sheet-trigger-close-note') // => 'close-note'
 * sheetIdOfTrigger('other') // => null
 * ```
 */
export function sheetIdOfTrigger(
  triggerId: string | undefined,
): SheetId | null {
  return SHEET_IDS.find((sheetId) => triggerIdOf(sheetId) === triggerId) ?? null
}

/**
 * Gives the id of the element of a row on the page, which the arrow keys move to and the initial focus names.
 *
 * @param sheetId - The sheet's id.
 * @param rowId - A choice's id, or {@link CANCEL_ROW_ID}.
 * @returns The element's id.
 *
 * @example
 * ```ts
 * rowDomId('close-note', 'save-draft') // => 'sheet-row-close-note-save-draft'
 * ```
 */
export function rowDomId(sheetId: SheetId, rowId: string): string {
  return `sheet-row-${sheetId}-${rowId}`
}

/**
 * Lists the ids of a sheet's rows in the order the arrow keys walk them: the choices from the top, then Cancel.
 *
 * The sheet's key handler hands the list to the shared list-key rule.
 *
 * @param sheet - The sheet.
 * @returns The rows' element ids.
 *
 * @example
 * ```ts
 * rowDomIdsOf(sheetById('close-note')) // => ['sheet-row-close-note-delete-draft', 'sheet-row-close-note-save-draft', 'sheet-row-close-note-cancel']
 * ```
 */
export function rowDomIdsOf(sheet: ActionSheet): readonly string[] {
  return [
    ...sheet.actions.map((action) => rowDomId(sheet.id, action.id)),
    rowDomId(sheet.id, CANCEL_ROW_ID),
  ]
}

/**
 * Says which row focus lands on when a sheet opens: the first choice that works and does no harm, so that Enter on
 * opening never destroys anything, and Cancel when every choice is off or destroys.
 *
 * The dialog's `initialFocus` calls it.
 *
 * @param sheet - The sheet.
 * @returns The element id of the row to focus.
 *
 * @example
 * ```ts
 * initialRowDomIdOf(sheetById('close-note')) // => 'sheet-row-close-note-save-draft'
 * initialRowDomIdOf(sheetById('more')) // => 'sheet-row-more-share-link'
 * ```
 */
export function initialRowDomIdOf(sheet: ActionSheet): string {
  const safeAction = sheet.actions.find(
    (action) => !action.isDestructive && action.disabledReason === null,
  )
  return rowDomId(sheet.id, safeAction?.id ?? CANCEL_ROW_ID)
}

/**
 * Gives the state a specimen starts in: the sheet of the unsaved note open, or nothing open with that opener as the
 * one focus would return to.
 *
 * The specimen calls it once, when it mounts.
 *
 * @param isOpen - Whether the specimen starts with its sheet open.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialSheetState(true).openSheet // => 'close-note'
 * ```
 */
export function initialSheetState(isOpen: boolean): ActionSheetState {
  return {
    openSheet: isOpen ? 'close-note' : null,
    lastSheet: 'close-note',
    message: SHEET_INITIAL_MESSAGE,
  }
}

/**
 * Works out the state after a press or a key.
 *
 * The specimen calls it for every action: raising a sheet, choosing a row that works (a row that is off does nothing),
 * and cancelling by the Cancel row, a press on the backdrop or Escape.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * sheetReducer(initialSheetState(true), { type: 'choose', actionId: 'save-draft' }).message // => 'Chose Save draft.'
 * ```
 */
export function sheetReducer(
  state: ActionSheetState,
  action: ActionSheetAction,
): ActionSheetState {
  // One branch for each kind of action
  switch (action.type) {
    case 'open':
      return { ...state, openSheet: action.sheetId, lastSheet: action.sheetId }
    case 'choose': {
      // A choice with no sheet open, or one that is off, does nothing
      if (state.openSheet === null) {
        return state
      }
      const chosen = sheetById(state.openSheet).actions.find(
        (candidate) => candidate.id === action.actionId,
      )
      // A choice no row has, or one that is off, does nothing
      if (chosen === undefined || chosen.disabledReason !== null) {
        return state
      }
      return {
        ...state,
        openSheet: null,
        message: `Chose ${chosen.label}.`,
      }
    }
    case 'cancel':
      // Cancelling with no sheet open does nothing
      if (state.openSheet === null) {
        return state
      }
      return {
        ...state,
        openSheet: null,
        message: CANCEL_LINES[action.via],
      }
  }
}
