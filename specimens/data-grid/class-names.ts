/**
 * The Tailwind classes of the data grid specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that the pointer, the keyboard or the grid's own state makes (`hover:`, `focus:`, `aria-selected:`,
 * `aria-[sort=…]:`, `aria-readonly:`) is written once, with a twin selector on a `data-` attribute (`data-[pinned=…]:`,
 * `data-sort`, `data-readonly`) that the pinned samples of the state key carry in its place. A Tailwind class has to appear
 * whole in a source file, so the twin sits beside the real selector in the same string; the end-to-end spec compares the
 * look of each sample with that of the real cell in the same state.
 */

/** The row of controls above the grid. */
export const TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow'

/**
 * The filter field: 40 px tall, and 44 px on a device with a touch screen. From the width of a small screen it is 432
 * px wide and takes no share of what the buttons leave, so that its width does not follow the width of the buttons'
 * words, which Linux draws a pixel wider than macOS (the still of the wide window differed by a pixel there); below
 * that it fills the row.
 */
export const FILTER_CLASS =
  'h-10 any-pointer-coarse:h-11 min-w-0 basis-full rounded-md border border-white/20 bg-neutral-900 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * A toolbar button that stays pressed while its setting is on (`aria-pressed`, `aria-expanded`), and dims, dashed, when it
 * cannot be pressed (`disabled`) or has nothing to do and stays on the Tab path (`aria-disabled`).
 */
export const TOGGLE_BUTTON_CLASS =
  'relative inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] disabled:cursor-default disabled:border-dashed disabled:text-neutral-400 disabled:hover:bg-white/5 disabled:active:bg-white/5 aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-neutral-400 aria-disabled:hover:bg-white/5 aria-disabled:active:brightness-100 aria-pressed:border-white/60 aria-pressed:bg-white/20 aria-pressed:hover:bg-white/25 aria-pressed:active:brightness-[0.82] aria-expanded:border-white/60 aria-expanded:bg-white/20 aria-expanded:hover:bg-white/25 aria-expanded:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The list of columns that can be hidden: a panel of rows, each a label of a check box. */
export const COLUMNS_PANEL_CLASS =
  'grid gap-1 rounded-lg border border-white/15 bg-neutral-900 p-2 sm:grid-cols-2 lg:grid-cols-4'

/** One row of that list: the whole row is the target of the press, 44 px tall. */
export const COLUMN_CHOICE_CLASS =
  'flex h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] has-disabled:cursor-default has-disabled:text-neutral-400 has-focus-visible:outline-2 has-focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/**
 * The scroller that is the grid: it scrolls inside itself, down and sideways, so that the page does not. Its corners are
 * square: a round corner clips the select-all box and the last handle, which stand in the corners, and takes pixels from
 * their 44 by 44 px targets. Its top scroll padding is the header's own inset (0), not the document's 64px: Chromium and
 * WebKit scroll a focused control out of a scroller's top padding, and the select-all box of the stuck header stands 1px
 * under the grid's top, so a Tab or a press on it took the scrolled rows back up (#959). The `!` is needed: the
 * document's rule stands outside Tailwind's layers.
 */
export const SCROLLER_CLASS =
  'relative h-[26rem] max-w-full touch-manipulation overflow-auto scroll-pt-0! border border-white/15 bg-neutral-950'

/**
 * The anchor of the fade at the scroller's right edge: a box of no size at the far end of the header, which sticks to the
 * scroller's right edge while the columns scroll under it, and to its top with the header, so that the fade stands inside
 * the scroll bar and over every row. It is a picture: it takes no press, and no screen reader reads it.
 */
export const EDGE_ANCHOR_CLASS =
  'pointer-events-none sticky right-0 z-40 ml-auto block size-0'

/**
 * The fade at the scroller's right edge while columns lie past it (`DESIGN.md`, "A scroll area shows that more lies beyond
 * its edge"): 40 px that go into the grid's ground, over the header and the rows, as tall as the scroller shows (the height
 * is inline). It is gone at the end of the grid, and eases in and out where motion is welcome.
 */
