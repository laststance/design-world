/**
 * The Tailwind classes of the tree grid specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that an attribute holds (`aria-selected`, `aria-disabled`, `aria-expanded`) is written once: the row carries the
 * attribute. A look that only the pointer or the keyboard makes (`hover:`, `focus-visible:`) is written twice, once
 * behind its own selector on the real row and once pinned as plain classes on the sample of the state key.
 */

/**
 * The columns every row shares: the task takes what is left, the owner and the due date a fixed width each. On a phone
 * (a stage of 342 px leaves the grid 276) they are 3rem each, set in `text-xs`, so that the task has 180 px: the
 * deepest name of the eight rows ("Design the page", 106 px, under a level's indent of 0.75rem and a 44 px chevron)
 * needs 174 and stands on one line.
 */
const COLUMNS_CLASS =
  'grid grid-cols-[minmax(0,1fr)_3rem_3rem] sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem]'

/** The box of the grid: a bordered table that holds the three columns at every width, with no sideways scroll. */
export const GRID_CLASS =
  'overflow-hidden rounded-lg border border-white/15 bg-neutral-950'

/** The row of column names, which is no stop of the keyboard. */
export const HEADER_ROW_CLASS = `${COLUMNS_CLASS} border-b border-white/15 bg-white/5 text-xs font-medium tracking-wide text-neutral-400`

/** A column name. */
export const HEADER_CELL_CLASS = 'px-1 sm:px-3 py-2'

/**
 * A row of the body: 44 px tall at least, a line under it, a lighter surface under the pointer, a white bar and a
 * lighter surface when chosen, dim text when archived, and an inset outline when the row itself has the keyboard.
 */
export const ROW_CLASS = `${COLUMNS_CLASS} min-h-11 items-center border-b border-white/10 text-sm text-neutral-100 outline-0 last:border-b-0 hover:bg-white/5 active:brightness-[0.82] aria-selected:bg-white/10 aria-selected:hover:bg-white/15 aria-selected:shadow-[inset_3px_0_0_0_#ffffff] aria-disabled:text-neutral-500 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150`

/** A cell of a row: tall enough for a finger, with an inset outline when the cell has the keyboard. */
export const CELL_CLASS =
  'flex min-h-11 min-w-0 items-center whitespace-nowrap px-1 sm:px-3 py-1.5 text-xs sm:text-sm outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'

/** The first cell: the chevron, the name and the badge side by side, and less padding on the left for the chevron. */
export const TITLE_CELL_CLASS =
  'flex min-h-11 min-w-0 items-center gap-1 ps-1 pe-1 sm:pe-2 outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'

/**
 * How far the first cell is pushed in for each level of depth: whole class names, one for each level the tasks reach.
 * A level steps in 0.75rem on a phone, where the name has no room to spare, and 1.25rem from 640 px.
 */
export const LEVEL_INDENT_CLASS: Readonly<Record<number, string>> = {
  1: 'ms-0',
  2: 'ms-3 sm:ms-5',
  3: 'ms-6 sm:ms-10',
}

/** The chevron button: 40 px with a mouse, 44 px on a touch screen, the size of the space a leaf row keeps so that the names line up. */
export const CHEVRON_BOX_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 shrink-0 items-center justify-center'

/** The chevron button's look: a quiet round surface under the pointer and a white outline for the keyboard. */
export const CHEVRON_BUTTON_CLASS = `${CHEVRON_BOX_CLASS} rounded-full text-neutral-300 hover:bg-white/10 hover:text-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white`

/** The chevron's look: it turns a quarter when its row opens. */
export const CHEVRON_ICON_CLASS =
  'size-3.5 motion-safe:transition-transform motion-safe:duration-150'

/** The chevron of a row that is closed: it points to the right. */
export const CHEVRON_CLOSED_CLASS = '-rotate-90'

/** The chevron of a row that is open: it points down. */
export const CHEVRON_OPEN_CLASS = 'rotate-0'

/**
 * The words "Archived" with a task that is archived, so that colour is not the only sign: under the name on a phone, where
 * the name has little room, and beside it from 640 px.
 */
export const BADGE_CLASS =
  'ms-0 sm:ms-2 shrink-0 rounded-full border border-white/20 px-2 py-0.5 text-xs text-neutral-400'

/**
 * The shape of a row as the state key holds it still: the task and the due column, which is as wide as the live grid's
 * (3rem on a phone, 4.5rem from 640 px), so that the date has the room it has in the page. The sample's date cell is the
 * live grid's own ({@link CELL_CLASS}), which keeps its words on one line (the review of round 3, `pr265-mi-101`,
 * `pr265-wd-101`: a cell that wrapped broke "Mar 5" over two lines at every width).
 */
export const PINNED_ROW_SHAPE_CLASS =
  'grid grid-cols-[minmax(0,1fr)_3rem] sm:grid-cols-[minmax(0,1fr)_4.5rem] min-h-11 items-center border-b border-white/10 text-sm'

/** The pinned looks of a row, one for each state of the key. */
export const PINNED_ROW_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/5 text-neutral-100',
  focus: 'text-neutral-100 outline-2 -outline-offset-2 outline-white',
  selected: 'bg-white/10 text-neutral-100 shadow-[inset_3px_0_0_0_#ffffff]',
  disabled: 'text-neutral-500',
} as const

/** The pinned look of one cell that has the keyboard. */
export const PINNED_CELL_FOCUS_CLASS =
  'outline-2 -outline-offset-2 outline-white'
