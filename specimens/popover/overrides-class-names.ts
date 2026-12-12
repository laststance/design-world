/**
 * The Tailwind classes of the Popover specimen with an overrides panel: the stage, the edge pill, the panel and its rows,
 * the footer with its split Apply button and the pinned looks of the key of states. Only that specimen loads this file,
 * so a build that shows none of it holds no rule of these classes. A Tailwind class has to appear whole in a source
 * file, so each state's classes are written out in full. Every movement sits behind `motion-safe:` and every hover
 * behind `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/**
 * The page: the stage and the key. It clips what reaches past its sides: WebKit kept a stale 3px of sideways overflow
 * after the overrides panel closed, and the box under the pointer of "Close the overrides panel" moved 3px with it (#850).
 */
export const PAGE_CLASS = 'flex flex-col gap-4 overflow-x-clip p-3 md:p-4'

/** The stage: the made-up product, whose right edge holds the pill and the panel's place. */
export const STAGE_CLASS =
  'relative min-h-[34rem] rounded-2xl border border-white/10 bg-neutral-900/60 p-4'

/** The stage's heading. */
export const STAGE_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** A made-up line of the product behind the panel: a bar, never words. */
export const STAGE_LINE_CLASS = 'mt-3 h-3 rounded-full bg-white/10'

/** The vertical pill on the stage's right edge: an eye and the list button that opens the panel. */
export const EDGE_PILL_CLASS =
  'absolute top-1/2 right-0 z-10 flex -translate-y-1/2 flex-col rounded-full border border-white/20 bg-neutral-800 p-1'

/** One button of the pill: 40 px with a mouse, 44 px under a finger. */
export const EDGE_BUTTON_CLASS =
  'relative inline-flex size-10 any-pointer-coarse:size-11 items-center justify-center rounded-full text-neutral-100 hover:bg-white/15 active:brightness-[0.82] aria-pressed:bg-white/20 data-popup-open:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The dot on the list button that says an override is applied. */
export const EDGE_DOT_CLASS =
  'absolute top-1.5 right-1.5 size-2 rounded-full bg-sky-300'

/** The panel: non-modal, to the left of the pill, as wide as the window allows up to 22 rem. */
export const PANEL_CLASS =
  'flex h-[31rem] max-h-[calc(100dvh-2rem)] w-[min(22rem,calc(100vw-5rem))] origin-(--transform-origin) flex-col rounded-xl border border-white/20 bg-neutral-950 text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.6)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-150'

/** The panel's head: the title and the close button. */
export const HEAD_CLASS =
  'flex shrink-0 items-center justify-between border-b border-white/10 py-1 pr-1 pl-3'

/** The panel's title. */
export const TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The close button: 40 px with a mouse, 44 px under a finger. */
export const CLOSE_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 items-center justify-center rounded-md text-neutral-200 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The panel's body: the search row, the scope and the rows. */
export const BODY_CLASS = 'flex min-h-0 flex-1 flex-col gap-2 p-3'

/** The row of the search field and the Filter button. */
export const SEARCH_ROW_CLASS = 'flex items-center gap-2'

/** The search field: its icon at the left, so the input has room for it. */
export const SEARCH_BOX_CLASS = 'relative min-w-0 flex-1'

/** The icon inside the search field. */
export const SEARCH_ICON_CLASS =
  'pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-300'

/** The search input: 40 px with a mouse, 44 px under a finger. */
export const SEARCH_INPUT_CLASS =
  'h-10 any-pointer-coarse:h-11 w-full rounded-md border border-white/25 bg-neutral-950 pr-3 pl-9 text-sm text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white [&::-webkit-search-cancel-button]:appearance-none'

/** The Filter button: its icon is at the start, so that side takes 2 px less room than the words' side. */
export const FILTER_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-20 shrink-0 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 pr-3 pl-2.5 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] data-popup-open:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The scope select: full width, blue, with its icon at the left and its drawn chevron at the right. */
export const SCOPE_BOX_CLASS = 'relative'

/** The native select of the scope, drawn by the site: no browser chrome, a width of its own. */
export const SCOPE_SELECT_CLASS =
  'h-10 any-pointer-coarse:h-11 w-full appearance-none rounded-md border border-sky-400/40 bg-sky-950 pr-9 pl-9 [font-family:Geist_Mono,monospace] leading-5 text-sm text-sky-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white'

/** The icons of the scope select: they let the press through to the select. */
export const SCOPE_ICON_CLASS =
  'pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-sky-200'

/** The list of flag rows. */
export const ROWS_CLASS =
  'min-h-0 flex-1 divide-y divide-white/10 border-y border-white/10'

/** One row: the name, its chip, and the dashed button. */
export const ROW_CLASS = 'flex min-h-12 items-center gap-2 py-1'

/** The row's name and chip. */
export const ROW_TEXT_CLASS = 'flex min-w-0 flex-1 flex-wrap items-center gap-2'

/** The flag's name. */
export const ROW_NAME_CLASS =
  '[font-family:Geist_Mono,monospace] leading-5 text-sm text-neutral-50'