export const EDGE_FADE_CLASS =
  'pointer-events-none absolute top-0 right-0 w-10 bg-linear-to-l from-neutral-950 to-transparent opacity-0 data-shown:opacity-100 motion-safe:transition-opacity motion-safe:duration-150'

/** The header: it sticks to the top of the scroller while the rows scroll under it. */
export const HEADER_GROUP_CLASS =
  'sticky top-0 z-20 border-b border-white/20 bg-neutral-900'

/** A header cell: the press that sorts its column, with the focus drawn inside its edge. */
export const HEADER_CELL_CLASS =
  'flex h-11 shrink-0 cursor-pointer select-none items-center gap-1.5 border-r border-white/10 bg-neutral-900 px-3 text-xs font-semibold text-neutral-200 outline-0 hover:bg-neutral-800 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white aria-[sort=ascending]:text-white aria-[sort=descending]:text-white data-[pinned~=hover]:bg-neutral-800 data-[pinned~=focus]:outline-2 data-[pinned~=focus]:-outline-offset-2 data-[pinned~=focus]:outline-white data-[sort=ascending]:text-white data-[sort=descending]:text-white motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/** A cell, or a header, that scrolls with the rest: it holds its own handle and error mark. */
export const FLOWING_CLASS = 'relative'

/** A header that stays in place beside the left edge while the others scroll under it (its `left` is inline). */
export const PINNED_HEADER_CLASS = 'sticky z-30'

/** A cell of a record that stays in place beside the left edge while the others scroll under it (its `left` is inline). */
export const PINNED_CELL_CLASS = 'sticky z-10'

/** The header of a column that cannot be sorted (the selection column): no pointer that promises a sort. */
export const HEADER_PLAIN_CLASS = 'cursor-default'

/** The edge of the last pinned column: a brighter line shows that the rest scrolls under it. */
export const PINNED_EDGE_CLASS = 'border-r-2 border-r-white/40'

/**
 * The area of the grid under the header: as tall as all the rows, with each row placed in it. A focus that the browser
 * scrolls to (the Tab into the grid's current cell, a script's focus) brings a cell in 64px down, under the 45px header
 * and never behind it, as the document's 64px brought it before the grid's own top padding went to 0: the same room, so
 * a cell lands where it did.
 */
export const BODY_CLASS = 'relative [&_*]:scroll-mt-16'

/** Where a row of a record stands in the body: at its place from the top, from the left edge. */
export const ROW_PLACE_CLASS = 'absolute left-0'

/** One row of a record. Hover and selection change its surface, and the cells take the surface over (`bg-inherit`). */
export const ROW_CLASS =
  'flex h-11 border-b border-white/10 bg-neutral-950 text-sm text-neutral-100 hover:bg-neutral-800 active:brightness-[0.82] aria-selected:bg-neutral-700 aria-selected:hover:bg-neutral-600 data-[pinned~=hover]:bg-neutral-800 data-[pinned~=selected]:bg-neutral-700 motion-safe:transition-[background-color,color,filter] motion-safe:duration-150'

/**
 * One cell of a record. The focus is a white line drawn inside the cell's edge; a cell of a read-only column is grey.
 */
export const CELL_CLASS =
  'flex h-full shrink-0 items-center border-r border-white/10 bg-inherit outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white aria-readonly:text-neutral-400 data-[pinned~=focus]:outline-2 data-[pinned~=focus]:-outline-offset-2 data-[pinned~=focus]:outline-white data-readonly:text-neutral-400 data-invalid:outline-2 data-invalid:-outline-offset-2 data-invalid:outline-dashed data-invalid:outline-rose-400'

/** The room round a cell's words: a cell that is being edited has none, since its editor fills it. */
export const CELL_PADDING_CLASS = 'px-3'

/** A cell that leans its words to the end: numbers. */
export const CELL_END_CLASS = 'justify-end tabular-nums'

/** The words of a cell: one line, with an ellipsis where the column is too narrow. */
export const CELL_TEXT_CLASS = 'truncate'

/** The code column's words: monospaced, since a code is read letter by letter. */
export const CELL_CODE_CLASS = 'truncate font-mono text-xs'

