/**
 * The Tailwind classes of the Async lanes specimen: its page, its three panes, the boxes of the diagram and the pinned
 * looks of the state key. Only that specimen loads this file, so a build that shows none of it holds no rule of these
 * classes. A Tailwind class has to appear whole in a source file, so the classes of a state are written out in full.
 * Every movement sits behind `motion-safe:`, the `prefers-reduced-motion: no-preference` query, and every hover behind
 * `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/** The column the specimen stands in. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The row of the title and the diagram's tools. */
export const HEADER_CLASS = 'flex flex-wrap items-center justify-between gap-3'

/** The page's one headline. */
export const TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** A control of the tool row and of the narrow window's pane picker: 40px with a mouse, 44px under a finger. */
export const TOOL_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-28 items-center justify-center rounded-md border border-white/20 bg-neutral-800 px-3 text-sm font-medium text-neutral-50 hover:bg-neutral-700 active:brightness-[0.82] data-disabled:cursor-not-allowed data-disabled:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The pane picker of a narrow window, which a wide one does not show. */
export const PANE_PICKER_CLASS = 'flex gap-2 md:hidden'

/** One choice of the pane picker, on or off. */
export const PANE_CHOICE_CLASS =
  'inline-flex h-11 min-w-11 flex-1 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-neutral-800 px-3 text-sm font-medium text-neutral-50 hover:bg-neutral-700 active:brightness-[0.82] data-checked:border-white data-checked:bg-white data-checked:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/**
 * The panes: the source beside the lanes from 768px with the chains in a row above them, all three side by side from
 * 1024px; on a narrower window one stands at a time. The chains' column is 14rem: its widest row, "getCovers · app.js:5",
 * takes 172px at 13px in mono, and a column of 13rem left the row 162px, so that its words broke over two lines.
 */
export const PANES_CLASS =
  'grid items-start gap-3 md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[14rem_19rem_minmax(0,1fr)]'

/** One pane. A narrow window hides the ones it is not showing. */
export const PANE_CLASS =
  'min-w-0 rounded-xl border border-white/10 bg-neutral-900/60 p-3 max-md:data-[active=false]:hidden'

/** What the chains pane adds: a whole row of its own from 768px, a column from 1024px. */
export const CHAINS_PANE_CLASS = 'md:col-span-2 lg:col-span-1'

/** The heading of a pane. */
export const PANE_TITLE_CLASS =
  'mb-2 text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** The line that says the choice in words, above the panes so that every pane of a narrow window has it in view. */
export const STATUS_CLASS = 'text-sm text-neutral-100'

/** A row of the tree: a chain, which opens and closes, 44px high under a finger. */
export const CHAIN_ROW_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-medium text-neutral-50 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** A row of the tree that is a span: indented under its chain, and ringed while it is the choice. */
export const SPAN_ROW_CLASS =
  'ml-4 flex min-h-10 any-pointer-coarse:min-h-11 w-[calc(100%-1rem)] items-center gap-2 rounded-md px-2 text-left font-mono text-xs whitespace-nowrap text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-pressed:bg-yellow-300/20 aria-pressed:hover:bg-yellow-300/30 aria-pressed:ring-2 aria-pressed:ring-yellow-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/**
 * The box that scrolls the source: it takes focus, so that its lines can be reached with the arrow keys. It fades its last
 * 2.5rem, so that a line cut at its edge reads as one that goes on where it stopped mid-call in the stage's 1024px window
 * (`DESIGN.md`, "A scroll area shows that more lies beyond its edge"), and drops the fade while it has the focus, so that
 * its ring stands whole; its end room is as wide as the fade.
 */
export const CODE_SCROLLER_CLASS =
  'max-h-80 overflow-auto rounded-sm border border-white/10 bg-neutral-950 py-1 pe-10 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] focus-visible:[mask-image:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'

/** A line of the source: its number and its code, with a bar at the left while its box is the choice. */
export const CODE_LINE_CLASS =
  'flex min-w-max border-l-4 border-transparent font-mono text-xs/6 whitespace-pre text-neutral-100 data-chosen:border-yellow-300 data-chosen:bg-yellow-300/10'

/** The number of a line. */
export const CODE_NUMBER_CLASS =
  'w-8 shrink-0 pr-2 text-right text-neutral-400 tabular-nums'

/** The name of a function that a box stands for, boxed while that box is the choice. */
export const CODE_NAME_CLASS =
  'rounded-sm data-boxed:outline-2 data-boxed:outline-offset-1 data-boxed:outline-yellow-300'

/** The row of lane headings above the boxes. */
export const LANE_HEADINGS_CLASS = 'mb-1 grid grid-cols-3 gap-x-2'

/** One lane's heading, which names the lane in words. */
export const LANE_HEADING_CLASS =
  'truncate text-center text-xs font-semibold text-neutral-200'

