/**
 * The Tailwind classes of the data table specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A state that a real control reaches with the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is
 * written twice on purpose: once behind its own selector on the real control, and once pinned as plain classes on the
 * sample of the state key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one
 * string; the end-to-end spec compares the colours of each sample with those of the real control in the same state.
 * A state that the table holds in an attribute (`data-selected`, `data-locked`, `aria-sort`) is written once: the
 * sample carries the same attribute and takes the same classes.
 */

/** A control's keyboard focus: a white outline that stands off its edge, on every control of the table. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The same outline, pinned on the sample of the focus state. */
export const PINNED_FOCUS_CLASS = 'outline-2 outline-offset-2 outline-white'

/** The place of the table and its controls: a column of blocks with room between them. */
export const TABLE_STACK_CLASS = 'flex flex-col gap-4'

/** The row of the search box, the status chips and the load controls: it wraps where the screen is narrow. */
export const TOOLBAR_CLASS = 'flex flex-wrap items-end gap-x-4 gap-y-3'

/** The label of a control of the toolbar: a small line of words above or beside it. */
export const TOOLBAR_LABEL_CLASS = 'text-sm font-medium text-neutral-200'

/** The search box: 40 px tall, 44 px on a device with a touch screen. */
export const SEARCH_INPUT_CLASS = `h-10 any-pointer-coarse:h-11 w-full min-w-0 rounded-md border border-white/15 bg-neutral-900 px-3 text-sm text-neutral-100 placeholder:text-neutral-400 hover:border-white/30 ${FOCUS_RING_CLASS}`

/** The wrapper of the search box, which takes the room the chips leave. */
export const SEARCH_FIELD_CLASS = 'flex min-w-48 flex-1 flex-col gap-1'

/** The row of the status chips. */
export const CHIP_ROW_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 flex-wrap items-center gap-2'

/**
 * A status chip: a pill that is on while its status is chosen. A chip that is on keeps its look under the pointer,
 * so its `data-pressed` pairs with `hover:` and `active:`.
 */
export const CHIP_CLASS = `inline-flex h-10 any-pointer-coarse:h-11 any-pointer-coarse:min-w-11 items-center justify-center rounded-full border border-white/15 px-3 text-sm font-medium text-neutral-200 hover:bg-white/10 active:brightness-[0.82] data-pressed:border-white data-pressed:bg-white data-pressed:text-neutral-950 data-pressed:hover:bg-neutral-100 data-pressed:active:bg-neutral-300 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** A quiet button of the table: Reload, Publish, Clear, Clear filters, Try again. */
export const BUTTON_CLASS = `inline-flex h-10 any-pointer-coarse:h-11 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-pressed:border-white aria-pressed:bg-white/15 aria-pressed:hover:bg-white/20 aria-pressed:active:brightness-[0.82] ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The line that says how many files show and how they are sorted. */
export const SUMMARY_CLASS = 'text-sm text-neutral-200 tabular-nums'

/**
 * The slot of the bulk actions: it keeps its height with or without a selection, so that the table never shifts. Its
 * height is the bar's: a button of 40px (44px for a finger), the bar's 4px above and below, and its border; a slot of
 * 44px grew 6 to 10px when the bar came, under the row check box just pressed (#657).
 */
export const BULK_SLOT_CLASS =
  'flex min-h-[calc(2.5rem+0.5rem+2px)] any-pointer-coarse:min-h-[calc(2.75rem+0.5rem+2px)] flex-wrap items-center gap-3'

/** The bar of the bulk actions that stands in the slot while rows are selected. */
export const BULK_BAR_CLASS =
  'flex flex-wrap items-center gap-3 rounded-lg border border-white/30 bg-white/10 px-3 py-1'

/**
 * The region that holds the table: a focusable region with a name, which scrolls sideways where the table does not fit
 * (a phone) and leaves the page itself still. It is a container, so that {@link TABLE_CLASS} can ask how wide the
 * region is and keep room under the last row only where a sideways scroll bar can stand.
 */
export const REGION_CLASS = `@container overflow-x-auto rounded-xl border border-white/10 bg-neutral-900/50 ${FOCUS_RING_CLASS}`

/**
 * The table: columns that keep their width as rows come and go, and no narrower than a phone's width can hold (40 rem).
 * In a region narrower than that, which scrolls sideways, it keeps 16 px of room under the last row: WebKit paints the
 * sideways scroll bar over the bottom edge of what the region holds, and the bar took the press on the lower part of the
 * last row's check box (a target of 44 by 26 px on a phone). In a region as wide as the table there is no bar and no
 * room. The two 40 rem are one number: the table's own minimum width is where the bar begins.
 */
export const TABLE_CLASS =
  'w-full min-w-[40rem] table-fixed border-collapse text-left text-sm @max-[40rem]:mb-4'

/** The caption of the table, a line of words that says what the table lists and how to sort it. */
export const CAPTION_CLASS = 'px-3 py-2 text-left text-sm text-neutral-300'

