/**
 * The Tailwind classes of the copy button specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The look of each phase is told by the button's own `data-phase` attribute, so it is written once and the pinned samples
 * of the state key carry the same attribute. A look that only the pointer or the keyboard makes (`hover:`, `active:`,
 * `focus-visible:`) is written twice on purpose: once behind its own selector on the real button, and once pinned as plain
 * classes on a sample, because a Tailwind class has to appear whole in a source file.
 */

/** The shape every copy button shares: 44 px tall, with the glyph in the middle. The two kinds add their width. */
const COPY_SHAPE_CLASS =
  'relative inline-flex h-11 shrink-0 select-none items-center justify-center gap-2 rounded-md border text-sm font-medium'

/**
 * What a phase looks like on the real button: idle answers the pointer; copying is quiet and shows a busy cursor; copied
 * is green; failed is rose; and a disabled button is dashed and dim. Every phase also has a word or a glyph, so colour is
 * never the only sign.
 */
const COPY_PHASE_CLASS =
  'border-white/20 bg-white/5 text-neutral-100 data-[phase=idle]:hover:bg-white/10 data-[phase=idle]:active:brightness-[0.82] data-[phase=copying]:cursor-progress data-[phase=copying]:text-neutral-300 data-[phase=copied]:border-emerald-400/60 data-[phase=copied]:bg-emerald-400/15 data-[phase=copied]:text-emerald-200 data-[phase=failed]:border-rose-400/60 data-[phase=failed]:bg-rose-400/15 data-[phase=failed]:text-rose-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent data-disabled:text-neutral-400 motion-safe:transition-colors motion-safe:duration-150'

/** The icon-only copy button: a 44 px square, so that its target is the same in every phase. */
export const ICON_COPY_CLASS = `${COPY_SHAPE_CLASS} w-11 ${COPY_PHASE_CLASS}`

/**
 * The labelled copy button: a fixed width wide enough for its longest words ("Copy failed"), so that it keeps its
 * size while the words change and the row under a pointer does not move. The glyph comes before the words, so its side
 * (`pl-2.5`) has 2px less room than the words' side (`pr-3`). The width is fixed, so the button does not grow: the glyph
 * and the words stand 1px nearer the glyph's side.
 */
export const LABEL_COPY_CLASS = `${COPY_SHAPE_CLASS} w-40 pl-2.5 pr-3 ${COPY_PHASE_CLASS}`

/** The pinned look of each state, for the samples of the state key: the whole look of the state, beside the shape. */
export const PINNED_COPY_CLASS = {
  rest: 'border-white/20 bg-white/5 text-neutral-100',
  hover: 'border-white/20 bg-white/10 text-neutral-100',
  focus:
    'border-white/20 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
  press: 'border-white/20 bg-white/20 text-neutral-100',
  copying: 'border-white/20 bg-white/5 text-neutral-300',
  copied: 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200',
  failed: 'border-rose-400/60 bg-rose-400/15 text-rose-200',
  disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
} as const

/** A button on a sample of the state key: the shape of the real one at the width of its words, for looking at. */
export const SAMPLE_COPY_CLASS =
  'inline-flex h-11 select-none items-center justify-center gap-2 rounded-md border pl-2.5 pr-3 text-sm font-medium'

/** The code block: the command in a quiet box, with room at its end for the corner button. */
export const CODE_BLOCK_CLASS =
  'relative flex items-start gap-2 rounded-lg border border-white/10 bg-neutral-950 p-2 pl-3'

/** The command's text: monospace, wrapping inside the box and never widening it. */
export const CODE_TEXT_CLASS =
  'min-w-0 flex-1 py-2.5 font-mono text-[13px] leading-5 break-normal whitespace-pre-wrap text-neutral-100 selection:bg-sky-400/40'

/** The row that holds a field and its button side by side, and drops the button under the field on a phone. */
export const FIELD_ROW_CLASS = 'flex flex-wrap items-center gap-2'

/** The read-only field that holds a link or a code: 44 px tall, with a visible ring while it has the focus. */
export const LINK_FIELD_CLASS =
  'h-11 min-w-0 flex-1 basis-56 rounded-lg border border-white/20 bg-neutral-950 px-3 font-mono text-[13px] text-ellipsis text-neutral-100 selection:bg-sky-400/40 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The line under a button that says in words what the last press did; it keeps its height while it is empty. */
export const RESULT_LINE_CLASS = 'min-h-5 text-sm text-neutral-200'

/**
 * An invisible copy of one answer of the result line, laid out in the line's cell so that the line is as tall as its
 * longest answer from the start; its words are painted by `content`, so the page holds no second copy of a sentence.
 */
export const RESULT_RESERVE_CLASS =
  'invisible col-start-1 row-start-1 min-h-5 text-sm before:content-[attr(data-sentence)]'

/** The quiet button of the page that makes a code. */
export const MAKE_CODE_CLASS =
  'inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-transparent px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The words beside the "Make a code" button, which say why the copy button is off or on. */
export const NOTE_CLASS = 'text-sm text-neutral-300'

/** The small heading of one section of the page. */
export const SECTION_HEADING_CLASS = 'text-sm font-semibold text-neutral-50'

/** The row of the page's switch: its words beside it, 44 px tall so that a finger has a target. */
export const SWITCH_LABEL_CLASS =
  'group/row inline-flex min-h-11 cursor-pointer items-center gap-3 self-start rounded-lg pe-3 text-sm font-medium text-neutral-100 hover:bg-white/5 hover:text-white active:bg-black/30 active:text-neutral-200 motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out'

/** The switch itself, 44 px tall and 64 px wide; the track and the thumb are drawn inside it. */
export const SWITCH_CLASS =
  'group inline-flex h-11 w-16 shrink-0 cursor-pointer items-center justify-center rounded-md outline-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The switch's track: grey while it is off, white while it is on. */
export const SWITCH_TRACK_CLASS =
  'flex h-7 w-12 items-center rounded-full border border-white/30 bg-neutral-800 px-0.5 group-hover:border-white/60 group-hover/row:border-white/60 group-active:brightness-[.82] group-active/row:brightness-[.82] group-data-checked:border-white group-data-checked:bg-white group-data-checked:group-hover:bg-neutral-100 group-data-checked:group-hover/row:bg-neutral-100 group-data-checked:group-active:bg-neutral-300 group-data-checked:group-active/row:bg-neutral-300 motion-safe:transition-[background-color,border-color,filter] motion-safe:duration-150 motion-safe:ease-out'

/** The switch's thumb: slides to the right while the switch is on. */
export const SWITCH_THUMB_CLASS =
  'block size-5 rounded-full bg-white group-data-checked:translate-x-5 group-data-checked:bg-neutral-950 motion-safe:transition-transform motion-safe:duration-150'
