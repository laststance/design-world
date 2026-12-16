/**
 * The Tailwind classes of the bulk action bar specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on a real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

/** The table of parcels: it takes the width of the page and never more. */
export const TABLE_CLASS = 'w-full border-collapse text-left text-sm'

/** A cell of the header row. */
export const HEAD_CELL_CLASS =
  'border-b border-white/10 px-2 py-2 text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** A row: 64 px tall at least, so that a finger has a target. A ticked row (`data-selected`) is lighter. */
export const ROW_CLASS =
  'h-16 border-b border-white/10 data-selected:bg-white/10 motion-safe:transition-colors motion-safe:duration-150'

/** A cell of a body row. */
export const CELL_CLASS = 'px-2 py-2 align-middle'

/** The cell of a check box: 56 px wide, so that the check box has room for a 48 px target. */
export const CHECK_CELL_CLASS = 'w-14 px-2 py-2 text-center align-middle'

/** The words under a parcel's name. */
export const CONTENT_CLASS = 'block text-neutral-300'

/**
 * A check box: 20 px, with a stretched `::after` that makes its target 48 px. It is white and holds a mark when it is
 * ticked or mixed, and a white outline stands off it while the keyboard is on it. It stands on the middle of its line, not
 * on the baseline of the mark it holds: the mark that a tick brings lowered the box 1.5px under the pointer (#657).
 */
export const CHECKBOX_CLASS =
  'relative inline-flex size-5 shrink-0 scroll-mb-44 cursor-pointer align-middle items-center justify-center rounded border border-white/50 bg-neutral-900 text-neutral-950 after:absolute after:-inset-3.5 after:content-[""] hover:border-white active:brightness-[0.82] data-checked:border-white data-checked:bg-white data-checked:hover:bg-neutral-100 data-checked:active:bg-neutral-300 data-indeterminate:border-white data-indeterminate:bg-white data-indeterminate:hover:bg-neutral-100 data-indeterminate:active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of a check box in the states of the key. */
export const PINNED_CHECKBOX_CLASS = {
  rest: 'border-white/50 bg-neutral-900',
  hover: 'border-white bg-neutral-900',
  focus:
    'border-white/50 bg-neutral-900 outline-2 outline-offset-2 outline-white',
  checked: 'border-white bg-white',
} as const

/** The face of a check box in the state key. */
export const SAMPLE_CHECKBOX_CLASS =
  'inline-flex size-5 shrink-0 items-center justify-center rounded border text-neutral-950'

/** The mark in a check box: a drawn tick, or a drawn dash for a mixed selection. */
export const MARK_CLASS = 'inline-flex items-center justify-center'

/** A parcel's status: a word, never a colour alone. */
export const STATUS_CLASS = 'text-neutral-100'

/**
 * A control of the list that is not a check box: the row's Details, the Reset button. It is the site's quiet button
 * (40 px with a mouse, 44 on a touch screen, with its hover, its press and the ease between them) and a disabled one is dim.
 */
export const LIST_BUTTON_CLASS = `${QUIET_BUTTON_CLASS} disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-transparent disabled:text-neutral-400`

/** The face of a row's Details button while it is off, for the state key. */
export const SAMPLE_QUIET_OFF_CLASS =
  'inline-flex h-10 shrink-0 items-center justify-center rounded-md border border-white/10 px-3 text-sm font-medium text-neutral-400'

/**
 * The bar of the parcel list and of the floating bar: it floats at the bottom centre of the window, over the end of the
 * page, which keeps room for it, with each part at the foot of its row (`items-end`). The bar stands on the window's
 * foot and grows upward, so a row that grows (a question whose note takes a second line) moves no control: the answers
 * stand where the actions stood and the cross where it stood (#1079, #1111). It rises in and fades in (`starting:`), and
 * sinks out and fades out while it leaves (`data-leaving`, which {@link useBarExit} sets), both over the same 150 ms and
 * only when motion is allowed. Its corner (15 px) is its actions' (6 px) plus the 9 px between their edges, so that the
 * two are concentric.
 */
export const BAR_CLASS =
  'fixed inset-x-0 bottom-4 z-10 mx-auto flex w-[min(36rem,calc(100vw-1.5rem))] flex-wrap items-end gap-2 rounded-[15px] border border-white/20 bg-neutral-800 p-2 pl-4 shadow-[0_16px_48px_rgb(0_0_0/0.6)] motion-safe:transition-[opacity,translate] motion-safe:duration-150 starting:translate-y-2 starting:opacity-0 data-leaving:translate-y-2 data-leaving:opacity-0'

