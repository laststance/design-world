/**
 * The Tailwind classes of the image well specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `focus`) is written twice on purpose: once behind its own
 * selector on the real well, and once pinned as plain classes on the sample of the state key. A Tailwind class has to
 * appear whole in a source file, so the two cannot be built from one string. A look that a `data-` attribute holds
 * (`data-over`, `data-filled`, `data-refused`) is written once: the sample carries the same attribute.
 */

/**
 * The shape and the states of the well that a `data-` attribute holds: a square that holds its picture, with a dashed
 * edge while it is empty and a solid one while it has a picture. A drag of files over it (`data-over`) lights the edge
 * and the surface; a file that was turned away (`data-refused`) turns the edge rose.
 */
export const WELL_SHAPE_CLASS =
  'relative aspect-square w-full max-w-60 select-none overflow-hidden rounded-[11px] border-2 border-dashed border-white/30 bg-neutral-900 text-neutral-100 data-filled:border-solid data-filled:border-white/20 data-over:border-solid data-over:border-white data-over:bg-white/10 data-refused:border-rose-400 motion-safe:transition-colors motion-safe:duration-150'

/**
 * The real well: the shape above, and what the pointer and the keyboard add. The file input that fills it is the one
 * control, so its focus draws the ring.
 */
export const WELL_CLASS = `${WELL_SHAPE_CLASS} hover:border-white/70 data-filled:hover:border-white/70 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white`

/** The pinned look of the well in each state a pointer or the keyboard makes, for the samples of the state key. */
export const PINNED_WELL_CLASS = {
  rest: '',
  hover: 'border-white/70',
  focus: 'outline-2 outline-offset-2 outline-white',
} as const

/** The label of the file input: as large as the well, so that it is the box that draws the invisible input. */
export const WELL_LABEL_CLASS = 'absolute inset-0 block cursor-pointer'

/** The real file input: invisible, as large as the well, so that a press anywhere on the well presses it. */
export const WELL_INPUT_CLASS =
  'absolute inset-0 size-full cursor-pointer opacity-0'

/** What the empty well says: a picture icon and two lines, centred. */
export const EMPTY_FACE_CLASS =
  'flex size-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-neutral-300'

/** The picture the well shows: it fills the square and is cropped to it, never stretched. */
export const PICTURE_CLASS = 'size-full object-cover'

/** The sheet over the well while it is a drop target or reads a file: dark, with its words in the middle. */
export const SHEET_CLASS =
  'absolute inset-0 flex flex-col items-center justify-center gap-2 bg-neutral-950/75 p-4 text-center text-sm font-medium text-neutral-50'

/** The spinner of the loading state: it turns only for a reader who allows motion. */
export const SPINNER_CLASS =
  'size-6 rounded-full border-2 border-white/30 border-t-white motion-safe:animate-spin'

/** The line under the well that says what it holds. */
export const CAPTION_CLASS = 'text-sm text-neutral-300 tabular-nums'

/** The line under the well that says why a file was turned away: rose text led by an exclamation mark. */
export const REFUSAL_CLASS =
  'flex max-w-60 items-start gap-2 text-sm text-rose-200'

/** The label of a way to give the well a picture. */
export const WAY_HEADING_CLASS = 'text-sm font-semibold text-neutral-50'

/** The list of the ways to give the well a picture. */
export const WAY_LIST_CLASS =
  'list-disc space-y-1 ps-5 text-sm text-neutral-300'

/** A control that is off: dimmed, with a dashed edge, and out of the tab order. */
export const OFF_BUTTON_CLASS =
  'disabled:cursor-not-allowed disabled:border-dashed disabled:border-white/15 disabled:bg-transparent disabled:text-neutral-400 disabled:hover:bg-transparent'
