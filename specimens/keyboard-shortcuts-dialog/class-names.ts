/**
 * The Tailwind classes of the keyboard shortcuts dialog specimen. Only that specimen loads this file, so a build that
 * shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The card of the dialog: fixed in the middle of the window, as wide as the window allows up to 960 px, easing in where motion is welcome. */
export const POPUP_CLASS =
  'fixed top-1/2 left-1/2 flex max-h-[calc(100dvh-1rem)] w-[min(60rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 text-neutral-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out'

/** The title bar: the title at the start, the close control at the end, a thin rule under both. */
export const TITLE_BAR_CLASS =
  'flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-2 md:px-6'

/** The title of the dialog. */
export const TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The part under the title bar: it scrolls when the window is shorter than the list. */
export const BODY_CLASS = 'min-h-0 flex-1 overflow-y-auto px-5 py-4 md:px-6'

/** The sentence that says how the list opens. */
export const HINT_CLASS = 'mb-3 text-sm text-neutral-300 text-pretty'

/** The columns: one on a phone, two from 768 px, a wide gap between them. */
export const COLUMNS_CLASS = 'grid gap-x-12 md:grid-cols-2'

/** One column: a list of rows. */
export const COLUMN_CLASS = 'flex min-w-0 flex-col'

/** One row: the action at the start and its keys at the end, 48 px tall at least so that the rows breathe. */
export const ROW_CLASS =
  'flex min-h-12 items-center justify-between gap-4 border-b border-white/5 text-sm last:border-b-0'

/** The action of a row. */
export const ACTION_CLASS = 'min-w-0 text-pretty'

/** The keys of a row: each its own cap, side by side, never wrapping. */
export const KEYS_CLASS = 'inline-flex shrink-0 items-center gap-1.5'

/** One key cap: a small outlined box in the page's mono face, 32 px tall, wide enough for a letter. */
export const KEY_CAP_CLASS =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-white/25 bg-neutral-800 px-2 [font-family:Geist_Mono,ui-monospace,monospace] leading-4 text-xs font-medium text-neutral-100'

/** The opener's hint: a cap that says which key opens the list, drawn small inside the button. */
export const OPENER_CAP_CLASS =
  'ms-2 inline-flex h-6 min-w-6 items-center justify-center rounded border border-white/25 bg-neutral-800 px-1 [font-family:Geist_Mono,ui-monospace,monospace] leading-4 text-xs text-neutral-100'

/** The search field of the page: a field with a width of its own and a visible ring for the keyboard. */
export const FIELD_CLASS =
  'h-10 any-pointer-coarse:h-11 w-full min-w-0 rounded-lg border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-100 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** A note of the page's list. */
export const NOTE_ROW_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 px-4 py-3 text-sm text-neutral-100'

/** The sample of the state key: a small picture on the key's own ground. */
export const SAMPLE_CLASS =
  'flex w-full flex-col gap-2 rounded-md border border-white/10 bg-neutral-950 p-2 text-xs text-neutral-200'

/** One row of a sample: words at the start and caps at the end. */
export const SAMPLE_ROW_CLASS = 'flex items-center justify-between gap-2'

/** A key cap of a sample, smaller than the real one but in the same look. */
export const SAMPLE_CAP_CLASS =
  'inline-flex h-6 min-w-6 items-center justify-center rounded border border-white/25 bg-neutral-800 px-1.5 [font-family:Geist_Mono,ui-monospace,monospace] leading-4 text-xs text-neutral-100'