/** A header cell. `aria-sort` is on the cell, so that its look and its announcement are one fact. */
export const HEADER_CELL_CLASS =
  'h-11 border-y border-white/10 px-3 text-sm font-semibold text-neutral-300 aria-[sort=ascending]:text-neutral-50 aria-[sort=descending]:text-neutral-50'

/** The header cell of the checkbox column: 56 px wide, with the room round the checkbox kept to the checkbox's hit area. */
export const CHECK_HEADER_CELL_CLASS =
  'h-11 w-14 border-y border-l-2 border-white/10 border-l-transparent px-1 text-sm font-semibold text-neutral-300'

/** The widths of the other columns, in the order of the table. */
export const COLUMN_WIDTH_CLASS = {
  name: 'w-[30%]',
  kind: 'w-[16%]',
  status: 'w-[17%]',
  size: 'w-[14%]',
  modified: 'w-[23%]',
} as const

/**
 * The button on a sortable header: the column's name and its arrow. Hover and press answer a pointer, the outline
 * answers the keyboard, and a sorted column keeps a brighter face and underline so that it reads without colour.
 */
export const SORT_BUTTON_CLASS = `-mx-2 inline-flex h-10 any-pointer-coarse:h-11 w-[calc(100%+1rem)] items-center rounded-md px-2 text-left font-semibold hover:bg-white/10 active:bg-white/5 data-[sort=ascending]:underline data-[sort=descending]:underline underline-offset-4 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The same button with its press pinned, on the sample of the press state. */
export const PINNED_SORT_PRESS_CLASS = 'bg-white/5'

/**
 * The arrow of a sort button: a fixed box of 16 px that stands in the line of the words, after a gap of 6 px, so that
 * the name never moves when the arrow changes and the arrow's place never depends on how wide a machine draws letters.
 */
export const SORT_ARROW_CLASS =
  'ml-1.5 inline size-4 align-[-0.25em] text-neutral-400'

/** The words of a sort button with their arrow: one line, which never wraps. */
export const SORT_LABEL_CLASS = 'whitespace-nowrap'

/** A cell of the table body. */
export const CELL_CLASS =
  'h-12 px-3 text-neutral-200 group-data-locked:text-neutral-400'

/** A cell whose digits stand at the right edge. */
export const NUMBER_CELL_CLASS = 'tabular-nums text-right'

/** The cell that holds a row's checkbox, with the bar a selected row shows at its left edge. */
export const CHECK_CELL_CLASS =
  'h-12 w-14 border-l-2 border-transparent px-1 group-data-selected:border-white'

/**
 * A body row. Hover lightens it, a selected row has a stronger face, and a locked row dims its words and keeps its look
 * under the pointer, which is where a pointer rests after a click.
 */
export const ROW_CLASS =
  'group border-b border-white/5 last:border-b-0 hover:bg-neutral-800 data-selected:bg-white/15 data-selected:hover:bg-white/20 data-locked:hover:bg-transparent motion-safe:transition-colors motion-safe:duration-150'

/** The words of a row's name: brighter than the other cells, and dimmed with the rest of a locked row. */
export const ROW_NAME_CLASS =
  'font-medium text-neutral-50 group-data-locked:text-neutral-300'

/** A row's header cell, which holds the file's name. */
export const ROW_HEADER_CELL_CLASS = `h-12 px-3 text-left ${ROW_NAME_CLASS}`

/** The word that says a row is locked: in words, not by colour alone. */
export const LOCKED_WORD_CLASS = 'ml-2 text-xs font-medium text-neutral-300'

/**
 * The checkbox's own box: 20 px with its tick or its dash. It is drawn from `data-state`, which the table sets from
 * the selection, so that the sample of a state carries the same attribute and draws the same box. It answers a mouse that is on its hit area
 * ({@link CHECKBOX_HIT_CLASS}): a light edge and a soft halo under the pointer, which a box that is already white keeps,
 * a shade darker while pressed, eased over 150ms where motion is welcome; a disabled box answers nothing.
 */
export const CHECKBOX_BOX_CLASS =
  'grid size-5 place-items-center rounded border border-white/50 bg-transparent text-neutral-950 data-[state=checked]:border-white data-[state=checked]:bg-white data-[state=indeterminate]:border-white data-[state=indeterminate]:bg-white data-[state=disabled]:border-dashed data-[state=disabled]:border-white/25 group-focus-visible/checkbox:outline-2 group-focus-visible/checkbox:outline-offset-2 group-focus-visible/checkbox:outline-white group-hover/checkbox:border-white group-hover/checkbox:shadow-[0_0_0_3px_rgb(255_255_255/0.2)] group-active/checkbox:brightness-[0.82] data-[state=disabled]:group-hover/checkbox:border-white/25 data-[state=disabled]:group-hover/checkbox:shadow-none data-[state=disabled]:group-active/checkbox:brightness-100 motion-safe:transition-[border-color,background-color,box-shadow,filter] motion-safe:duration-150'

/**
 * The checkbox's hit area: 40 px square with a mouse and 44 px on a device with a touch screen, with the 20 px box in
 * its middle.
 */
export const CHECKBOX_HIT_CLASS =
  'group/checkbox flex size-10 any-pointer-coarse:size-11 items-center justify-center rounded-md outline-none data-disabled:cursor-not-allowed'

/** The empty row and the error row: one cell as wide as the table with a message and a button in it. */
export const MESSAGE_CELL_CLASS = 'h-48 px-3 text-center'

/** The stack inside a message cell. */
export const MESSAGE_STACK_CLASS = 'flex flex-col items-center gap-3'

/** The heading of a message cell. */
export const MESSAGE_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The sentence of a message cell. */
export const MESSAGE_TEXT_CLASS = 'text-sm text-neutral-300'

/** One bar of a skeleton row, which pulses where motion is allowed and stands still where it is not. */
export const SKELETON_BAR_CLASS =
  'block h-3 rounded-full bg-white/15 motion-safe:animate-pulse'

/** A bar of the skeleton as the state key holds it: still, since every sample of the key is held still. */
export const SKELETON_STILL_BAR_CLASS = 'block h-3 rounded-full bg-white/15'

/** The bar of a skeleton row that stands where a checkbox will be: a small square, not a pill. */
export const SKELETON_BOX_CLASS =
  'block size-5 rounded bg-white/15 motion-safe:animate-pulse'

/** The foot of the table: the rows shown, the page size and the page buttons. */
export const PAGER_CLASS =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-3'

/**
 * The range sentence in the pager: wide enough for two-digit bounds ("Showing 11 to 20 of 30 files") so switching from
 * Page 1 to Page 2 never wraps the page-size control onto a new row and shifts the pagination buttons.
 */
export const PAGER_RANGE_CLASS = `${SUMMARY_CLASS} min-w-52`

/**
 * The page size control and its label. It stands right after the range sentence and the free room of the row follows it
 * (`mr-auto`), so that its place from side to side holds when a choice of rows changes how many page buttons the row
 * holds: spread out by the row's `justify-between`, it went 88px to the left at 1280px as 5 rows per page made six page
 * buttons, and 272px to the right at 768px as the buttons wrapped to a row of their own (issue #930).
 */
export const PAGE_SIZE_FIELD_CLASS =
  'mr-auto flex items-center gap-2 text-sm text-neutral-200'

/** The page size's select: 40 px tall, 44 px on a device with a touch screen. */
export const SELECT_CLASS = `h-10 any-pointer-coarse:h-11 rounded-md border border-white/15 bg-neutral-900 px-2 text-sm text-neutral-100 hover:border-white/30 ${FOCUS_RING_CLASS}`

/**
 * The width of the Previous button, 88 px, set so that the pager is as wide as its buttons say and not as wide as a
 * machine draws their letters.
 */
export const PREVIOUS_BUTTON_WIDTH_CLASS = 'w-22'

/** The width of the Next button, 64 px, set for the same reason as the width of the Previous button. */
export const NEXT_BUTTON_WIDTH_CLASS = 'w-16'

/** The list of page buttons: it wraps where the screen is narrow. */
export const PAGE_LIST_CLASS = 'flex flex-wrap items-center gap-1'

/**
 * A page button: 40 px square with a mouse, 44 px on a device with a touch screen. The current page is white, and an end button that
 * leads nowhere (Previous on the first page) is `aria-disabled`, dashed and dim, and stays a stop of the keyboard so
 * that the focus is not lost when the reader presses Next on the last page.
 */
export const PAGE_BUTTON_CLASS = `inline-flex h-10 min-w-10 any-pointer-coarse:h-11 any-pointer-coarse:min-w-11 items-center justify-center rounded-md border border-white/15 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-[current=page]:border-white aria-[current=page]:bg-white aria-[current=page]:text-neutral-950 aria-[current=page]:hover:bg-neutral-100 aria-[current=page]:active:bg-neutral-300 aria-disabled:border-dashed aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The status panel: the name of the table's states and the live region that says each change in words. */
export const STATUS_PANEL_CLASS =
  'min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20'

/** The frame of a sample in the key: a box of fixed height, so that the samples line up. */
export const SAMPLE_FRAME_CLASS =
  'flex min-h-14 items-center overflow-hidden rounded-lg border border-white/10 bg-neutral-950'

/** A sample of a body row: the row's own pieces laid out in a line, the way the cells lay them out. */
export const SAMPLE_ROW_CLASS =
  'group flex w-full items-center gap-2 border-l-2 border-transparent px-2 text-sm text-neutral-200 data-selected:border-white data-selected:bg-white/15'

/** The pinned hover of a row sample. */
export const PINNED_ROW_HOVER_CLASS = 'bg-neutral-800'

/** A sample of a sort button: the column's name and its arrow, with the state the key shows pinned on it. */
export const SAMPLE_SORT_CLASS =
  'inline-flex h-9 w-full items-center rounded-md px-2 text-sm font-semibold text-neutral-50 underline-offset-4 data-[sort=ascending]:underline data-[sort=descending]:underline'

/** A sample of the message rows (empty and error): the heading, the sentence and the button, in a small stack. */
export const SAMPLE_MESSAGE_CLASS =
  'flex w-full flex-col items-center gap-1 px-2 py-2 text-center'
