/**
 * The Tailwind classes of the Inline autocomplete specimen: the page, the field with its painted selection, the list
 * under the caret and the pinned looks of the key of states. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes. A Tailwind class has to appear whole in a source file, so each state's
 * classes are written out in full. Every movement sits behind `motion-safe:` and every hover behind `hover:`, which
 * Tailwind answers only for a pointer that hovers.
 */

/** The page: the heading, the field and the key. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The page's one headline. */
export const TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The sentences that say what to try. */
export const LEAD_CLASS = 'text-sm text-neutral-300'

/** The box that holds the field and hangs the list under it. */
export const FIELD_BOX_CLASS = 'relative w-full max-w-xl'

/**
 * The room round the field box: it keeps the height of the longest list under the field (the field's 46px, the 4px gap,
 * then eight rows of 40px with a mouse or 46px under a finger, the list's 4px padding and 1px edge on each side and its
 * 22px note), so that the list the page arrives with covers nothing of the States key under it and the key does not move
 * when the list grows or shuts (the visual scan of production, `v1-scan-P03-4`).
 */
export const LIST_ROOM_CLASS = 'min-h-[402px] any-pointer-coarse:min-h-[450px]'

/**
 * The field's ground and border. The text of the field stays the browser's own; behind it the mirror paints the
 * selection, so the guess shows even while the field has no focus.
 */
export const FIELD_SURFACE_CLASS =
  'relative h-[46px] w-full rounded-md border border-white/25 bg-neutral-950'

/** The real field: transparent over the mirror, in the face whose letters are all 9 px wide. */
export const INPUT_CLASS =
  'absolute inset-0 h-full w-full rounded-md bg-transparent px-3 [font-family:Geist_Mono,monospace] leading-6 text-[15px] text-neutral-50 caret-white selection:bg-sky-800 selection:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The mirror under the field: the same text in the same place, drawn only to give the guess its selection colour. */
export const MIRROR_CLASS =
  'pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3 [font-family:Geist_Mono,monospace] text-[15px] leading-6 whitespace-pre text-transparent'

/** The guess in the mirror and in a pinned sample: the selection's colour, which the real field's selection shares. */
export const GUESS_MARK_CLASS = 'bg-sky-800 text-transparent'

/** The guess in a pinned sample, where the words show: the same colour with the text drawn. */
export const SAMPLE_GUESS_CLASS = 'bg-sky-800 text-white'

/** The list that hangs under the word being typed. */
export const LIST_BOX_CLASS =
  'absolute top-full z-10 mt-1 w-52 rounded-[10px] border border-white/15 bg-neutral-900 p-1 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/** One row of the list: 40 px with a mouse, 44 px under a finger, and a line round the highlighted one. */
export const ROW_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-[46px] cursor-default items-center rounded px-2 [font-family:Geist_Mono,monospace] leading-6 text-[15px] text-neutral-50 select-none hover:bg-white/10 active:brightness-[0.82] aria-selected:bg-white/15 aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-white/70 motion-safe:transition-[filter,background-color]'

/** The part of a row that the reader typed: quieter than the part the list adds. */
export const TYPED_PART_CLASS = 'text-neutral-300'

/** The small line under the list that says which rows show. */
export const WINDOW_NOTE_CLASS = 'px-2 pt-1 pb-0.5 text-xs text-neutral-300'

/** The line that says in words how many completions there are (a live region). */
export const STATUS_CLASS = 'min-h-5 text-sm text-neutral-200'

/** The keys that the field answers to. */
export const KEYS_CLASS = 'text-sm text-neutral-300'

/** A sample field of the key: the field's look without an input, held still. */
export const SAMPLE_FIELD_CLASS =
  'flex h-11 items-center rounded-md border border-white/25 bg-neutral-950 px-3 [font-family:Geist_Mono,monospace] text-[15px] leading-6 whitespace-pre text-neutral-50'

/** A sample field of the key that the keyboard is on. */
export const SAMPLE_FOCUSED_FIELD_CLASS = `${SAMPLE_FIELD_CLASS} outline-2 outline-offset-2 outline-white`

/** A sample list of the key: the list's look in the column of its sample. */
export const SAMPLE_LIST_CLASS =
  'mt-1 w-40 rounded-[10px] border border-white/15 bg-neutral-900 p-1'

/** A sample row of the key. */
export const SAMPLE_ROW_CLASS =
  'flex min-h-8 items-center rounded px-2 [font-family:Geist_Mono,monospace] leading-6 text-[15px] text-neutral-50'

/** A sample row of the key, pinned as the highlighted one. */
export const SAMPLE_CHOSEN_ROW_CLASS = `${SAMPLE_ROW_CLASS} bg-white/15 outline-2 -outline-offset-2 outline-white/70`

/** The sample's words under the field, in the status line's look. */
export const SAMPLE_NOTE_CLASS = 'mt-1 text-xs text-neutral-300'
