/**
 * The Tailwind classes of the advanced search specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string; the end-to-end spec
 * compares the colours of each sample with those of the real control in the same state. A look that a `data-`
 * attribute holds (`data-invalid`, `data-filled`, `data-disabled`) is written once: the sample carries the same
 * attribute.
 */

/** The shape every look of a text field, a number field, a date field and the select share. */
export const FIELD_BASE_CLASS =
  'block h-10 any-pointer-coarse:h-12 w-full min-w-0 rounded-md border bg-neutral-950 px-3 text-sm any-pointer-coarse:text-base text-neutral-50 [color-scheme:dark]'

/**
 * The real fields: a quiet border that brightens once the field holds something, under the pointer and with the
 * keyboard in it, and turns red when the field has a problem.
 */
export const FIELD_CLASS =
  'border-white/25 placeholder:text-neutral-400 hover:border-white/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-filled:border-white/45 data-invalid:border-rose-400 data-invalid:hover:border-rose-300 motion-safe:transition-colors motion-safe:duration-150'

/**
 * A date field's own text, in the two engines that draw it as `::-webkit-datetime-edit`: set in the middle of the box's
 * height, where WebKit set it at the box's top, and hidden while the field is empty (`data-empty`) and the keyboard is
 * not in it, where WebKit drew today's date in grey as if it were chosen (#685) and {@link DATE_HINT_CLASS} says the
 * field is empty instead. The third engine reads neither rule and draws its own hint of the date's form. It reads the
 * focus by `:focus`: WebKit gives a date field the focus without a focus event that the page's script sees.
 */
export const DATE_FIELD_CLASS =
  'peer [&::-webkit-datetime-edit]:inline-flex [&::-webkit-datetime-edit]:h-full [&::-webkit-datetime-edit]:items-center [&[data-empty]:not(:focus)::-webkit-datetime-edit]:opacity-0'

/**
 * The hint over an empty date field while the keyboard is elsewhere, where the field's own text is hidden
 * ({@link DATE_FIELD_CLASS}): at the place and in the size of the field's text, in the placeholder's grey. An engine that
 * has no `::-webkit-datetime-edit` draws its own hint, so it never shows this one.
 */
export const DATE_HINT_CLASS =
  'pointer-events-none absolute inset-y-0 left-3.25 hidden items-center text-sm any-pointer-coarse:text-base text-neutral-400 [@supports_selector(::-webkit-datetime-edit)]:peer-[[data-empty]:not(:focus)]:flex'

/** The pinned look of a field in each state, for the samples of the state key. */
export const PINNED_FIELD_CLASS = {
  rest: 'border-white/25',
  hover: 'border-white/60',
  focus: 'border-white/25 outline-2 outline-offset-2 outline-white',
  filled: 'border-white/45',
  invalid: 'border-rose-400',
} as const

/** The query line: a field that holds code, which wraps on a narrow screen. */
export const LINE_CLASS =
  'block min-h-24 w-full resize-none rounded-md border border-white/25 bg-neutral-950 px-3 py-2 font-mono text-[13px] any-pointer-coarse:text-base leading-6 text-neutral-50 placeholder:text-neutral-400 hover:border-white/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-invalid:border-rose-400 motion-safe:transition-colors motion-safe:duration-150'

/** The label of a field. */
export const LABEL_CLASS = 'text-sm font-medium text-neutral-50'

/** The sentence under a field that says what it asks for. */
export const HINT_CLASS = 'text-xs text-neutral-300'

/**
 * A token of the query line's syntax in the line's hint (`-word`, `min-shares:3`): set in the line's own face, one unit
 * that moves to the next line whole and never breaks at its hyphen, where a browser breaks a word, so that no line ends
 * on a bare minus (`DESIGN.md`, "A code token stays whole on its line"). Its line height is under the hint's 16px, so
 * the line keeps its height on every machine.
 */
export const HINT_CODE_CLASS =
  'font-mono text-xs leading-none whitespace-nowrap'

/** The sentence next to a field that says what is wrong with it: the colour only adds to the words. */
export const ERROR_CLASS = 'text-sm font-medium text-rose-300'

/** The shape every look of a button of the specimen shares: 40 px tall with a mouse, and 44 px on a device with a touch screen. */
export const ACTION_BASE_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 cursor-pointer select-none items-center justify-center rounded-md border px-3 text-sm font-medium text-neutral-100'

/**
 * The real buttons (Clear all, Try an example): a quiet surface that lightens under the pointer and darkens under a
 * press, a white outline for the keyboard, and a dimmed, still look once they are disabled.
 */
