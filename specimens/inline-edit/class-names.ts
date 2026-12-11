/**
 * The Tailwind classes of the inline edit specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why). The text control, messages and buttons it
 * shares with the other form specimens are in `../shared/form-class-names.ts`.
 *
 * A look that follows the pointer or the keyboard (`hover:`, `focus-visible:`) is written twice on purpose: once behind
 * its own selector on the real row, and once pinned as plain classes on the sample of the state key. A look that an
 * attribute holds (`data-empty`, `read-only`) is written once.
 */

/** One value of the page: its label, then the text or the input. */
export const ROW_CLASS = 'grid gap-1.5'

/** The label of a row: what the value is called. */
export const ROW_LABEL_CLASS = 'text-sm font-medium text-neutral-100'

/** The helper line of a row: which keys edit, save and cancel. */
export const ROW_HINT_CLASS = 'text-xs text-neutral-300'

/** The shape the read view and the input share, so that the row does not jump when it changes: 44 px tall, one edge width. */
const VALUE_SHAPE_CLASS =
  'flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 text-sm'

/**
 * The read view: text in a button, with a pencil that is always drawn, so that the pattern is seen without a pointer.
 * Hover lights its surface and edge; a white outline stands off it for the keyboard. A value that is empty
 * (`data-empty`) shows its call to action in a quiet italic.
 */
export const READ_BUTTON_CLASS = `${VALUE_SHAPE_CLASS} cursor-text justify-between border-transparent bg-transparent text-left text-neutral-50 hover:border-white/30 hover:bg-white/5 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-empty:italic data-empty:text-neutral-300 data-saved:border-emerald-400/50 data-saved:bg-emerald-950/30 motion-safe:transition-colors motion-safe:duration-150`

/** The pinned look of the read view in each state the pointer and the keyboard make, for the state key. */
export const PINNED_READ_CLASS = {
  rest: `${VALUE_SHAPE_CLASS} justify-between border-transparent bg-transparent text-neutral-50`,
  hover: `${VALUE_SHAPE_CLASS} justify-between border-white/30 bg-white/5 text-neutral-50`,
  focus: `${VALUE_SHAPE_CLASS} justify-between border-transparent bg-transparent text-neutral-50 outline-2 outline-offset-2 outline-white`,
  saved: `${VALUE_SHAPE_CLASS} justify-between border-emerald-400/50 bg-emerald-950/30 text-neutral-50`,
} as const

/** The pencil in the read view: quiet, never the only way in, hidden from assistive technology. */
export const PENCIL_CLASS = 'size-4 shrink-0 text-neutral-300'

/** The mark that says a value was just saved: a check and a word. */
export const SAVED_MARK_CLASS =
  'inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-300'

/**
 * The input with its Save and Cancel buttons on one line at every width, so that the open row is as tall as the read
 * view (44 px) and the rows under it never move: stacked on a phone, the buttons made the row 52 px taller while it was
 * open, and the row had to hold that room blank at rest (issue #504). Nothing stands under the input: an error takes
 * the hint's place, and a save says itself by the spinner in Save and the status line (the review of #566).
 */
export const EDIT_BOX_CLASS =
  'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2'

/**
 * The word of Save and of Cancel: shown from 640 px up, and on a phone said to assistive technology alone, beside the
 * button's mark.
 */
export const BUTTON_WORD_CLASS = 'max-sm:sr-only'

/**
 * The cross of Cancel, of the same set and stroke as Save's check: drawn only on a phone, where the word is not shown;
 * from 640 px up the word says it.
 */
export const CANCEL_ICON_CLASS = 'size-4 sm:hidden'

/**
 * The state key's sample of the edit view: a container, so that its buttons say their words only where the sample has
 * room for the value and both words on one line (24rem), and show the marks a phone shows in a narrower column. The key's
 * columns are 18rem and more, so words from 640 px up broke the sample's value over two lines, which an input never does.
 */
export const EDIT_SAMPLE_CLASS = '@container grid gap-1.5'

/** The word of a sample's Save or Cancel: shown where the sample is 24rem wide. */
export const SAMPLE_BUTTON_WORD_CLASS = 'hidden @min-[24rem]:inline'

/** The cross of a sample's Cancel: shown where the sample is narrower than 24rem, where the word is not. */
export const SAMPLE_CANCEL_ICON_CLASS = 'size-4 @min-[24rem]:hidden'

/**
 * The input: the shared text control, a little quieter while its value is on its way to the server. Its selected text
 * takes {@link SELECTED_TEXT_CLASS}'s colours, which the Editing sample draws, so that the two are one look in every
 * browser (#688: the sample drew no selection, and each browser's own was another blue).
 */
export const EDIT_INPUT_CLASS =
  'read-only:opacity-70 selection:bg-sky-500/50 selection:text-white'

/** The value's text drawn selected, in the Editing sample: the colours of the live input's selection. */
export const SELECTED_TEXT_CLASS = 'bg-sky-500/50 text-white'

/** The Save and Cancel buttons side by side. */
export const EDIT_BUTTONS_CLASS = 'flex items-center gap-2'

/** The group of rows. */
export const ROWS_CLASS = 'grid gap-4'
