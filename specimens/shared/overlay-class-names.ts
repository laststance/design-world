/**
 * The Tailwind classes that the specimens of overlays and notices share (the dialogs, the toasts, the strip, the panel
 * and the tips of the found designs). Only those specimens load this file, so a build that shows none of them holds no
 * rule of these classes (`class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real control, and once pinned as plain classes on a sample of the state key, because a Tailwind
 * class has to appear whole in a source file. The press is a shade (`brightness-[.82]`) that every reader sees, and a
 * give of the words inside the control (`scale-[.96]`) that only a reader who welcomes motion sees: the control itself
 * keeps its size, so that a press near its edge is not lost.
 */

/** The ring the keyboard draws on every control of these specimens: a white outline, offset from the control. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The same ring, pinned for a sample. */
export const PINNED_FOCUS_RING_CLASS =
  'outline-2 outline-offset-2 outline-white'

/** The fade of a control's shade and ground, over one short time, where motion is welcome. */
const CONTROL_FADE_CLASS =
  'motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/**
 * The shape of a text button: 40 px tall with a mouse and 44 px on a device with a touch screen, with a width of its own
 * so that it never stands at the width of its words.
 */
const BUTTON_SHAPE_CLASS =
  'group relative inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-24 shrink-0 select-none items-center justify-center rounded-lg px-4 text-center text-sm font-medium'

/** The words inside a button: they give a little under the press where motion is welcome. */
export const BUTTON_WORDS_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The quiet button: a faint ground and a thin edge. */
export const QUIET_BUTTON_CLASS = `${BUTTON_SHAPE_CLASS} border border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[.82] aria-disabled:border-dashed aria-disabled:text-neutral-400 ${FOCUS_RING_CLASS} ${CONTROL_FADE_CLASS}`

/** The strong button: a light ground with dark words, the answer that does the job. */
export const STRONG_BUTTON_CLASS = `${BUTTON_SHAPE_CLASS} border border-transparent bg-neutral-100 text-neutral-950 hover:bg-white active:brightness-[.82] aria-disabled:border-dashed aria-disabled:border-white/30 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent ${FOCUS_RING_CLASS} ${CONTROL_FADE_CLASS}`

/** The shape of a button that only holds an icon: a circle 40 px across, 44 px on a device with a touch screen. */
const ICON_BUTTON_SHAPE_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 shrink-0 select-none items-center justify-center rounded-full'

/** A close control on a dark surface: a cross that lights a ground under the pointer and darkens under the press. */
export const CLOSE_ON_DARK_CLASS = `${ICON_BUTTON_SHAPE_CLASS} text-neutral-100 hover:bg-white/15 active:brightness-[.82] ${FOCUS_RING_CLASS} ${CONTROL_FADE_CLASS}`

/** A close control on a light surface, with dark words and a darker ground under the pointer. */
export const CLOSE_ON_LIGHT_CLASS = `${ICON_BUTTON_SHAPE_CLASS} text-neutral-900 hover:bg-black/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${CONTROL_FADE_CLASS}`

/** A borderless icon-only control on a dark surface, with transparent resting edge and ground. */
export const GHOST_ICON_BUTTON_CLASS = `${ICON_BUTTON_SHAPE_CLASS} border border-transparent bg-transparent text-neutral-100 hover:bg-white/10 active:brightness-[.82] aria-expanded:bg-white/20 ${FOCUS_RING_CLASS} ${CONTROL_FADE_CLASS}`

/**
 * The pinned look of the quiet button in each state the pointer and the keyboard make, for the samples of the state
 * keys. Each holds the whole look (edge, ground, words) beside the sample's own shape.
 */
export const PINNED_QUIET_BUTTON_CLASS = {
  rest: 'border border-white/15 bg-white/5 text-neutral-100',
  hover: 'border border-white/15 bg-white/10 text-neutral-100',
  focus: `border border-white/15 bg-white/5 text-neutral-100 ${PINNED_FOCUS_RING_CLASS}`,
  press: 'border border-white/15 bg-white/5 text-neutral-100 brightness-[.82]',
} as const

/** The shape of a button on a sample of a state key: the real button's height and corners, at the sample's width. */
export const SAMPLE_BUTTON_SHAPE_CLASS =
  'inline-flex min-h-10 w-full items-center justify-center rounded-lg px-4 text-center text-sm font-medium'

/** The pinned look of the close control on a dark surface, in each state. */
export const PINNED_CLOSE_ON_DARK_CLASS = {
  rest: 'text-neutral-100',
  hover: 'bg-white/15 text-neutral-100',
  focus: `text-neutral-100 ${PINNED_FOCUS_RING_CLASS}`,
} as const

/** The shape of a close control on a sample of a state key. */
export const SAMPLE_CLOSE_SHAPE_CLASS =
  'inline-flex size-10 shrink-0 items-center justify-center rounded-full'

/** The line that says in words what the last action did (a live region): empty, and so hidden, until something happened. */
export const NOTE_LINE_CLASS =
  'min-h-6 rounded-md text-sm text-neutral-200 empty:hidden'

/** The heading of a page of these specimens. */
export const PAGE_HEADING_CLASS =
  'text-xl font-semibold text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The box of a page of these specimens: the room around its parts. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-6 md:px-8'

/** The sample sentence of a page: neutral words about nothing in particular. */
export const PAGE_TEXT_CLASS = 'text-sm text-neutral-300 text-pretty'