/**
 * The floating bar's words, the count or Delete's question over its note, in a block of a control's height (40 px, 44
 * on a touch screen) whose words stand at its middle. Below 30rem, where the count, the two actions and the cross do
 * not fit one row, the words and the cross take the first row ({@link FLOATING_BAR_CROSS_CLASS}) and the actions the
 * second ({@link FLOATING_BAR_ACTIONS_CLASS}): the cross had dropped to a row of its own there (#1079). From 30rem the
 * block grows from nothing into the room the cells and the cross leave (`basis-0 grow`), so that the note takes a
 * second line inside it and the bar grows upward: sized by the note's whole width, the words put the cells on a second
 * row from 30rem to about 540 px, where a second press where Delete stood answered nothing and the cross moved.
 */
export const FLOATING_BAR_WORDS_CLASS =
  'mr-auto flex min-h-10 min-w-0 flex-col justify-center any-pointer-coarse:min-h-11 max-[30rem]:-order-2 max-[30rem]:basis-[calc(100%-3.25rem)] min-[30rem]:basis-0 min-[30rem]:grow'

/** The sentence under Delete's question in the words of a bar, the floating bar's or the parcel list's: what the delete will do. */
export const BAR_QUESTION_NOTE_CLASS = 'text-xs text-neutral-300'

/**
 * The floating bar's two cells of actions ({@link PAIRED_CELL_CLASS}): parts of the bar's own row from 30rem, and
 * below it a second row that they share as two equal halves, so that Cancel takes Delete's half while Delete asks.
 */
export const FLOATING_BAR_ACTIONS_CLASS =
  'contents max-[30rem]:grid max-[30rem]:basis-full max-[30rem]:grid-cols-2 max-[30rem]:gap-2'

/**
 * A cell where an action and the answer that takes its place while Delete asks share one grid area: Copy to… (Move in
 * the parcel list) with the Delete that confirms, and Delete with Cancel. The cell is as wide as the wider of its two,
 * each fills it, and the one not shown is `invisible`, so that it keeps its room and takes no focus and no press.
 * "Cancel" is narrower than "Delete 3 packs": drawn as wide as its words, it left the left part of where Delete stood
 * to "Delete 3", and a second press there deleted the packs, in the floating bar (#1079) and in the toolbar swap, the
 * smart select and the sticky header (#1104); the parcel list and the inspector drew their answers after the question's
 * words, where a second press where Delete stood answered nothing or confirmed (#1111). The inspector's heading pairs
 * its lines with the question's the same way.
 */
export const PAIRED_CELL_CLASS = 'grid *:col-start-1 *:row-start-1'

/** The floating bar's cross: at the end of the bar's one row, and below 30rem at the end of its first. */
export const FLOATING_BAR_CROSS_CLASS = 'max-[30rem]:-order-1'

/**
 * The floating bar's list as the place the focus goes back to when the bar leaves: no Tab stop, with the site's ring.
 */
export const LIST_FOCUS_CLASS =
  'rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The count in the bar. */
export const COUNT_CLASS =
  'mr-auto text-sm font-semibold text-neutral-50 tabular-nums'

/**
 * The shared shape and interaction states of a bar action (40 px tall, 44 on a touch screen), without its resting
 * border colour so that {@link ACTION_CLASS} and {@link DANGER_ACTION_CLASS} each carry one border colour only.
 */
const ACTION_BASE_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 shrink-0 cursor-pointer items-center justify-center rounded-md border bg-white/5 px-3 text-sm font-medium text-neutral-50 hover:bg-white/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-white/20 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/**
 * An action of the bar: 40 px tall, 44 on a touch screen. An action that is off (`aria-disabled`) stays where the
 * keyboard can reach it and says why in words beside it.
 */
export const ACTION_CLASS = `${ACTION_BASE_CLASS} border-white/20`

/** The Delete action of the bar, with a rose border and no second border colour utility on the element. */
export const DANGER_ACTION_CLASS = `${ACTION_BASE_CLASS} border-rose-400/60`

