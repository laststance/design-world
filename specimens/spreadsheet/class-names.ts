/**
 * The Tailwind classes of the spreadsheet specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The cell is drawn in layers so that the states of a cell never fight over one property: the surface of the cell
 * itself says error and paste (`bg-red-950`, `bg-emerald-950`), a tint laid over it by `::before` says hover and
 * selection, an inset ring says the active cell, and the outline says the keyboard is there. Each state is written
 * twice on purpose, once behind the state's own selector on a real cell and once pinned as plain classes on the sample
 * of the state key (a Tailwind class has to appear whole in a source file, so the two cannot be built from one string);
 * the end-to-end spec compares the paint of each sample with that of a real cell in the same state.
 */

/** The strip that holds the grid: it scrolls sideways where the six columns do not fit (a phone). */
export const SHEET_SCROLLER_CLASS =
  'scroll-pl-14 overflow-x-auto rounded-lg border border-white/10 bg-neutral-950 data-range-mode:touch-none'

/**
 * The hidden text field that the clipboard keys hand the focus to, so that every browser fires its copy, cut and paste
 * events: a pixel at the corner of the window, out of reach of a pointer, which a reader never sees or tabs to.
 */
export const CLIPBOARD_PROXY_CLASS =
  'pointer-events-none fixed top-0 left-0 size-px resize-none overflow-hidden border-0 p-0 opacity-0'

/** The grid itself: wide enough for the row numbers and six columns of at least 96 px, and as wide as the strip beyond that. */
export const GRID_CLASS = 'min-w-[39rem]'

/** One row of the grid: the row number, then six cells, on one shared set of columns. */
export const ROW_CLASS = 'grid grid-cols-[3rem_repeat(6,minmax(6rem,1fr))]'

/**
 * A header cell (a column letter, a row number or the corner): quiet, never focusable, and lit while its line is
 * selected. Pressing one selects its line, as in a spreadsheet; the keyboard does it with Control and Space or Shift and
 * Space.
 */
export const HEADER_CLASS =
  'flex h-9 cursor-pointer items-center justify-center border-r border-b border-white/10 bg-neutral-900 text-xs font-medium text-neutral-300 select-none any-pointer-coarse:h-11 hover:bg-neutral-800 active:brightness-[0.82] data-selected:bg-neutral-800 data-selected:text-neutral-50 data-selected:hover:bg-neutral-700 motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/** The row numbers and the corner stay in view while the columns scroll sideways. */
export const STICKY_HEADER_CLASS = 'sticky left-0 z-10'

/**
 * A cell. Rest is the base; hover and selection lay a tint over it, the active cell has an inset ring (and no tint),
 * the keyboard adds a white outline along its inside edge, and the states a cell can be in each give it a look of its
 * own: a number sits at the right, an error is red with its code, a pasted cell is green, a copied one has dashed
 * edges and a recalculated one has a dotted underline. A cell is 36 px tall, and 44 px on a device with a touch screen.
 */
export const CELL_CLASS =
  "relative flex h-9 min-w-0 items-center gap-1 overflow-hidden border-r border-b border-white/10 bg-neutral-950 px-2 text-sm text-neutral-100 select-none any-pointer-coarse:h-11 before:pointer-events-none before:absolute before:inset-0 hover:before:bg-white/5 active:before:bg-transparent active:inset-ring-0 active:bg-neutral-950 active:brightness-[0.65] aria-selected:before:bg-white/10 aria-selected:hover:before:bg-white/15 aria-selected:hover:active:before:bg-transparent data-active:inset-ring-1 data-active:inset-ring-white/60 data-active:active:inset-ring-0 data-active:before:bg-transparent data-active:hover:before:bg-white/5 data-active:hover:active:before:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-[kind=number]:justify-end data-[kind=number]:tabular-nums data-error:bg-red-950 data-error:text-red-200 data-pasted:bg-emerald-950 data-copied:border-dashed data-copied:border-white/70 data-recalculated:underline data-recalculated:decoration-dotted data-recalculated:decoration-white/70 data-recalculated:underline-offset-4 data-formula:after:pointer-events-none data-formula:after:absolute data-formula:after:top-0.5 data-formula:after:left-1 data-formula:after:text-[13px] data-formula:after:leading-none data-formula:after:font-medium data-formula:after:text-neutral-400 data-formula:after:content-['fx'] motion-safe:transition-[background-color,color,filter] motion-safe:duration-150"

