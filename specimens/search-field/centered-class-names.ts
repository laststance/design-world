/**
 * The Tailwind classes of the Search field specimen with a centred field and an Enter hint: the stage with its blurred
 * backdrop, the field, the key-hint button inside it and the pinned looks of the key of states. Only that specimen loads
 * this file, so a build that shows none of it holds no rule of these classes. A Tailwind class has to appear whole in a
 * source file, so each state's classes are written out in full. Every movement sits behind `motion-safe:` and every hover
 * behind `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/** The page: the stage and the key. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The stage: a home screen with a blurred backdrop, whose one sharp thing is the field. */
export const STAGE_CLASS =
  'relative isolate min-h-[26rem] overflow-hidden rounded-[28px] border border-white/10 bg-neutral-950'

/** The made-up page under the blur: soft colour fields. It is a picture, drawn with no text. */
export const BACKDROP_CLASS =
  'absolute inset-0 -z-20 bg-[radial-gradient(circle_at_20%_25%,#1d4f6e,transparent_45%),radial-gradient(circle_at_80%_30%,#6b3b2f,transparent_40%),radial-gradient(circle_at_50%_85%,#3f5a2b,transparent_45%)]'

/** The made-up navigation pill and headline bars of the page under the blur. */
export const BACKDROP_SHAPE_CLASS = 'absolute rounded-full bg-white/40'

/** The blur over the backdrop, with a dark tint, so that the field is the one thing that stays sharp. */
export const BLUR_CLASS =
  'absolute inset-0 -z-10 bg-neutral-950/55 backdrop-blur-xl'

/** The content over the blur: the field and what a search found, at a fixed distance from the top. */
export const CONTENT_CLASS =
  'relative flex flex-col items-center px-2 pt-24 pb-8'

/** The field's frame: as wide as the stage allows, up to 760 px. */
export const FIELD_FRAME_CLASS = 'relative w-full max-w-[47.5rem]'

/** The input: rounded, with an outline that turns blue while it has the focus, and room at its right for the hint. */
export const INPUT_CLASS =
  'h-14 w-full rounded-xl border border-white/20 bg-neutral-900/80 pr-24 pl-4 text-base text-neutral-50 placeholder:text-neutral-400 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-search-cancel-button]:appearance-none motion-safe:transition-colors'

/** The place of the hint inside the field's right end. */
export const HINT_SLOT_CLASS = 'absolute inset-y-0 right-3 flex items-center'

/**
 * The Enter hint: a key cap that is also the submit button. Its drawn size is 56 by 32 px and its press reaches 44 px
 * through a stretched `::after`. It is dim while the field is empty (`aria-disabled`) and ready once there is text.
 */
export const HINT_CLASS =
  'group relative inline-flex h-8 min-w-14 items-center justify-center rounded-md border border-white/20 bg-white/10 px-2 text-[13px] font-medium text-neutral-300 select-none after:absolute after:-inset-2 after:content-[""] hover:bg-white/20 active:brightness-[0.82] aria-[disabled=false]:bg-white/25 aria-[disabled=false]:text-neutral-50 aria-[disabled=false]:hover:bg-white/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color,color]'

/** The words on the key cap, which give a little when it is pressed. */
export const HINT_FACE_CLASS = 'motion-safe:group-active:scale-[0.96]'

/** The line that says what a search found (a live region). */
export const STATUS_CLASS = 'mt-4 min-h-6 text-sm text-neutral-100'

/** The list of pages a search found. */
export const RESULT_LIST_CLASS =
  'mt-2 w-full max-w-[47.5rem] divide-y divide-white/10 rounded-xl border border-white/15 bg-neutral-900/80'

/** One found page: its title and its section. */
export const RESULT_ROW_CLASS =
  'flex min-h-11 items-center justify-between gap-3 px-4 text-sm text-neutral-50'

/** The section of a found page. */
export const RESULT_SECTION_CLASS = 'text-xs text-neutral-300'

/** The shared shape of a sample field of the key, without its border colour. */
const SAMPLE_FIELD_BASE_CLASS =
  'relative flex h-14 items-center rounded-xl border bg-neutral-900/80 pr-3 pl-4 text-base text-neutral-50'

/** A sample field of the key: the field's look without an input, held still. */
export const SAMPLE_FIELD_CLASS = `${SAMPLE_FIELD_BASE_CLASS} border-white/20`

/** A sample field of the key that has the focus: a blue border and the white ring. */
export const SAMPLE_FOCUSED_FIELD_CLASS = `${SAMPLE_FIELD_BASE_CLASS} border-sky-400 outline-2 outline-offset-2 outline-white`

/** The placeholder of a sample field. */
export const SAMPLE_PLACEHOLDER_CLASS = 'text-neutral-400'

/** A sample hint while the field is empty. */
export const SAMPLE_HINT_DIM_CLASS =
  'ml-auto inline-flex h-8 min-w-14 items-center justify-center rounded-md border border-white/20 bg-white/10 px-2 text-[13px] font-medium text-neutral-300'

/** A sample hint once there is text. */
export const SAMPLE_HINT_READY_CLASS =
  'ml-auto inline-flex h-8 min-w-14 items-center justify-center rounded-md border border-white/20 bg-white/25 px-2 text-[13px] font-medium text-neutral-50'

/** A sample hint under a press: darker, with its words giving a little. */
export const SAMPLE_HINT_PRESSED_CLASS =
  'ml-auto inline-flex h-8 min-w-14 items-center justify-center rounded-md border border-white/20 bg-white/25 px-2 text-[13px] font-medium text-neutral-50 brightness-[0.82]'

/** A sample line of results. */
export const SAMPLE_RESULT_CLASS = 'mt-2 text-sm text-neutral-100'