/**
 * The editor of a cell: a field that fills the cell, with a white line round it. A value that is not allowed makes the
 * line rose and dashed (`data-invalid`), and the page says the reason in words.
 */
export const EDITOR_CLASS =
  'h-full w-full min-w-0 bg-neutral-900 px-3 text-sm text-neutral-50 outline-2 -outline-offset-2 outline-white data-invalid:outline-dashed data-invalid:outline-rose-400'

/** The editor of a cell that holds a check box: the cell's whole width is the target. */
export const EDITOR_BOX_CLASS =
  'relative flex h-full w-full items-center gap-2 bg-neutral-900 px-3 text-sm text-neutral-50 outline-2 -outline-offset-2 outline-white'

/** The mark beside a refused value: a word that stands in for the rose of the line, so that colour is never alone. */
export const ERROR_MARK_CLASS =
  'pointer-events-none absolute top-1 right-1.5 rounded-sm bg-rose-400 px-1 text-[13px] leading-4 font-bold text-neutral-950'

/** The drawn box of a check box: 20 px, filled and marked when checked or mixed. */
export const BOX_CLASS =
  'pointer-events-none grid size-5 shrink-0 place-items-center rounded-sm border border-white/50 bg-neutral-950 text-xs leading-none font-bold text-neutral-950 data-checked:border-white data-checked:bg-white data-mixed:border-white data-mixed:bg-white'

/**
 * The real check box of a row or of the header: invisible, and laid over the whole cell so that the cell is the target.
 * It reaches over the cell's right and bottom rule (a pixel each), so that it is the whole 48 by 44 px of the row and not
 * the 47 by 43 inside its rules. Its size is set, not left to its right and bottom edges: an input is a replaced element,
 * which WebKit keeps at its own 12 px when only the edges are set (Chromium stretches it), so the cell was no target
 * there. It never takes the focus (the cell does), so the grid keeps its one Tab stop.
 */
export const BOX_INPUT_CLASS =
  'absolute top-0 left-0 h-[calc(100%+1px)] w-[calc(100%+1px)] cursor-pointer opacity-0'

/** The handle at the right edge of a header: 44 px wide so that a finger takes it, with a thin line drawn in it. */
export const HANDLE_CLASS =
  'group/handle absolute inset-y-0 -right-[22px] z-10 flex w-11 cursor-col-resize touch-none justify-center'

/**
 * The handle of the last column: as wide, inside its header with its line at the grid's right edge, so that it adds no
 * room past the last column. Half of it past the edge made the grid 21px wider than its columns, and on a phone, where
 * the first column scrolls with the rest, Note stopped at the end with its first pixel under the pinned select box
 * (#783).
 */
export const HANDLE_AT_END_CLASS =
  'group/handle absolute inset-y-0 right-0 z-10 flex w-11 cursor-col-resize touch-none justify-end'

/** The line drawn in a handle: dim at rest, brighter under the pointer, white while it is dragged. */
export const HANDLE_LINE_CLASS =
  'pointer-events-none h-full w-0.5 bg-white/15 group-hover/handle:bg-white/60 group-data-resizing/handle:bg-white motion-safe:transition-colors motion-safe:duration-150'

/** A placeholder bar of a row that has not loaded. */
export const SKELETON_BAR_CLASS =
  'h-3 rounded-full bg-white/10 motion-safe:animate-pulse'

/** The body of an empty grid: a sentence in the room the rows would have. */
export const EMPTY_BODY_CLASS =
  'sticky left-0 grid h-44 w-full place-items-center px-4 text-center text-sm text-neutral-300'

/** The status panel above the grid. */
export const STATUS_PANEL_CLASS =
  'min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20'

/** The sentence of the status panel when it says a value was refused: rose, and still a sentence. */
export const STATUS_ERROR_CLASS = 'text-rose-300'

/** The key under the grid that lists the keys. */
export const KEY_LIST_CLASS =
  'grid gap-x-6 gap-y-1 text-sm text-neutral-200 sm:grid-cols-2'

/** The look of a key's name in that list. */
export const KEYCAP_CLASS =
  'rounded border border-white/25 bg-neutral-900 px-1.5 py-0.5 font-mono text-xs text-neutral-50'
