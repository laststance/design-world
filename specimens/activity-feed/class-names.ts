/**
 * The Tailwind classes of the activity feed specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`data-unread`, `aria-pressed`, `aria-disabled`) is written once: the sample carries the same
 * attribute.
 */

/** The ring the keyboard's focus draws on every control: a white outline that stands off its edge. */
const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * A button of the demo controls and of the feed's own actions: 44 px tall, dashed and dim while it has nothing to do
 * (`aria-disabled`, kept in the tab order), and answered by hover, press and the keyboard's ring.
 */
export const BUTTON_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 aria-disabled:border-dashed aria-disabled:border-white/15 aria-disabled:text-neutral-400 aria-pressed:border-white aria-pressed:bg-white/15 aria-pressed:hover:bg-white/20 aria-pressed:active:bg-white/25 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The shape of a sample of a button: its shape without its paint, which a pinned state gives whole. */
export const SAMPLE_BUTTON_BASE_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border px-4 text-sm font-medium text-neutral-50'

/** The pinned look of a button in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  hover: 'border-white/40 bg-white/10',
  focus: 'border-white/20 bg-white/5 outline-2 outline-offset-2 outline-white',
  press: 'border-white/70 bg-white/5',
} as const

/** A filter chip: a pill 44 px tall that is solid white while it is on (`aria-pressed`), and outlined while it is off. */
export const CHIP_CLASS = `inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-white/25 px-4 text-sm font-medium text-neutral-100 hover:border-white/50 hover:bg-white/10 active:bg-white/20 aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:hover:bg-neutral-100 aria-pressed:active:bg-neutral-300 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The row of chips. */
export const CHIP_ROW_CLASS = 'flex flex-wrap gap-2'

/** The status panel: the state's name and the live region. It keeps room for the longest sentence. */
export const STATUS_PANEL_CLASS =
  'min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20'

/** The box of the demo controls, which are no part of the pattern: they make the states happen on request. */
export const DEMO_BOX_CLASS =
  'flex flex-col gap-2 rounded-lg border border-dashed border-white/25 p-3'

/** The card the feed stands in. */
export const FEED_CARD_CLASS =
  'flex flex-col gap-3 rounded-xl border border-white/10 bg-neutral-900/50 p-3 sm:p-4'

/** The heading of a day group. */
export const DAY_HEADING_CLASS =
  'mb-2 text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** The list of one day's rows. */
export const ROW_LIST_CLASS = 'flex flex-col gap-2'

/**
 * One row of the feed. An unread row (`data-unread`) has a lighter border and a stronger surface, and the word Unread
 * beside its time, so the dot is never the only mark. A row that takes focus from the page, after a load or after the new
 * items are shown, draws the ring too.
 */
export const ROW_CLASS = `flex items-start gap-3 rounded-lg border border-white/10 bg-neutral-900/40 p-3 data-unread:border-sky-300/50 data-unread:bg-neutral-800 ${FOCUS_RING_CLASS}`

/** The initials of the person who did it: a picture, so it is hidden from assistive technology. */
export const AVATAR_CLASS =
  'grid size-9 shrink-0 place-items-center rounded-full bg-neutral-700 text-xs font-semibold text-neutral-50'

/** The words of a row: the sentence and the line of facts under it. */
export const ROW_TEXT_CLASS = 'min-w-0 flex-1'

/** The sentence of a row. Its actor is heavier, so that who did it reads first. */
export const SENTENCE_CLASS = 'text-sm break-words text-neutral-100'

/** The line of facts under the sentence: the time, the kind of event and, for an unread one, the word Unread. */
export const FACTS_CLASS = 'mt-0.5 text-xs text-neutral-300'

/** The word Unread in the facts. */
export const UNREAD_WORD_CLASS = 'font-semibold text-sky-200'

/**
 * The button that flips a row between read and unread: a 44 px target around a small dot. The dot is filled while the
 * row is unread and hollow once it is read, so the button stays where it is and keeps the keyboard.
 */
export const DOT_BUTTON_CLASS = `group -my-1 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10 active:bg-white/5 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The dot: solid sky while unread (`data-unread`), a hollow ring once read. */
export const DOT_CLASS =
  'block size-3 rounded-full border-2 border-neutral-400 group-data-unread:border-sky-300 group-data-unread:bg-sky-300'

