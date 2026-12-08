/**
 * The Tailwind classes of the drag and drop specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that the list marks with an attribute (`data-status`, `aria-pressed`) is written once: the sample of the key
 * carries the same attribute. A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is
 * written twice, once behind its own selector on the real grip and once pinned as plain classes on the sample.
 */

/** The list of the tasks. */
export const LIST_CLASS = 'flex flex-col'

/** The place of a task in the list: the row, and the landing line that lies in the gap before it or after it. */
export const SLOT_CLASS = 'relative pb-2 last:pb-0'

/**
 * A task's row: 48px tall, a grip and the words. While the task is in hand (`data-status="held"`) the row stays in its
 * place as a dashed slot, so that the list keeps its shape; the row that a drop just moved (`dropped`) keeps a blue edge
 * until the next lift.
 */
export const ROW_CLASS =
  'flex min-h-12 w-full select-none items-center gap-2 rounded-[10px] border border-white/10 bg-neutral-900 ps-1 pe-3 text-sm font-medium text-neutral-50 data-[status=held]:border-dashed data-[status=held]:border-white/40 data-[status=held]:bg-transparent data-[status=held]:text-neutral-300 data-[status=dropped]:border-blue-300 data-[status=dropped]:bg-blue-950 motion-safe:transition-colors motion-safe:duration-150'

/** The words of a row: they take the room the grip leaves. */
export const ROW_TITLE_CLASS = 'min-w-0 flex-1'

/**
 * The grip: a button 40px square with a mouse and 44px under a finger, which is the one place a drag starts. Its
 * `touch-action` is none, so that a finger that starts here drags the row and a finger anywhere else scrolls the page.
 * A shade lighter under the pointer, a shade stronger while pressed, a white outline for the keyboard, and the lifted look
 * while the row is in hand (`aria-pressed`).
 */
export const GRIP_CLASS =
  'flex size-10 any-pointer-coarse:size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-neutral-400 hover:bg-white/10 hover:text-neutral-100 active:brightness-[0.82] aria-pressed:cursor-grabbing aria-pressed:bg-white/20 aria-pressed:text-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The word of a row's state (Picked up, Moved, Locked): a word, never a colour alone. */
export const STATUS_WORD_CLASS =
  'shrink-0 rounded-sm border border-white/30 px-1.5 text-xs font-medium text-neutral-100'

/** What the live and sample landing lines share: a blue bar with a round dot at its start. */
const INSERT_LINE_BASE_CLASS =
  'pointer-events-none h-1 rounded-full bg-blue-300 before:absolute before:-top-1 before:-left-0.5 before:size-3 before:rounded-full before:bg-blue-300 before:content-[""]'

/** The landing line: a bar in the gap where the item in hand would land, with a dot at its start. */
export const INSERT_LINE_CLASS = `absolute inset-x-0 ${INSERT_LINE_BASE_CLASS}`

/** The landing line in the state key's sample: positioned relative to itself so its end-dot sits on the line's own start. */
export const SAMPLE_INSERT_LINE_CLASS = `relative w-full -my-1.5 ${INSERT_LINE_BASE_CLASS}`

/** The copy of a row that follows the pointer while the row is dragged: above everything, and out of the pointer's way. */
export const GHOST_CLASS =
  'pointer-events-none fixed top-0 left-0 z-50 flex items-center gap-2 rounded-[10px] border border-blue-300 bg-blue-950 ps-1 pe-3 text-sm font-medium text-neutral-50 shadow-2xl shadow-black/60'

/** The room that a pinned sample's row takes, the same as a real row's. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-12 w-full select-none items-center gap-2 rounded-[10px] border border-white/10 bg-neutral-900 ps-1 pe-3 text-sm font-medium text-neutral-50'

/** The pinned look of a sample's grip in each state the pointer and the keyboard make; the plain classes the real grip's selectors apply. */
export const PINNED_GRIP_CLASS = {
  rest: 'text-neutral-400',
  hover: 'bg-white/10 text-neutral-100',
  focus: 'text-neutral-400 outline-2 -outline-offset-2 outline-white',
} as const

/** The shape of a sample's grip: the same box as the real one. */
export const SAMPLE_GRIP_CLASS =
  'flex size-10 shrink-0 items-center justify-center rounded-md'

/** A drop zone in the key: a dashed or solid panel that says yes or no in words. */
const ZONE_CLASS =
  'flex min-h-24 items-center justify-center gap-3 rounded-xl border-2 p-3 text-center text-sm font-semibold'

/** The zone that accepts: a solid blue edge and a tick. */
export const ZONE_YES_CLASS = `${ZONE_CLASS} border-blue-300 bg-blue-950 text-neutral-50`

/** The zone that refuses: a dashed rose edge and a cross. */
export const ZONE_NO_CLASS = `${ZONE_CLASS} border-dashed border-rose-300 bg-rose-950 text-rose-100`

/** The round mark at the start of a zone's words. */
export const ZONE_MARK_CLASS =
  'flex size-6 shrink-0 items-center justify-center rounded-full bg-current'

/** The pinned lifted row of the key's "Picked up" and "Dragging" samples: the ghost without its position. */
export const SAMPLE_GHOST_CLASS =
  'flex min-h-12 w-full items-center gap-2 rounded-[10px] border border-blue-300 bg-blue-950 ps-1 pe-3 text-sm font-medium text-neutral-50 shadow-2xl shadow-black/60'

/** The pinned dashed slot of a row in hand. */
export const SAMPLE_SLOT_CLASS =
  'flex min-h-12 w-full items-center gap-2 rounded-[10px] border border-dashed border-white/40 ps-1 pe-3 text-sm font-medium text-neutral-300'

/** The pinned row that a drop just moved. */
export const SAMPLE_DROPPED_CLASS =
  'flex min-h-12 w-full items-center gap-2 rounded-[10px] border border-blue-300 bg-blue-950 ps-1 pe-3 text-sm font-medium text-neutral-50'

/** The pinned locked row: dashed and dim, with no grip to press. */
export const SAMPLE_LOCKED_CLASS =
  'flex min-h-12 w-full items-center gap-3 rounded-[10px] border border-dashed border-white/25 bg-neutral-900 px-3 text-sm font-medium text-neutral-300'