export const ACTION_CLASS =
  'border-white/20 bg-white/5 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:pointer-events-none data-disabled:border-white/10 data-disabled:bg-transparent data-disabled:text-neutral-400 motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of a button in each state, for the samples of the state key. */
export const PINNED_ACTION_CLASS = {
  rest: 'border-white/20 bg-white/5',
  hover: 'border-white/20 bg-white/10',
  press:
    'border-white/20 bg-white/5 [@media(hover:hover)]:bg-white/10 brightness-[0.82]',
} as const

/** The list of chips. */
export const CHIPS_CLASS = 'flex flex-wrap items-center gap-2'

/** One chip: a pill with its words and, beside them, its Remove button. */
export const CHIP_CLASS =
  'inline-flex max-w-full items-center rounded-full border border-white/25 bg-neutral-900 pl-3 text-sm text-neutral-50'

/** The empty room a removed filter chip keeps until the pointer is done with the list, so the next Remove button never slides under it. */
export const HELD_CHIP_CLASS =
  'inline-block shrink-0 rounded-full border border-dashed border-white/15'

/** The words of a chip: they break anywhere, so that a long word never widens the chip past the screen. */
export const CHIP_WORDS_CLASS = 'min-w-0 break-all'

/** A chip's Remove button: a round target, 40 px with a mouse, and 44 px on a device with a touch screen. */
export const CHIP_REMOVE_CLASS =
  'relative inline-flex size-10 any-pointer-coarse:size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-base text-neutral-100 hover:bg-white/15 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The cross inside a chip's Remove button, drawn as text so that it has no picture to load. */
export const CHIP_CROSS_CLASS = 'size-4'

/** The surface that holds a group of the form on a wide screen. */
export const GROUP_CLASS = 'rounded-lg border border-white/10 bg-neutral-900/60'

/** The heading of a group on a wide screen, and the button of its disclosure on a phone. */
export const GROUP_TITLE_CLASS =
  'px-3 pt-3 text-base font-semibold text-neutral-50'

/** The button of a group's disclosure on a phone: the whole row, 48 px tall at least. */
export const DISCLOSURE_CLASS =
  'group flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-base font-semibold text-neutral-50 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The turn of the disclosure's arrow when its group opens. */
export const DISCLOSURE_ARROW_CLASS =
  'size-4 shrink-0 text-neutral-300 group-data-panel-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150'

/** The fields of a group: one column on a phone and in the narrow column beside the results, two on a tablet. */
export const FIELDS_CLASS =
  'grid gap-4 p-3 md:max-lg:grid-cols-2 md:max-lg:[&>:last-child:nth-child(odd)]:col-span-2'

/** The panel that says the state of the search and holds the live region. */
export const STATUS_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/**
 * The results area: beside the form it keeps its place at the top of the screen and scrolls inside itself when the
 * results are taller than the screen, and it takes an outline from the keyboard.
 */
export const RESULTS_CLASS =
  'flex min-w-0 flex-col gap-3 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-2.5rem)] lg:overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** One result. */
export const RESULT_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 p-3'

/** The line above a result's words: the account, the day, the language. */
export const RESULT_META_CLASS = 'text-xs text-neutral-300'

/** The words a search found, marked: dark letters on a light ground, so that the mark is more than a colour. */
export const MARK_CLASS = 'rounded-sm bg-amber-200 px-0.5 text-neutral-950'

/** A tag of a result that the query asked for: marked like the words found, in the shape of a tag. */
export const MARKED_TAG_CLASS =
  'rounded-sm bg-amber-200 px-1.5 text-xs text-neutral-950'

/** A tag of a result. */
export const TAG_CLASS =
  'rounded-sm bg-white/10 px-1.5 text-xs text-neutral-200'

/** The place of the results while a search is on its way, and of the empty results and the rest: a dashed box. */
export const NOTICE_CLASS =
  'rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-neutral-300'

/** A bar of the loading state: a pale block. */
const SKELETON_BAR_CLASS = 'h-16 rounded-lg bg-white/10'

/** A bar of the real loading state: it pulses for a reader who allows motion, for as long as the search is on its way. */
export const SKELETON_CLASS = `${SKELETON_BAR_CLASS} motion-safe:animate-pulse`

/** A bar of the loading sample in the state key: the same block, held still like every other sample of the key. */
export const STILL_SKELETON_CLASS = SKELETON_BAR_CLASS
