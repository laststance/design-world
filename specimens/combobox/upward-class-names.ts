import { FOOT_FADE_ON_NEUTRAL_950_CLASS } from '../shared/foot-fade-class-names.ts'

/**
 * The Tailwind classes of the Combobox specimen whose list opens upward and adds chips: the panel, its chips, the input
 * with its plus button, the list and the pinned looks of the key of states. Only that specimen loads this file, so a
 * build that shows none of it holds no rule of these classes. A Tailwind class has to appear whole in a source file, so
 * each state's classes are written out in full. Every movement sits behind `motion-safe:` and every hover behind
 * `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/** The page: the panel and the key. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The panel: a narrow tool panel whose input is pinned at its foot. */
export const PANEL_CLASS =
  'relative flex h-[27rem] w-full max-w-[23.5rem] flex-col rounded-xl border border-white/10 bg-neutral-900'

/** The panel's head. */
export const PANEL_HEAD_CLASS =
  'flex h-12 shrink-0 items-center border-b border-white/10 px-3'

/** The panel's heading. */
export const PANEL_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The room for chips: it keeps its height, so adding a chip moves nothing. */
export const CHIP_AREA_CLASS = 'flex flex-1 flex-wrap content-start gap-2 p-3'

/** One chip: the check box that turns the item on and off, and the button that removes it. */
export const CHIP_CLASS =
  'inline-flex items-center rounded-lg border border-white/15 bg-neutral-800 text-neutral-50'

/** The chip's check box and name: the whole of it is the target. */
export const CHIP_TOGGLE_CLASS =
  'group inline-flex h-10 any-pointer-coarse:h-11 cursor-default items-center gap-2 rounded-l-lg pr-2 pl-3 [font-family:Geist_Mono,monospace] leading-5 text-sm select-none hover:bg-white/10 active:brightness-[0.82] data-unchecked:text-neutral-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The drawn box of a chip: it holds a check mark while the item is on. */
export const CHIP_MARK_CLASS =
  'inline-flex size-5 shrink-0 items-center justify-center rounded border border-white/50 bg-neutral-950 text-sky-300 group-data-checked:border-sky-300'

/** The button that removes a chip. */
export const CHIP_REMOVE_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 w-10 any-pointer-coarse:w-11 items-center justify-center rounded-r-lg text-neutral-300 hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The panel's foot: the label, the readout and the input. */
export const FOOT_CLASS = 'relative shrink-0 border-t border-white/10 p-3'

/** The row of the label and the readout. */
export const LABEL_ROW_CLASS =
  'mb-2 flex items-center justify-between gap-2 text-xs'

/** The input's label. */
export const LABEL_CLASS = 'font-semibold text-neutral-100'

/** The readout beside the label. */
export const READOUT_CLASS = 'text-neutral-300 tabular-nums'

/** The row of the input and its plus button. */
export const INPUT_ROW_CLASS = 'flex items-center gap-2'

/** The input: mono, 44 px high on a touch screen. */
export const INPUT_CLASS =
  'h-10 any-pointer-coarse:h-11 w-full min-w-0 flex-1 rounded-md border border-white/25 bg-neutral-950 px-3 [font-family:Geist_Mono,monospace] leading-5 text-sm text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white'

/** The plus button: always in its slot, so that the input never changes width; hidden until the input holds text. */
export const PLUS_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 shrink-0 items-center justify-center rounded-md bg-sky-300 text-neutral-950 hover:bg-sky-200 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white data-empty:invisible motion-safe:transition-[filter,background-color]'

/** The list: it opens upward from the panel's foot, above the label, capped at 224 px and scrolling inside. */
export const LIST_CLASS = `absolute inset-x-3 bottom-full mb-2 max-h-56 overflow-y-auto rounded-[9px] border border-white/20 bg-neutral-950 p-1 shadow-[0_-12px_32px_rgb(0_0_0/0.5)] ${FOOT_FADE_ON_NEUTRAL_950_CLASS}`

/** One row: an icon, the name in mono and what it does at the right. */
export const ROW_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-[46px] cursor-default items-center gap-2 rounded px-2 text-sm text-neutral-50 select-none hover:bg-white/10 active:brightness-[0.82] aria-selected:bg-white/15 aria-selected:hover:bg-white/25 aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-white/70 motion-safe:transition-[filter,background-color]'

/** The name in a row. */
export const ROW_NAME_CLASS = '[font-family:Geist_Mono,monospace] leading-5'

/** The effect in a row, at the right. */
export const ROW_EFFECT_CLASS =
  'ml-auto text-right [font-family:Geist_Mono,monospace] leading-4 text-xs text-neutral-300'

/** The line that says what the last action did (a live region). */
export const NOTE_CLASS = 'min-h-5 text-sm text-neutral-200'

/** A sample input of the key. */
export const SAMPLE_INPUT_CLASS =
  'flex h-10 items-center rounded-md border border-white/25 bg-neutral-950 px-3 [font-family:Geist_Mono,monospace] leading-5 text-sm text-neutral-50'

/** A sample input of the key that the keyboard is on. */
export const SAMPLE_FOCUSED_INPUT_CLASS = `${SAMPLE_INPUT_CLASS} outline-2 outline-offset-1 outline-white`

/** A sample list of the key. */
export const SAMPLE_LIST_CLASS =
  'mb-1 rounded-[9px] border border-white/20 bg-neutral-950 p-1'

/** A sample row of the key. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-8 items-center gap-2 rounded px-2 py-1 text-sm whitespace-nowrap text-neutral-50'

/** The effect under a sample row's name: the rows of the key are narrow, so the effect stands under the name. */
export const SAMPLE_EFFECT_CLASS =
  '[font-family:Geist_Mono,monospace] text-xs leading-4 text-neutral-300'

/** A sample row, pinned as highlighted. */
export const SAMPLE_CHOSEN_ROW_CLASS = `${SAMPLE_ROW_CLASS} bg-white/15 outline-2 -outline-offset-2 outline-white/70`

/** A sample plus button. */
export const SAMPLE_PLUS_CLASS =
  'inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-sky-300 text-neutral-950'

/** The shared shape of a sample chip of the key, without its text colour. */
const SAMPLE_CHIP_BASE_CLASS =
  'inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-neutral-800 px-3 [font-family:Geist_Mono,monospace] leading-5 text-sm'

/** A sample chip that is on. */
export const SAMPLE_CHIP_CLASS = `${SAMPLE_CHIP_BASE_CLASS} text-neutral-50`

/** A sample chip that is off. */
export const SAMPLE_CHIP_OFF_CLASS = `${SAMPLE_CHIP_BASE_CLASS} text-neutral-300`

/** A sample box of a chip. */
export const SAMPLE_MARK_CLASS =
  'inline-flex size-5 items-center justify-center rounded border border-white/50 bg-neutral-950 text-sky-300'
