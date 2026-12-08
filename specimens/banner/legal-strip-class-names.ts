/**
 * The Tailwind classes of the legal strip specimen (Banner, Legal strip with a dismiss). Only that specimen loads this
 * file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The grid whose one cell holds the strip and the slot that takes its place, so that closing moves nothing below. */
export const STACK_CLASS = 'grid'

/**
 * The strip: a tinted band across the top of the page. Under 64rem it is a grid of two columns, so that the text takes
 * the first line with the close control at its end and the links take the line under them (the close control never
 * drops to the end of the links row, as the key's sample has it); from 64rem it is a single row of text, links and close.
 */
export const STRIP_CLASS =
  'col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 bg-violet-100 px-4 py-2 text-neutral-900 md:px-8 lg:flex lg:flex-wrap lg:items-center'

/** The text of the strip: small, dark on the tint, with a width of its own so that it wraps beside the links from 64rem. */
export const STRIP_TEXT_CLASS =
  'col-start-1 row-start-1 min-w-0 text-sm leading-5 text-pretty lg:max-w-[36rem] lg:flex-[1_1_18rem]'

/** The row of links under or beside the text: a list, never links inside the sentence. */
export const LINK_LIST_CLASS =
  'col-span-2 flex min-w-0 flex-wrap lg:flex-[0_1_auto]'

/** One link of the row: 40 px tall with a mouse and 44 px with a finger, underlined, lit under the pointer. */
export const STRIP_LINK_CLASS =
  'group inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-11 items-center rounded-md px-2 text-sm font-medium text-neutral-900 hover:bg-black/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The words of a link: underlined 3 px under them, and giving a little under the press where motion is welcome. */
export const STRIP_LINK_WORDS_CLASS =
  'underline decoration-1 underline-offset-4 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The place the strip's close control stands in: at the end of the first line, whatever the width. */
export const CLOSE_PLACE_CLASS = 'col-start-2 row-start-1 ms-auto shrink-0'

/** The slot that stands where the closed strip was: a quiet dashed box with the choice's words and the way back. */
export const SLOT_CLASS =
  'col-start-1 row-start-1 m-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-white/20 px-4 py-2 text-sm text-neutral-300 md:mx-8'

/** A part of the stack that is not the one on show: out of sight and out of reach, but still holding its room. */
export const OFF_CLASS = 'invisible opacity-0'

/**
 * The fade that the strip and its slot cross over in when the choice is made or forgotten: 200 ms under
 * `no-preference` on the opacity, and on `visibility`, which flips at the end of a leave and at the start of an
 * arrival, so that the part that leaves stays drawn while it fades and is out of reach from its first frame
 * (`DESIGN.md`, "A popup leaves as it enters"). Under `reduce` the swap is one frame.
 */
export const FADE_CLASS =
  'motion-safe:transition-[opacity,visibility] motion-safe:duration-200 motion-safe:ease-out'

/** One draft of the page's list. */
export const DRAFT_ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-900 px-4 py-3 text-sm text-neutral-100'

/** The sample of the state key: a small picture of a strip, on the key's own ground. */
export const SAMPLE_STRIP_CLASS =
  'flex w-full flex-col gap-1 rounded-md bg-violet-100 p-2 text-xs text-neutral-900'

/** The links of a sample strip. */
export const SAMPLE_LINKS_CLASS = 'flex flex-wrap gap-x-3 gap-y-1'

/** One link of a sample strip. */
export const SAMPLE_LINK_CLASS =
  'rounded px-1 font-medium underline underline-offset-2'

/** The ring a sample link or close holds in the focus state, dark because the strip is light. */
export const SAMPLE_DARK_RING_CLASS =
  'outline-2 outline-offset-2 outline-neutral-900'

/** The sample of the slot that stands where the closed strip was. */
export const SAMPLE_SLOT_CLASS =
  'block w-full rounded-md border border-dashed border-white/20 p-2 text-xs text-neutral-300'

/** The close control of a sample strip: a circle with a cross, held in a state. */
export const SAMPLE_CLOSE_CLASS =
  'ms-auto inline-flex size-8 shrink-0 items-center justify-center rounded-full text-neutral-900'
