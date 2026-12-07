/**
 * The Tailwind classes of the 3D tilt specimen. Only that specimen loads this file, so a build that shows none of it holds
 * no rule of these classes (`../shared/class-names.ts` says why). The look of a control comes from
 * `../shared/transport-class-names.ts`, which the specimens that have a row of controls share.
 */

/** The column the specimen stands in. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The panel the card stands on: the card in the middle, the numbers under it. */
export const PANEL_CLASS =
  'flex flex-col items-center gap-4 rounded-xl border border-white/10 bg-neutral-900/60 p-4 sm:p-6'

/**
 * The stage of the card: an untilted box that takes the pointer and the keys, so that the card inside it can turn without
 * moving the box the pointer is measured against. It does not scroll with a finger (`touch-none`), so that a drag tilts the
 * card; the panel round it leaves room to scroll the page.
 */
export const STAGE_CLASS =
  'relative h-44 w-64 touch-none rounded-2xl select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:h-56 sm:w-80'

/** The card: it fills the stage and turns inside it. */
export const CARD_CLASS =
  'absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl bg-teal-900 p-4 text-white shadow-xl ring-1 ring-white/25'

/**
 * The water drawn along the foot of the pass: rows of scallops, one thin line each, made by a radial gradient and no picture.
 * It stands behind the words (the words and the stripes take `relative`), and it is the pass's own art in place of a stock gradient
 * (the review of #218, `pr218-dr-105`).
 */
export const WAVES_CLASS =
  'pointer-events-none absolute inset-x-0 bottom-0 block h-20 bg-[radial-gradient(circle_at_50%_0,transparent_0_10px,rgb(255_255_255/0.16)_10px_11px,transparent_11px)] bg-size-[28px_14px] opacity-80'

/** What lets the card ease back to flat once the pointer lets go: only a card nobody is holding eases. */
export const CARD_EASE_CLASS =
  'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out'

/** The glare that lies over the card and follows the way it faces. */
export const GLARE_CLASS = 'pointer-events-none absolute inset-0 rounded-2xl'

/** The small line above the card's title. */
export const CARD_EYEBROW_CLASS =
  'text-xs font-semibold tracking-widest text-white/90 uppercase'

/** The card's title. */
export const CARD_TITLE_CLASS = 'text-xl font-semibold'

/** The line under the card's title. */
export const CARD_LINE_CLASS = 'text-sm text-white/90'

/** The stripes at the foot of the card: a drawing, made by a repeating gradient. */
export const STRIPES_CLASS =
  'relative block h-6 w-36 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.7)_0_3px,transparent_3px_7px)]'

/** The numbers under the card. */
export const READOUT_CLASS = 'text-center text-sm text-neutral-100 tabular-nums'

/** The code under the numbers: the CSS that makes the tilt. */
export const CSS_LINE_CLASS =
  'max-w-full text-center font-mono text-xs break-words text-neutral-300'

/** The two diagrams of the pose, side by side. */
export const DIAGRAMS_CLASS = 'flex flex-wrap items-start justify-center gap-4'

/** One diagram with its caption. */
export const DIAGRAM_CLASS = 'flex flex-col items-center gap-1'

/**
 * The box a diagram stands in: the drawing's own 144 by 90 px, which the labels over it are placed in. A label is HTML
 * over the drawing, not SVG text: SVG text at a font size of 9 in a scaled `viewBox` has a box at a fraction of a pixel
 * that each machine rounds its own way (0.9 px apart).
 */
export const DIAGRAM_FRAME_CLASS = 'relative h-[90px] w-36'

/**
 * A word over a diagram: a box 40 px wide and 10 px tall at a place of whole pixels (the place of each label stands
 * beside it), so that no machine's measure of the letters moves the box.
 */
export const DIAGRAM_LABEL_CLASS =
  'pointer-events-none absolute block h-2.5 w-10 text-[13px] leading-[10px] text-neutral-300 select-none'

/** The caption of a diagram. */
export const DIAGRAM_CAPTION_CLASS = 'text-xs text-neutral-300 tabular-nums'

/** The row of buttons. */
export const CONTROL_GROUP_CLASS = 'flex flex-col gap-2'

/** The label above a row of buttons. */
export const CONTROL_LABEL_CLASS = 'text-sm font-medium text-neutral-300'

/** The example pose shown when less motion is asked for: a picture with its label. */
export const POSE_EXAMPLE_CLASS =
  'flex flex-col items-center gap-2 rounded-xl border border-dashed border-white/25 p-4 text-center'

/** The frame of a small card picture: it gives the card its perspective. */
export const MINI_STAGE_CLASS = 'relative block h-20 w-32'

/** The small card of a picture: the card's colours at a fifth of its size. */
export const MINI_CARD_CLASS =
  'absolute inset-2 block rounded-lg bg-teal-900 ring-1 ring-white/25'

/** The dot that stands for the pointer in a picture. */
export const MINI_POINTER_CLASS =
  'absolute block size-2.5 rounded-full bg-white ring-2 ring-neutral-950'

/** The line under a picture in the key. */
export const MINI_CAPTION_CLASS = 'mt-1 block text-xs text-neutral-300'

/**
 * A button of the row, held in one look for the key: the same box as {@link TiltControls} draws (44 px tall, the arrow
 * first, 2 px less room on the arrow's side), less the pointer's cursor, since a sample is a picture. The look's colours
 * come from the pinned looks of a control that the transport specimens share.
 */
export const TILT_FACE_CLASS =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 pl-3.5 text-sm font-medium select-none'