/** The chip of a draft flag. */
export const CHIP_DRAFT_CLASS =
  'rounded-full bg-violet-500/25 px-2 py-0.5 text-xs text-violet-100'

/** The chip of a recently created flag. */
export const CHIP_RECENT_CLASS =
  'rounded-full bg-emerald-500/25 px-2 py-0.5 text-xs text-emerald-100'

/**
 * The override button: a dashed ring with a plus while nothing is set, a solid blue disc with a check while chosen and a
 * solid green one once applied. It is 32 px drawn and 48 px pressed, through a stretched `::after`.
 */
export const OVERRIDE_BUTTON_CLASS =
  'relative inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-white/60 text-neutral-100 after:absolute after:-inset-2 after:content-[""] hover:bg-white/10 active:brightness-[0.82] aria-pressed:border-solid aria-pressed:border-sky-300 aria-pressed:bg-sky-300 aria-pressed:text-neutral-950 data-applied:border-emerald-300 data-applied:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The words of the list when no flag matches. */
export const EMPTY_CLASS = 'px-1 py-4 text-sm text-neutral-300'

/** The foot: the line of words, then Share and the split Apply button. */
export const FOOT_CLASS = 'shrink-0 border-t border-white/10 p-3'

/** The line that says what the last action did (a live region). */
export const NOTE_CLASS = 'mb-2 min-h-8 text-xs text-neutral-200'

/** The row of Share and Apply. */
export const FOOT_ROW_CLASS = 'flex items-center justify-end gap-2'

/** The Share button: a quiet text button, dim while there is nothing to share. */
export const SHARE_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-16 items-center justify-center rounded-md px-3 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The split button's two halves share a height and sit edge to edge. */
export const SPLIT_CLASS = 'flex items-stretch'

/**
 * The Apply half: the panel's one light control; it dims while there is nothing to apply. Dim, it is a ground that is
 * 55% light over the panel's near-black and near-black words (6:1; the 45% ground with grey words was 2:1), and the
 * Share beside it takes lighter grey words (8:1).
 */
export const APPLY_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-20 items-center justify-center rounded-l-md bg-neutral-50 px-4 text-sm font-medium text-neutral-950 active:brightness-[0.82] aria-disabled:bg-neutral-50/55 aria-disabled:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The chevron half of the split button, which opens the other ways to apply. */
export const APPLY_MORE_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 w-10 any-pointer-coarse:w-11 items-center justify-center rounded-r-md border-l border-neutral-300 bg-neutral-50 text-neutral-950 active:brightness-[0.82] data-popup-open:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** A sample panel row of the key. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-14 items-center gap-2 rounded-md border border-white/10 bg-neutral-950 px-3'

/** A sample search input of the key, with the focus ring. */
export const SAMPLE_SEARCH_CLASS =
  'flex h-10 items-center rounded-md border border-white/25 bg-neutral-950 px-3 text-sm text-neutral-300 outline-2 outline-offset-1 outline-white'

/** A sample override button, dashed: nothing set. */
export const SAMPLE_DASHED_CLASS =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-white/60 text-neutral-100'

/** A sample override button, chosen. */
export const SAMPLE_CHOSEN_CLASS =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-sky-300 bg-sky-300 text-neutral-950'

/** A sample override button, applied. */
export const SAMPLE_APPLIED_CLASS =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-emerald-300 bg-emerald-300 text-neutral-950'

/** A sample Apply button while there is nothing to apply. */
export const SAMPLE_APPLY_DIM_CLASS =
  'inline-flex h-10 min-w-20 items-center justify-center rounded-md bg-neutral-50/55 px-4 text-sm font-medium text-neutral-950'

/** A sample Apply button once there is a change. */
export const SAMPLE_APPLY_READY_CLASS =
  'inline-flex h-10 min-w-20 items-center justify-center rounded-md bg-neutral-50 px-4 text-sm font-medium text-neutral-950'

/** A sample Apply button under a press. */
export const SAMPLE_APPLY_PRESSED_CLASS = `${SAMPLE_APPLY_READY_CLASS} brightness-[0.82]`

/** A sample Share button while nothing is applied. */
export const SAMPLE_SHARE_DIM_CLASS =
  'inline-flex h-10 min-w-16 items-center justify-center px-3 text-sm text-neutral-400'

/** A sample menu of the key: the filter or the apply ways, held open. */
export const SAMPLE_MENU_CLASS =
  'rounded-2xl border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100'

/** A sample menu row of the key. */
export const SAMPLE_MENU_ROW_CLASS =
  'flex min-h-9 items-center gap-2 rounded-lg px-3'

/** A sample menu row, highlighted. */
export const SAMPLE_MENU_ROW_ON_CLASS = `${SAMPLE_MENU_ROW_CLASS} bg-white/10 outline-2 -outline-offset-2 outline-white/70`

/** A sample scope select of the key, as it shows when its list is open. */
export const SAMPLE_SELECT_CLASS =
  'flex h-10 items-center rounded-md border border-sky-400/40 bg-sky-950 px-3 [font-family:Geist_Mono,monospace] leading-5 text-sm text-sky-100'