/** What the diagram's zoom and a chain's fold say they are about: the height of the rows, so that the motion of a layout property is the subject and no accident (`DESIGN.md`, "A movement is drawn by the graphics processor"). */
export const ROWS_SUBJECT = {
  'data-layout-motion': 'grid-template-rows',
} as const

/**
 * The grid of boxes: a column for each lane and a row for each step. The row height is set from the zoom (inline, 72px or
 * 48px, so that a box keeps 44px of height with its 2px margins) and moves between the two over 200ms: zooming is the
 * subject of the tool, and the rows follow it instead of jumping.
 */
export const LANES_GRID_CLASS =
  'group relative grid grid-cols-3 gap-x-2 motion-safe:transition-[grid-template-rows] motion-safe:duration-200 motion-safe:ease-out'

/**
 * The fold of a chain's rows: a grid whose one row opens from 0 to its content's height, so that the rows of the chain
 * come and go over 200ms and the rows under them follow. Its subject is the height the chain opens by.
 */
export const CHAIN_FOLD_CLASS =
  'grid grid-rows-[0fr] data-[open=true]:grid-rows-[1fr] motion-safe:transition-[grid-template-rows] motion-safe:duration-200 motion-safe:ease-out'

/** The clip of a fold: it holds the rows to the height the fold gives, and has no room of its own when the chain is closed. */
export const CHAIN_CLIP_CLASS = 'min-h-0 overflow-hidden'

/** The dashed line a lane's boxes hang from. */
export const LANE_RAIL_CLASS =
  'pointer-events-none justify-self-center border-l border-dashed border-white/30'

/** The colours of a lane's boxes, one string for each lane by its number. */
export const LANE_COLOURS: Record<number, string> = {
  1: 'border-indigo-300/70 bg-indigo-800',
  2: 'border-emerald-300/70 bg-emerald-800',
  3: 'border-amber-300/70 bg-amber-800',
}

/** A box of the diagram: its count, its name and its line, ringed in yellow while it is the choice. */
export const SPAN_BOX_CLASS =
  'group/span relative m-0.5 flex min-w-0 flex-col items-start justify-center gap-0.5 rounded-md border px-2 text-left font-mono text-xs leading-tight text-white hover:brightness-125 active:brightness-[0.82] aria-pressed:ring-4 aria-pressed:ring-yellow-300 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white motion-safe:transition-[filter]'

/** The row of a box that holds its count and its name. */
export const SPAN_NAME_ROW_CLASS =
  'flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 motion-safe:transition-transform group-active/span:scale-[0.96]'

/** The count of runs in front of a box's name: 2px corners inside the box's 6px, 9px in from its edge (a box inside a rounded box takes the outer radius minus the distance, never under 2px). */
export const SPAN_COUNT_CLASS =
  'rounded-xs bg-black/50 px-1 text-xs font-semibold tabular-nums'

/** The name of a box's function. */
export const SPAN_FN_CLASS = 'font-semibold'

/** The line reference of a box, which a zoomed-out diagram leaves out. */
export const SPAN_REF_CLASS = 'text-neutral-100 group-data-[zoom=out]:hidden'

/** A sample of the state key: a small panel in the pane's own look. */
export const SAMPLE_CLASS =
  'rounded-md border border-white/10 bg-neutral-950 p-2 font-mono text-xs text-neutral-100'

/** A sample box, pinned as the choice. */
export const SAMPLE_CHOSEN_BOX_CLASS =
  'flex items-center gap-1.5 rounded-sm border border-emerald-300/70 bg-emerald-800 px-2 py-1.5 font-mono text-xs text-white ring-4 ring-yellow-300'

/** A sample box that is not the choice. */
export const SAMPLE_BOX_CLASS =
  'flex items-center gap-1.5 rounded-sm border border-indigo-300/70 bg-indigo-800 px-2 py-1.5 font-mono text-xs text-white'

/** The count in a sample box: 2px corners inside the box's 4px, 9px in from its edge. */
export const SAMPLE_COUNT_CLASS =
  'rounded-xs bg-black/50 px-1 text-xs font-semibold tabular-nums'

/** A pinned source line with its box drawn round the name. */
export const SAMPLE_BOXED_NAME_CLASS =
  'rounded-sm outline-2 outline-offset-1 outline-yellow-300'

/** The arrow of a chain row that is closed: a drawn chevron that points right. */
export const CHEVRON_CLOSED_CLASS =
  'inline-block size-2 shrink-0 -rotate-45 border-r-2 border-b-2 border-current'

/** The arrow of a chain row that is open: the same chevron, turned to point down. */
export const CHEVRON_OPEN_CLASS =
  'inline-block size-2 shrink-0 rotate-45 border-r-2 border-b-2 border-current'
