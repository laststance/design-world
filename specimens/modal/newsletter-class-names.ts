/**
 * The Tailwind classes of the frosted newsletter dialog specimen (Modal, Frosted dialog with an email field). Only that
 * specimen loads this file, so a build that shows none of it holds no rule of these classes
 * (`../shared/class-names.ts` says why).
 */

/** The layer behind the dialog: dimmed, and blurred where the browser can, so that the page shows as colour and not as words. */
export const FROST_BACKDROP_CLASS =
  'fixed inset-0 bg-neutral-950/70 supports-[backdrop-filter]:bg-neutral-950/40 supports-[backdrop-filter]:backdrop-blur-md data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The card: a frosted ground (solid where the browser cannot blur), a bright thin edge, soft corners. */
export const FROST_CARD_CLASS =
  'fixed top-1/2 left-1/2 flex max-h-[calc(100dvh-1rem)] w-[min(42rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 flex-col items-center overflow-y-auto rounded-[20px] border border-white/25 bg-neutral-800 px-5 pt-14 pb-8 text-center text-neutral-50 shadow-[0_24px_64px_rgb(0_0_0/0.5)] outline-none supports-[backdrop-filter]:bg-neutral-800/60 supports-[backdrop-filter]:backdrop-blur-2xl data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200 md:px-12'

/** The place of the close control: the card's top-left corner, as in a desktop window. */
export const CLOSE_CORNER_CLASS = 'absolute start-3 top-3 bg-white/10'

/** The title of the dialog. */
export const TITLE_CLASS = 'mt-4 text-2xl font-semibold text-balance'

/** The sentence under the title. */
export const SENTENCE_CLASS =
  'mt-2 max-w-md text-sm text-neutral-200 text-pretty'

/** The form: the field and the button in a row from 640 px, stacked below it. */
export const FORM_CLASS =
  'mt-6 flex w-full flex-col items-stretch gap-3 sm:flex-row'

/** The box the field stands in: it takes the row's room and may shrink. */
export const FIELD_BOX_CLASS = 'w-full min-w-0 sm:flex-1'

/** The email field: a width of its own, a visible ring for the keyboard and a dashed-and-icon mark when it is wrong. */
export const EMAIL_FIELD_CLASS =
  'h-11 w-full min-w-0 rounded-xl border border-white/30 bg-white/10 px-4 text-sm text-neutral-50 placeholder:text-neutral-300 aria-invalid:border-rose-300 aria-invalid:border-dashed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The line under the form: why the button is dim, or that it is ready. A reader who hears it is told by a live region. */
export const HINT_CLASS =
  'mt-3 flex min-h-6 items-start gap-2 text-sm text-neutral-200'

/** The hint when the address is wrong: rose words and a cross, never colour alone. */
export const HINT_WRONG_CLASS = 'text-rose-200'

/** The page's list rows behind the dialog. */
export const ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-900 px-4 py-3 text-sm text-neutral-100'

/** The sample of the state key: a small frosted card, on the key's own ground. */
export const SAMPLE_CARD_CLASS =
  'flex w-full flex-col gap-2 rounded-[17px] border border-white/25 bg-neutral-800 p-2 text-xs text-neutral-100'

/** The field of a sample. */
export const SAMPLE_FIELD_CLASS =
  'flex h-8 items-center rounded-lg border border-white/30 bg-white/10 px-2'

/** The field of a sample that is wrong: a dashed rose edge. */
export const SAMPLE_FIELD_WRONG_CLASS = 'border-dashed border-rose-300'

/** The button of a sample, bright. */
export const SAMPLE_BUTTON_BRIGHT_CLASS =
  'flex h-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-950'

/** The button of a sample, dim: dashed and without a ground, as the real one is while its field is not whole. */
export const SAMPLE_BUTTON_DIM_CLASS =
  'flex h-8 items-center justify-center rounded-lg border border-dashed border-white/30 text-neutral-400'