/** The text of a cell: it may be shortened with an ellipsis, never wrapped. */
export const CELL_TEXT_CLASS = 'min-w-0 truncate'

/** The editor that fills a cell while it is edited: it takes the cell's place and keeps its edges. */
export const CELL_EDITOR_CLASS =
  'absolute inset-0 z-10 h-full w-full min-w-0 bg-neutral-900 px-2 text-sm text-neutral-50 outline-2 -outline-offset-2 outline-white select-text'

/** The row that holds the name box and the formula bar. */
export const FORMULA_ROW_CLASS = 'flex items-center gap-2'

/** The name box: the address of the selection, which can also be typed into to go to a cell or a block. */
export const NAME_BOX_CLASS =
  'h-10 w-28 shrink-0 rounded-md border border-white/15 bg-neutral-900 px-2 text-center text-sm font-medium text-neutral-50 any-pointer-coarse:h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The formula bar: it shows what the active cell holds, formula included, and takes typing into that cell. */
export const FORMULA_BAR_CLASS =
  'h-10 min-w-0 flex-1 rounded-md border border-white/15 bg-neutral-900 px-2 text-sm text-neutral-50 any-pointer-coarse:h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-editing:border-white data-editing:bg-neutral-800'

/** The `fx` before the formula bar, a label for the eye only. */
export const FORMULA_LABEL_CLASS = 'text-sm font-medium text-neutral-300'

/** The row of buttons above the grid. */
export const TOOLBAR_CLASS = 'flex flex-wrap items-center gap-2'

/** The Select range button while it is on: a white surface and dark text, and the word On beside its name. */
export const RANGE_BUTTON_ON_CLASS =
  'data-pressed:border-white data-pressed:bg-neutral-100 data-pressed:text-neutral-950 data-pressed:hover:bg-neutral-200'

/** The pinned look of each state on its sample: the plain classes the real cell's selectors apply. */
export const PINNED_CELL_CLASS = {
  idle: 'bg-neutral-950',
  formula:
    "bg-neutral-950 after:pointer-events-none after:absolute after:top-0.5 after:left-1 after:text-[13px] after:leading-none after:font-medium after:text-neutral-400 after:content-['fx']",
  hover: 'bg-neutral-950 before:bg-white/5',
  focus:
    'bg-neutral-950 inset-ring-1 inset-ring-white/60 outline-2 -outline-offset-2 outline-white',
  selectedCell: 'bg-neutral-950 inset-ring-1 inset-ring-white/60',
  selectedRange: 'bg-neutral-950 before:bg-white/10',
  error: 'bg-red-950 text-red-200',
  pasted: 'bg-emerald-950 before:bg-white/10',
  copied: 'bg-neutral-950 border-dashed border-white/70',
  recalculated:
    'bg-neutral-950 underline decoration-dotted decoration-white/70 underline-offset-4',
} as const

/**
 * A sample of a cell on the key: the base of {@link CELL_CLASS} without its paint, which each pinned state of
 * {@link PINNED_CELL_CLASS} gives whole, so that no two classes of the same property fight over the sample.
 */
export const SAMPLE_CELL_BASE_CLASS =
  'relative flex h-11 w-full min-w-0 items-center justify-end gap-1 overflow-hidden border-r border-b border-white/10 px-2 text-sm text-neutral-100 tabular-nums before:pointer-events-none before:absolute before:inset-0'

/** The editor sample: the editor as it stands in a cell, with the caret mark of what is being typed. */
export const SAMPLE_EDITOR_CLASS =
  'flex h-11 w-full items-center bg-neutral-900 px-2 text-sm text-neutral-50 outline-2 -outline-offset-2 outline-white'