/**
 * What the parcel list's bar adds on a phone (below 30rem), where its count and its four actions do not fit one line:
 * the count takes the first line alone, and the four actions share the second, growing to fill it with 8px on each side
 * of their words. Wrapped where it fell, the bar left Clear alone on a second line under Archive, Move and Delete, or
 * Delete and Clear under the rest in the phone's stage (#580). Move and Delete grow as the cells they share with their
 * answers ({@link PARCEL_CELL_CLASS}).
 */
const PHONE_BAR_ACTION_CLASS = 'max-[30rem]:grow max-[30rem]:px-2'

/**
 * The words of the parcel list's bar, the count or Delete's question over its note: on a phone alone on the bar's first
 * line ({@link PHONE_BAR_ACTION_CLASS}), and from 30rem in the room the actions leave, in a block of a control's height
 * (40 px, 44 on a touch screen) whose words stand at its middle, so that a note that takes a second line grows the bar
 * upward and moves no action (#1111).
 */
export const PARCEL_WORDS_CLASS =
  'flex min-w-0 flex-col justify-center max-[30rem]:basis-full min-[30rem]:min-h-10 min-[30rem]:basis-0 min-[30rem]:grow min-[30rem]:any-pointer-coarse:min-h-11'

/** Archive and Clear in the parcel list's bar: {@link ACTION_CLASS}, sharing the bar's second line on a phone. */
export const PARCEL_ACTION_CLASS = `${ACTION_CLASS} ${PHONE_BAR_ACTION_CLASS}`

/**
 * A cell of the parcel list's bar where an action and its answer share one place ({@link PAIRED_CELL_CLASS}): Move with
 * the Delete that confirms, and Delete with Cancel. It grows on a phone as Archive and Clear do.
 */
export const PARCEL_CELL_CLASS = `${PAIRED_CELL_CLASS} max-[30rem]:grow`

/** Move or Cancel in a cell of the parcel list's bar: {@link ACTION_CLASS}, with 8px on each side of its words on a phone. */
export const PARCEL_CELL_ACTION_CLASS = `${ACTION_CLASS} max-[30rem]:px-2`

/** Delete, or the Delete that confirms, in a cell of the parcel list's bar: {@link DANGER_ACTION_CLASS}, with 8px on each side of its words on a phone. */
export const PARCEL_CELL_DANGER_ACTION_CLASS = `${DANGER_ACTION_CLASS} max-[30rem]:px-2`

/** The pinned look of an action in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_ACTION_CLASS = {
  rest: 'border-white/20 bg-white/5 text-neutral-50',
  danger: 'border-rose-400/60 bg-white/5 text-neutral-50',
  hover: 'border-white/20 bg-white/15 text-neutral-50',
  focus:
    'border-white/20 bg-white/5 text-neutral-50 outline-2 outline-offset-2 outline-white',
  press: 'border-white/20 bg-white/25 text-neutral-50',
  off: 'border-dashed border-white/20 bg-transparent text-neutral-400',
} as const

/** The face of an action in the state key. */
export const SAMPLE_ACTION_CLASS =
  'inline-flex h-10 shrink-0 items-center justify-center rounded-md border px-3 text-sm font-medium'

/** A sentence on a line of its own in a bar: why Move is off in the parcel list's bar, or a note in a sample of a key. */
export const BAR_NOTE_CLASS = 'basis-full text-xs text-neutral-300'

/** The sentence above the table that says what the last move did. */
export const MESSAGE_CLASS = 'min-h-5 text-sm text-neutral-300 tabular-nums'

/** A sample bar in the state key: the bar's look in flow, not floating. */
export const SAMPLE_BAR_CLASS =
  'flex flex-wrap items-center gap-2 rounded-[15px] border border-white/20 bg-neutral-800 p-2 pl-4'

/** The words that stand where the list is empty. */
export const EMPTY_CLASS =
  'grid min-h-24 place-items-center rounded-lg border border-dashed border-white/25 px-3 text-center text-sm text-neutral-300'

/**
 * The panel of the inspector held still in a sample of the state key: the live panel's box less the
 * sheet behaviour it takes below 768 px, since a sample stands in its own cell.
 */
export const SAMPLE_PANEL_CLASS =
  'flex flex-col gap-2 rounded-lg border border-white/10 bg-neutral-900 p-3 md:gap-3'

/** The cross of a member row in a sample panel: the live remove button's box, less its hit area and its pointer looks. */
export const SAMPLE_REMOVE_CLASS =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded text-neutral-200'
