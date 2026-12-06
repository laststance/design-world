/**
 * The Tailwind classes of the credential-blocks specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real control, and once pinned as plain classes on a sample of the state key, because a
 * Tailwind class has to appear whole in a source file.
 */

/** The page: one column as wide as a phone, centred in a wider window. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-sm flex-col px-4 pt-5 pb-10 text-neutral-100'

/** The bank's name line: its drawn mark and its name. */
export const BRAND_CLASS =
  'flex items-center gap-2 text-sm font-semibold text-neutral-50'

/** The page's heading. */
export const HEADING_CLASS = 'mt-4 text-xl font-semibold text-neutral-50'

/** The sentence under the heading. */
export const LEAD_CLASS = 'mt-1 mb-5 text-sm text-neutral-300'

/** One ruled block: a rule above it and room round its parts. */
export const BLOCK_CLASS = 'border-t border-white/15 py-5'

/** The label of a block, with its badge beside it. */
export const BLOCK_LABEL_CLASS =
  'flex flex-wrap items-center gap-2 text-base font-semibold text-neutral-50'

/** The Required badge: white words on red, which a reader meets before the box. */
export const BADGE_CLASS =
  'inline-flex items-center rounded-sm bg-red-700 px-1.5 py-0.5 text-xs font-bold text-white'

/** The rules written above a box, one line each. */
export const RULES_CLASS =
  'mt-2 grid gap-0.5 text-sm text-neutral-300 [overflow-wrap:anywhere]'

/** The room round a box and its show control. */
export const BOX_ROW_CLASS = 'relative mt-3'

/** The shape every box of the page shares: 48 px tall, 16 px letters so that a phone does not zoom in on it. */
const BOX_SHAPE_CLASS =
  'block min-h-12 w-full rounded-lg border bg-neutral-950 px-3 text-base text-neutral-50'

/** A box: a thin edge, a ring for the keyboard, and a rose edge while it is wrong. */
export const BOX_CLASS = `${BOX_SHAPE_CLASS} border-white/25 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-invalid:border-rose-400 motion-safe:transition-colors motion-safe:duration-150`

/** The password box: the same box with room at its end for the show control. */
export const PASSWORD_BOX_CLASS = `${BOX_CLASS} pr-28`

/** The pinned look of a box in each state, for the samples of the state key. */
export const PINNED_BOX_CLASS = {
  rest: `${BOX_SHAPE_CLASS} border-white/25`,
  focus: `${BOX_SHAPE_CLASS} border-white/25 outline-2 outline-offset-2 outline-white`,
  invalid: `${BOX_SHAPE_CLASS} border-rose-400`,
} as const

/** The show control inside the password box: 44 px high in a box of 48. */
export const SHOW_BUTTON_CLASS =
  'absolute top-0.5 right-1 inline-flex h-11 min-w-24 cursor-pointer items-center justify-center gap-1.5 rounded-md pr-3 pl-2.5 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The show control as a picture on a sample of the state key. */
export const PINNED_SHOW_CLASS =
  'absolute top-0.5 right-1 inline-flex h-11 min-w-24 items-center justify-center gap-1.5 rounded-md pr-3 pl-2.5 text-sm font-medium text-neutral-100'

/** The outlined button that opens the on-page keypad: it fills its row. */
export const KEYPAD_BUTTON_CLASS =
  'mt-3 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg border border-white/50 px-4 text-sm font-medium text-neutral-50 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The keypad's place: the button and, while it is open, the keypad laid over what stands under the button. */
export const KEYPAD_SLOT_CLASS = 'relative'

/**
 * The keypad: a panel of three columns. It lies over the blocks under its button, as a menu lies over a document, so that
 * opening it moves nothing: the Sign in button and the key below stay where they were.
 */
export const KEYPAD_CLASS =
  'absolute inset-x-0 top-full z-20 mt-3 grid grid-cols-3 gap-2 rounded-xl border border-white/15 bg-neutral-900 p-3 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/**
 * The keypad as the key holds it still: the same panel in the flow of the page. It is no layer over a block, so it
 * carries no position: an absolute sample with no positioned parent lay against the window's foot, below the page, and
 * grew the document past the window.
 */
export const SAMPLE_KEYPAD_CLASS =
  'grid grid-cols-3 gap-2 rounded-xl border border-white/15 bg-neutral-900 p-3 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/** One key of the keypad: 44 px high, the shade of a press stands outside the motion block. */
export const KEY_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-white/10 px-2 text-lg font-medium text-neutral-50 hover:bg-white/20 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** A key that holds a word, not a digit: smaller letters. */
export const WORD_KEY_CLASS = `${KEY_CLASS} text-sm`

/** One key as a picture on a sample of the state key. */
export const PINNED_KEY_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-lg bg-white/10 px-2 text-lg font-medium text-neutral-50'

/** The main button: it fills its row. */
export const SIGN_IN_BUTTON_CLASS =
  'mt-6 inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-neutral-100 px-4 text-base font-semibold text-neutral-950 hover:bg-white active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The list of recovery routes: a rule above and a row for each route. */
export const ROUTES_CLASS = 'mt-6 grid border-t border-white/15 pt-3'

/** One recovery route: a chevron and underlined words, in a row 44 px high. */
export const ROUTE_CLASS =
  'inline-flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md text-left text-base text-sky-300 underline underline-offset-4 hover:text-sky-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,filter] motion-safe:duration-150'

/** The specimen's own button: 40 px with a mouse, 44 px on a touch screen. */
export const SAMPLE_FILL_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 w-full cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** A sample of the key that holds a block: a picture of a label and a box. */
export const SAMPLE_BLOCK_CLASS = 'grid gap-2 text-sm text-neutral-200'
