/**
 * The Tailwind classes of the colour picker specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real part, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`data-dragging`, `aria-pressed`, `aria-invalid`) is written once: the sample carries the same
 * attribute.
 */

/** The hue circle drawn as a strip: the six corners of the wheel and red again at the end. */
export const HUE_GRADIENT =
  'linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))'

/** The two layers over a field's hue: white fading in from the left and black rising from the bottom. */
export const FIELD_SHADE_GRADIENT =
  'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)'

/** The saturation and brightness field: a square the pointer drags over, with no scroll of the page under a finger. */
export const FIELD_CLASS =
  'relative aspect-square w-full max-w-72 cursor-crosshair touch-none select-none rounded-lg border border-white/20'

/** The hue strip: a pill the pointer drags along, tall enough for a finger on a touch screen. */
export const HUE_TRACK_CLASS =
  'relative h-6 any-pointer-coarse:h-11 w-full max-w-72 cursor-ew-resize touch-none select-none rounded-full border border-white/20'

/**
 * The thumb of the field and of the strip: a ring that wears the colour. A stretched `::after` makes its target 44 px
 * square, and while a pointer is over it, or drags it (`data-dragging`), it grows from its centre to 24 px and to
 * 28 px (`scale`, so that the page is never laid out again while it grows).
 */
export const THUMB_CLASS =
  'absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.65)] after:absolute after:-inset-3 after:content-[""] hover:scale-120 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white data-dragging:scale-140 motion-safe:transition-[scale] motion-safe:duration-100'

/** The pinned look of a thumb in each state, for the samples of the state key. */
export const PINNED_THUMB_CLASS = {
  rest: 'size-5',
  hover: 'size-6',
  focus: 'size-5 outline-2 outline-offset-4 outline-white',
  dragging: 'size-7',
} as const

/** The shape of a thumb as a sample of the state key draws it: centred in its sample, with a size from {@link PINNED_THUMB_CLASS}. */
export const SAMPLE_THUMB_CLASS =
  'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.65)]'

/** The label of a part of the picker. */
export const PART_HEADING_CLASS = 'text-sm font-semibold text-neutral-50'

/** The box that shows the colour as it is, large. */
export const PREVIEW_CLASS =
  'flex h-16 items-end justify-between rounded-lg border border-white/20 px-3 py-2 font-mono text-[13px] leading-5'

/** The hex text box: 40 px tall, 44 on a touch screen, and an outline for the keyboard; an invalid text turns its edge. */
export const HEX_INPUT_CLASS =
  'h-10 any-pointer-coarse:h-11 min-w-0 flex-1 rounded-md border border-white/25 bg-neutral-950 px-3 font-mono text-[13px] leading-5 text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-invalid:border-rose-400 aria-invalid:bg-rose-950/40'

/** The sentence under the hex box that says what is wrong with the text. */
export const HEX_ERROR_CLASS = 'flex items-start gap-2 text-sm text-rose-200'

/** The swatch: 44 px square, a check mark when it is the colour that is on. */
export const SWATCH_CLASS =
  'relative inline-flex size-11 items-center justify-center rounded-md border border-white/30 outline-offset-2 hover:border-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-white aria-pressed:outline-2 aria-pressed:outline-white motion-safe:transition-[border-color,filter] motion-safe:duration-150'

/** The pinned look of a swatch in each state, for the samples of the state key. */
export const PINNED_SWATCH_CLASS = {
  rest: 'border-white/30',
  hover: 'border-white',
  pressed: 'border-white/30 outline-2 outline-offset-2 outline-white',
} as const

/** The row of swatches. */
export const SWATCH_GRID_CLASS = 'flex flex-wrap gap-2'

/** One line of the contrast note: a sample of the text on the colour, then the figure in words. */
export const CONTRAST_ROW_CLASS =
  'flex items-center gap-3 text-sm text-neutral-100'

/** The shape of a sample of text on the colour: a box with the letters in the middle. */
export const CONTRAST_SAMPLE_SHAPE_CLASS =
  'inline-flex h-10 items-center justify-center rounded-md border border-white/20 text-xl font-bold'

/** The sample of text on the colour, in the contrast note: a fixed width, so that the lines of the note line up. */
export const CONTRAST_SAMPLE_CLASS = `${CONTRAST_SAMPLE_SHAPE_CLASS} w-14 shrink-0`

/** What a picker that is off looks like: dimmed, and nothing in it takes the pointer. */
export const DISABLED_CLASS = 'pointer-events-none opacity-40'

/** The shared shape of a pinned sample that stands in for the hex box, without its border or background colour. */
const SAMPLE_HEX_BASE_CLASS =
  'flex h-10 w-full items-center rounded-md border px-3 font-mono text-[13px] leading-5 text-neutral-50'

/** The pinned look of the hex box when its text is no colour, for the sample of the state key. */
export const PINNED_INVALID_HEX_CLASS = `${SAMPLE_HEX_BASE_CLASS} border-rose-400 bg-rose-950/40`

/** The shape of a pinned sample that stands in for the hex box. */
export const SAMPLE_HEX_CLASS = `${SAMPLE_HEX_BASE_CLASS} border-white/25 bg-neutral-950`

/** A key cap, as the state key draws the keys of the field. */
export const KEY_CAP_CLASS =
  'inline-flex min-w-7 items-center justify-center rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-xs text-neutral-50'