/** The loading skeleton's row: the shape of a real row with the paint of a placeholder. */
export const SKELETON_ROW_CLASS =
  'flex items-start gap-3 rounded-lg border border-white/10 bg-neutral-900/40 p-3'

/** The pulse of the live skeleton, under no-preference motion only. The samples of the state key leave it out. */
export const SKELETON_PULSE_CLASS = 'motion-safe:animate-pulse'

/** A bar of the skeleton, which stands where a line of text will be. */
export const SKELETON_BAR_CLASS = 'block h-3 rounded-full bg-white/15'

/**
 * The slot that holds the banner's place above the list: one box 44 px tall (`h-11`) in every state of the feed, so that
 * the list under it does not move when new items arrive or are shown. What stands in it takes the whole box.
 */
export const NEW_ITEMS_SLOT_CLASS = 'h-11'

/**
 * The banner of new items: one full-width button that fills its slot. It is dashed and dim while a load is on its way
 * (`aria-disabled`), as Load earlier is, and keeps its place and the keyboard.
 */
export const BANNER_CLASS = `group flex h-full w-full items-center justify-center gap-2 rounded-lg border border-sky-300/60 bg-sky-950/60 px-4 text-sm font-medium text-sky-100 hover:bg-sky-900/70 active:bg-sky-950 aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-white/15 aria-disabled:bg-white/5 aria-disabled:text-neutral-400 aria-disabled:hover:bg-white/5 aria-disabled:active:bg-white/5 ${FOCUS_RING_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The words after the count on the banner: sky while the banner can be pressed, as dim as the rest while it cannot. */
export const BANNER_ACTION_CLASS =
  'font-normal text-sky-200 group-aria-disabled:text-neutral-400'

/** The line that stands in the slot while nothing waits: a quiet dashed box that says the feed is up to date. */
export const QUIET_LINE_CLASS =
  'flex h-full w-full items-center justify-center rounded-lg border border-dashed border-white/15 px-4 text-sm text-neutral-300'

/** The panel that says what a filter matched, a dashed box with a sentence. */
export const EMPTY_PANEL_CLASS =
  'rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-neutral-200'

/** The panel of a failed load: dashed and rose, with the words that name what failed and a button beside them. */
export const ERROR_PANEL_CLASS =
  'flex flex-col items-start gap-3 rounded-lg border border-dashed border-rose-400 bg-rose-950/40 p-3 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between'

/** The line at the end of the feed. */
export const END_LINE_CLASS = 'py-2 text-center text-sm text-neutral-300'

/** The row that holds the Load earlier button. */
export const LOAD_ROW_CLASS = 'flex justify-center'

/** The banner's shape in the narrow cell of the state key: the same look with less padding and smaller type. */
export const SAMPLE_BANNER_CLASS =
  'flex min-h-11 w-full items-center justify-center gap-1 rounded-lg border border-sky-300/60 bg-sky-950/60 px-2 text-xs font-medium text-sky-100'

/** The quiet line of the empty slot in the narrow cell of the state key: the same look with less padding and smaller type. */
export const SAMPLE_QUIET_LINE_CLASS =
  'flex min-h-11 w-full items-center justify-center rounded-lg border border-dashed border-white/15 px-2 text-xs text-neutral-300'

/** A button that is waiting, in the narrow cell of the state key: dashed and dim, as `aria-disabled` makes the real one. */
export const SAMPLE_WAITING_BUTTON_CLASS =
  'inline-flex h-11 items-center justify-center rounded-md border border-dashed border-white/15 bg-white/5 px-2 text-xs font-medium text-neutral-400'

/** The panel of a failed load in the narrow cell of the state key. */
export const SAMPLE_ERROR_PANEL_CLASS =
  'flex flex-col items-start gap-2 rounded-lg border border-dashed border-rose-400 bg-rose-950/40 p-2 text-xs text-rose-100'

/** A mini row of the feed in the narrow cell of the state key, with the surface of a read row. */
export const SAMPLE_ROW_CLASS =
  'flex items-center gap-2 rounded-lg border border-white/10 bg-neutral-900/40 px-2 text-xs text-neutral-100 data-unread:border-sky-300/50 data-unread:bg-neutral-800'

/** The place of a dot in a mini row: the dot's own size, without the 44 px target of the real button. */
export const SAMPLE_DOT_SLOT_CLASS =
  'group inline-flex size-11 shrink-0 items-center justify-center'
