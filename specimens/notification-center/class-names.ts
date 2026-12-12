/**
 * The Tailwind classes of the notification center specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The page: the heading, the app window, the status line and, under them, the key. */
export const NOTIFICATIONS_PAGE_CLASS = 'flex flex-col gap-4 px-4 py-5 md:px-8'

/** The app window: a rail at the left and the content beside it, sized so that the heading and the window fit together. */
export const APP_WINDOW_CLASS =
  'relative flex h-[min(32rem,calc(100dvh-7.5rem))] min-h-[24rem] overflow-clip rounded-[28px] border border-white/10 bg-neutral-900'

/** The rail: 72 px wide, the bell at its lower end. */
export const RAIL_CLASS =
  'flex w-[72px] shrink-0 flex-col items-center justify-end gap-4 border-e border-white/10 bg-neutral-950 py-4'

/** The round bell: the quiet icon button, a step lighter while its panel is open. */
export const BELL_CLASS =
  'relative inline-flex size-11 shrink-0 select-none items-center justify-center rounded-full border border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[.82] data-popup-open:border-white/60 data-popup-open:bg-white/20 data-popup-open:hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The dot on the bell that says something is unread: a drawn circle with a ring in the rail's ground. */
export const UNREAD_DOT_CLASS =
  'absolute top-0.5 end-0.5 size-3 rounded-full bg-sky-400 ring-2 ring-neutral-950'

/** The account mark at the foot of the rail: a plain circle, no face, no name. */
export const ACCOUNT_MARK_CLASS =
  'size-9 shrink-0 rounded-full bg-linear-to-br from-teal-300 to-sky-500'

/** The content beside the rail. */
export const CONTENT_CLASS =
  'flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5'

/** The place the popups are drawn in: inside the app window, so that every part of the page stays inside a landmark. */
export const POPUP_HOST_CLASS = 'contents'

/** The panel: 384 px wide at most, as high as the window allows, with the list scrolling inside it. */
export const PANEL_CLASS =
  'flex max-h-[min(30rem,var(--available-height,calc(100dvh-4rem)))] w-[min(24rem,calc(100vw-3rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-150'

/** The panel's header: the title at the start and two icon controls at the end. */
export const PANEL_HEADER_CLASS =
  'flex shrink-0 items-center justify-between gap-2 border-b border-white/10 py-1 ps-4 pe-2'

/** The title of the panel. */
export const PANEL_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/**
 * The list: it scrolls inside the panel and keeps its scrollbar quiet. A fade sticks to its foot while more lies below,
 * and stands under its last row once it is scrolled to its end: the panel takes the room the window leaves under the
 * bell, so the list ended on a whole row with more below in the stage's windows (`DESIGN.md`, "A scroll area shows that
 * more lies beyond its edge").
 */
export const LIST_CLASS =
  "min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 after:pointer-events-none after:sticky after:bottom-0 after:block after:h-6 after:bg-linear-to-b after:from-transparent after:to-neutral-900 after:content-['']"

/** One row of the list: the container for the row's own button and its removal control. */
export const ROW_CLASS = 'group relative'

/** The row's button: 56 px tall at least, a round mark, two lines of words and a date. */
export const ROW_BUTTON_CLASS =
  'flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 pe-3 any-pointer-coarse:pe-14 text-start hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The room of a row that a press has just removed: the row's own height, empty and dashed, so that no other row slides into its place. */
export const ROW_ROOM_CLASS = 'rounded-xl border border-dashed border-white/15'

/** The round mark at the start of a row: a circle that holds the picture of the kind, with a dot when unread. */
export const ROW_MARK_CLASS =
  'relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-neutral-100'

/** The dot of an unread row, on the mark's corner. */
export const ROW_DOT_CLASS =
  'absolute -top-0.5 -end-0.5 size-3 rounded-full bg-sky-400 ring-2 ring-neutral-900'

/** The words of a row: the title on one line (cut with an ellipsis) and its status under it. */
export const ROW_WORDS_CLASS = 'flex min-w-0 flex-1 flex-col'

/** The title of a row. */
export const ROW_TITLE_CLASS = 'truncate text-sm font-medium text-neutral-50'

/** The status of a row. */
export const ROW_STATUS_CLASS = 'truncate text-xs text-neutral-300'

/**
 * The date of a row. A pointer that can rest on the row swaps it for the removal control; a finger has the control
 * always, and the date goes to the status instead.
 */
export const ROW_DATE_CLASS =
  'shrink-0 text-xs text-neutral-300 [.group:focus-within_&]:opacity-0 group-hover:opacity-0 any-pointer-coarse:hidden'

/** The removal control of a row: it takes the date's place on hover and focus, and is always there for a finger. */
export const ROW_REMOVE_CLASS =
  'absolute end-1 top-1/2 inline-flex size-10 -translate-y-1/2 select-none items-center justify-center rounded-full text-neutral-100 opacity-0 [.group:focus-within_&]:opacity-100 group-hover:opacity-100 any-pointer-coarse:size-11 any-pointer-coarse:opacity-100 hover:bg-white/15 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter,opacity] motion-safe:duration-150'

/** The line that stands in the list when it is empty. */
export const EMPTY_CLASS =
  'flex flex-col items-center gap-3 px-4 py-8 text-center text-sm text-neutral-300'

/** The tooltip of a header icon: a small light label. */
export const TOOLTIP_CLASS =
  'rounded-md bg-neutral-100 px-2.5 py-1.5 text-xs font-medium text-neutral-950 shadow-[0_8px_24px_rgb(0_0_0/0.5)] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-150'

/** The layer behind the settings dialog: it sits above the bell panel and tooltips, and dims the whole window. */
export const DIALOG_BACKDROP_CLASS =
  'fixed inset-0 z-40 bg-black/60 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The settings dialog's card: strictly above its backdrop, the tooltips and the bell panel. */
export const DIALOG_CARD_CLASS =
  'fixed top-1/2 left-1/2 z-50 flex w-[min(24rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-900 p-5 text-neutral-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The title of the dialog. */
export const DIALOG_TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** One choice of the dialog: a check box and its words in a row 44 px tall. */
export const CHOICE_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm text-neutral-100 hover:bg-white/10 select-none'

/** The check box of a choice. */
export const CHOICE_BOX_CLASS =
  'size-5 shrink-0 cursor-pointer accent-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The dialog's buttons: side by side, at the end, stacking on a narrow card. */
export const DIALOG_ACTIONS_CLASS =
  'mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'

/** The sample of the state key: a small picture on the key's own ground. */
export const SAMPLE_CLASS =
  'flex w-full flex-col gap-1.5 rounded-lg border border-white/10 bg-neutral-950 p-2 text-xs text-neutral-200'

/** A row of a sample. */
export const SAMPLE_ROW_CLASS = 'flex items-center gap-2 rounded-md px-1.5 py-1'

/** The round mark of a sample row. */
export const SAMPLE_MARK_CLASS =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10'
