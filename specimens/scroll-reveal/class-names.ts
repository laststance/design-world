import { FOOT_FADE_ON_NEUTRAL_950_CLASS } from '../shared/foot-fade-class-names.ts'

/**
 * The Tailwind classes of the scroll reveal specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind its own
 * selector on the real control, and once pinned as plain classes on the sample of the state key. A Tailwind class has
 * to appear whole in a source file, so the two cannot be built from one string. A look that a `data-` attribute holds
 * (`data-reveal`, `data-checked`) is written once: the sample carries the same attribute.
 */

/** The panel that names the page's state, the counts and the last sentence. It keeps room for the longest line. */
export const STATUS_PANEL_CLASS =
  'min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20'

/** The row of controls above the page. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-x-6 gap-y-2'

/** The label that holds the switch and its words: 44 px tall, so that the whole label is the target. */
export const SWITCH_LABEL_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-neutral-50'

/** The switch's track: lit white while it is on, and ringed while the keyboard is on it. */
export const SWITCH_TRACK_CLASS =
  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-2.5 items-center rounded-full border border-white/30 bg-white/10 p-0.5 hover:border-white/60 hover:bg-white/20 active:brightness-[0.82] data-checked:border-white data-checked:bg-white data-checked:hover:bg-neutral-200 data-checked:active:bg-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The switch's thumb, which moves to the right while the switch is on. */
export const SWITCH_THUMB_CLASS =
  'block size-5 rounded-full bg-neutral-200 data-checked:translate-x-5 data-checked:bg-neutral-950 motion-safe:transition-transform motion-safe:duration-150'

/** The Replay button: 44 px tall, with its icon before its name, so the icon's side (`pl-3.5`) has 2px less room than the words' side (`pr-4`). */
export const REPLAY_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 pl-3.5 pr-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The scroll container: the made-up page the blocks stand in. It scrolls on its own and takes the keyboard. */
export const SCROLLER_CLASS = `relative h-[min(26rem,60dvh)] overflow-y-auto rounded-xl border border-white/15 bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${FOOT_FADE_ON_NEUTRAL_950_CLASS}`

/** The column of blocks in the container. */
export const BLOCK_LIST_CLASS =
  'mx-auto flex w-full max-w-2xl flex-col gap-4 p-4'

/** The title of the made-up page, above its blocks. */
export const PAGE_TITLE_CLASS = 'text-xl font-semibold text-neutral-50'

/**
 * One block. A waiting block (the place's `data-reveal="waiting"`) is invisible and 24 px low (`translate-y-6`); a revealing or
 * shown block is in its place. The fade is a transition of the opacity and of the translate under no-preference only,
 * and only the styles of a revealing and a shown block carry it: a block goes to waiting at once (Replay, or a block that
 * left the view), so that the fade that follows starts from nothing, and a fade on its way is not cut short when the block
 * is marked shown. With less motion asked for, a block that changes status is in its new place at once.
 */
export const BLOCK_CLASS =
  'flex min-h-32 items-center gap-4 rounded-lg border border-white/10 bg-neutral-900 p-4 group-data-[reveal=waiting]/reveal:translate-y-6 group-data-[reveal=waiting]/reveal:opacity-0 motion-safe:group-data-[reveal=revealing]/reveal:transition-[opacity,translate] motion-safe:group-data-[reveal=revealing]/reveal:duration-500 motion-safe:group-data-[reveal=revealing]/reveal:ease-out motion-safe:group-data-[reveal=revealed]/reveal:transition-[opacity,translate] motion-safe:group-data-[reveal=revealed]/reveal:duration-500 motion-safe:group-data-[reveal=revealed]/reveal:ease-out'

/** The colour square before a block's title; each block gives it its own colour. */
export const SWATCH_CLASS = 'size-14 shrink-0 rounded-md'

/** A block's title. */
export const BLOCK_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** A block's sentence. */
export const BLOCK_TEXT_CLASS = 'mt-1 text-sm text-neutral-300'

/** The sample frame: a small container that clips what stands outside it. */
export const SAMPLE_FRAME_CLASS =
  'relative h-30 w-full overflow-hidden rounded-lg border border-white/15 bg-neutral-950'

/** One block of a sample: a small card, placed by a key of {@link SAMPLE_TOP_CLASS}, drawn as a key of {@link SAMPLE_LOOK_CLASS}. */
export const SAMPLE_BLOCK_CLASS =
  'absolute inset-x-3 flex h-8 items-center gap-2 rounded-md border px-2'

/** Where a sample's block stands: the first, in the rest place, half way up from the low place, in the low place, half out above the frame. */
export const SAMPLE_TOP_CLASS = {
  first: 'top-2',
  rest: 'top-12',
  halfway: 'top-[60px]',
  lowered: 'top-[72px]',
  above: '-top-4',
} as const

/** How a sample's block is drawn: shown, fading (partly see-through), a faint ghost of a waiting block, or only the outline of its place. */
export const SAMPLE_LOOK_CLASS = {
  solid: 'border-white/20 bg-neutral-800',
  fading: 'border-white/20 bg-neutral-800 opacity-60',
  ghost: 'border-dashed border-white/30 bg-neutral-900 opacity-50',
  outline: 'border-dashed border-white/25 bg-transparent',
} as const

/** The two small bars in a sample's block, which stand for a title and a sentence. */
export const SAMPLE_BAR_CLASS = 'h-1.5 rounded-full bg-white/30'

/** The arrow and the words in a corner of a sample. */
export const SAMPLE_CORNER_CLASS =
  'absolute right-2 bottom-1 flex items-center gap-1 text-xs text-neutral-200'

/** The pinned look of the Replay button in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_REPLAY_CLASS = {
  hover: 'border-white/40 bg-white/10',
  focus: 'border-white/20 bg-white/5 outline-2 outline-offset-2 outline-white',
  press: 'border-white/70 bg-white/5',
} as const

/** The shape of a sample of the Replay button: the button's shape without its paint, which a pinned state gives whole. */
export const SAMPLE_REPLAY_BASE_CLASS =
  'inline-flex h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium text-neutral-50'
