/**
 * The Tailwind classes of the take-over specimen (Agent at work, person can take over). Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real button and once pinned as plain classes on a sample of the state key.
 */

/** The window the assistant works in: a column of the bar, the strip and the page, with its frame drawn by `data-tone`. */
export const WINDOW_CLASS =
  'tk-window relative flex w-full flex-col overflow-hidden'

/** The bar at the top, which the browser owns: the sentence and Cancel. */
export const BANNER_CLASS =
  'flex flex-wrap items-center gap-x-3 gap-y-2 bg-slate-800 px-3 py-2 text-sm leading-5 text-slate-100'

/** The sentence of the bar. */
export const BANNER_WORDS_CLASS = 'min-w-0 flex-1 basis-40 text-pretty'

/**
 * The bar's Cancel: a round button 40 px high with a mouse and 44 px on a touch screen. It is dimmed once the assistant
 * is no longer working, and still takes the keyboard, so the focus never falls to the page.
 */
export const CANCEL_CLASS =
  'group relative inline-flex h-10 any-pointer-coarse:h-11 min-w-24 shrink-0 cursor-pointer select-none items-center justify-center rounded-full bg-sky-300 px-5 text-sm font-semibold text-slate-900 hover:bg-sky-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-not-allowed data-disabled:bg-slate-600 data-disabled:text-slate-200 data-disabled:hover:bg-slate-600 data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** What is inside Cancel: its words, which give a little under the press where motion is welcome. */
export const CANCEL_INSIDE_CLASS =
  'inline-flex items-center justify-center motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not([data-disabled])_&]:scale-[.96]'

/** The pinned look of Cancel on a sample of the state key. */
export const SAMPLE_CANCEL_CLASS =
  'inline-flex h-10 min-w-24 shrink-0 select-none items-center justify-center rounded-full bg-sky-300 px-5 text-sm font-semibold text-slate-900'

/** The tab strip: a row of its own above the page, so that the label never covers the page. */
export const STRIP_CLASS = 'flex min-w-0 items-center bg-slate-900 px-3 py-2'

/** The label in the strip: an avatar and the current step in a verb phrase, cut at the strip's border. */
export const CHIP_CLASS =
  'inline-flex min-w-0 max-w-full items-center gap-2 rounded-full bg-slate-800 py-1 pr-3 pl-1 text-sm leading-6 font-medium'

/** The avatar in the strip's label: a drawn disc with a letter, never a photograph. */
export const AVATAR_CLASS =
  'grid size-6 shrink-0 place-items-center rounded-full bg-linear-to-br from-amber-300 to-rose-400 text-xs leading-none font-bold text-slate-900'

/** The page the assistant drives: a made-up notes app, 288 px high, in which the person's pointer is watched. */
export const PAGE_CLASS =
  'relative h-72 touch-manipulation overflow-hidden bg-slate-950'

/** The hint that follows the person's pointer and says that a click takes control. */
export const FOLLOW_HINT_CLASS =
  'tk-follow-hint pointer-events-none absolute top-0 left-0 z-20 rounded-md bg-neutral-900 px-2.5 py-1 text-sm leading-5 font-medium whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-white/25 data-[visible=true]:opacity-100 motion-safe:transition-[transform,opacity] motion-safe:duration-150'

/** The hint on a touch screen, which has no pointer to follow: a visible chip at the page's foot. */
export const TOUCH_HINT_CLASS =
  'tk-touch-hint pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-md bg-neutral-900 px-2.5 py-1 text-sm leading-5 font-medium whitespace-nowrap text-white shadow-lg ring-1 ring-white/25'

/** The hint as a sample of the state key: the same chip, standing still beside a drawn pointer. */
export const SAMPLE_HINT_CLASS =
  'inline-flex rounded-md bg-neutral-900 px-2.5 py-1 text-sm leading-5 font-medium whitespace-nowrap text-white shadow-lg ring-1 ring-white/25'

/** The made-up notes app inside the page: a list at the left from 640 px and the open note beside it. */
export const NOTES_CLASS =
  'grid h-full grid-cols-1 sm:grid-cols-[9rem_minmax(0,1fr)]'

/** The list of notes: bars where titles would be. */
export const NOTES_LIST_CLASS =
  'hidden gap-3 border-r border-white/10 bg-slate-900/60 p-3 sm:grid sm:content-start'

/** The open note: its title row and its text. */
export const NOTE_CLASS = 'grid content-start gap-3 p-4'

/** The note's title. */
export const NOTE_TITLE_CLASS =
  'truncate text-xl leading-7 font-semibold text-slate-100'

/** A bar standing for text in the note. */
export const TEXT_BAR_CLASS = 'h-2.5 rounded-full bg-white/10'

/** The dim layer behind the rename dialog. */
export const SCRIM_CLASS =
  'absolute inset-0 z-10 grid place-items-center bg-black/55 p-4'

/** The rename dialog, as the page draws it: a picture of a dialog, with nothing in it that takes focus. */
export const DIALOG_CLASS =
  'grid w-full max-w-72 gap-3 rounded-xl border border-white/15 bg-slate-900 p-4 text-slate-100 shadow-2xl'

/** The field in the dialog, which the assistant fills in. */
export const FIELD_CLASS =
  'flex h-10 items-center rounded-md border bg-slate-950 px-3 text-base leading-6'

/** The buttons of the dialog: pictures of buttons. */
export const DIALOG_BUTTON_CLASS =
  'inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium'

/** The class of the field by whether the assistant has the focus in it. */
export const FIELD_TONE = {
  focused: 'border-sky-400 ring-2 ring-sky-400/40',
  resting: 'border-white/20',
} as const
