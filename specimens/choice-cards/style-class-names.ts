/**
 * The Tailwind classes of the Choice cards specimen with a style picker: the page behind, the dialog, the cards with
 * their swatches and thumbnails, and the pinned looks of the key of states. Only that specimen loads this file, so a
 * build that shows none of it holds no rule of these classes. A Tailwind class has to appear whole in a source file, so
 * each state's classes are written out in full. Every movement sits behind `motion-safe:` and every hover behind
 * `hover:`, which Tailwind answers only for a pointer that hovers.
 */

/** The page behind the dialog: the heading row, the preview and the key. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The row of the style in force and the button that opens the dialog. */
export const BAR_CLASS = 'flex flex-wrap items-center justify-between gap-3'

/** The page's one headline. */
export const TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The words that say which style is in force (a live region). */
export const IN_FORCE_CLASS = 'text-sm text-neutral-200'

/** The box that holds the preview of the style in force. */
export const PREVIEW_CLASS =
  'flex flex-wrap items-start gap-4 rounded-xl border border-white/10 bg-neutral-900/60 p-4'

/** A thumbnail scaled up for the preview: a 128 by 80 drawing at twice its size. */
export const PREVIEW_WIDE_CLASS =
  'relative h-40 w-64 shrink-0 overflow-hidden rounded-md'

/** The phone thumbnail scaled up for the preview. */
export const PREVIEW_PHONE_CLASS =
  'relative h-40 w-[90px] shrink-0 overflow-hidden rounded-md'

/** The scaled drawing inside a preview box: it grows from the box's top left corner. */
export const PREVIEW_SCALE_CLASS = 'origin-top-left scale-200'

/** The button that opens the dialog: the page's quiet button, 40 px, 44 under a finger. */
export const OPEN_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-36 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The dim layer behind the dialog. */
export const BACKDROP_CLASS =
  'fixed inset-0 bg-black/65 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The dialog: as wide as the window allows up to 64 rem, as high as the window less 2 rem, with its body scrolling. */
export const DIALOG_CLASS =
  'fixed top-1/2 left-1/2 flex max-h-[calc(100dvh-2rem)] w-[min(64rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-white/15 bg-neutral-950 text-neutral-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The dialog's head: the title and the close button. */
export const DIALOG_HEAD_CLASS =
  'flex shrink-0 items-center justify-between border-b border-white/10 py-1 pr-2 pl-4'

/** The dialog's title. */
export const DIALOG_TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The close button: 40 px with a mouse, 44 px under a finger. */
export const CLOSE_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 items-center justify-center rounded-md text-neutral-200 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The body: the grid of cards, which scrolls inside the dialog. */
export const DIALOG_BODY_CLASS = 'min-h-0 flex-1 overflow-y-auto p-3 sm:p-4'

/**
 * The grid of cards: nine equal cards stand in one column on a phone and in three columns from 768 px, never two by two
 * and one alone (the visual scan of production, finding `v1-scan-P01-1`: two columns left the ninth card alone).
 */
export const GRID_CLASS = 'grid items-start gap-3 md:grid-cols-3'

/** The dialog's foot: Cancel and Use this style. */
export const DIALOG_FOOT_CLASS =
  'flex shrink-0 flex-wrap justify-end gap-2 border-t border-white/10 p-3 sm:p-4'

/** The one light control of the dialog: its main action. */
export const USE_BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-36 items-center justify-center rounded-md bg-neutral-50 px-4 text-sm font-medium text-neutral-950 hover:bg-neutral-200 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/**
 * One card: the whole card is the target. A phone stacks its parts; from 640 px the name and swatches stand in a
 * column of 6 rem beside the thumbnails. The chosen card has a sky border, a tint and a marker, so that choice is
 * never colour alone.
 */
export const CARD_CLASS =
  'relative flex cursor-pointer flex-col gap-2 rounded-xl border border-white/15 bg-neutral-900 p-2 text-left text-neutral-100 hover:bg-neutral-800 active:brightness-[0.82] data-checked:border-sky-300 data-checked:bg-sky-300/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:grid sm:grid-cols-[6rem_minmax(0,1fr)] motion-safe:transition-[filter,background-color]'

/** The name and the swatches of a card. */
export const CARD_INFO_CLASS = 'flex min-w-0 flex-col gap-2'

/** The name tile of a card: its name and the word that parts it from a style of the same name. Its corner is 3px, as the thumbnails' are. */
export const NAME_TILE_CLASS = 'rounded-[3px] bg-neutral-800 px-2 py-1.5'

/** The name of a style. */
export const NAME_CLASS = 'block text-sm font-medium text-neutral-50'

/** The palette word under the name. */
export const VARIANT_CLASS = 'block text-xs text-neutral-300'

/** The swatches: a row of six on a phone, two rows of three beside the thumbnails. */
export const SWATCHES_CLASS = 'grid grid-cols-6 gap-1 sm:grid-cols-3'

/** One round swatch. */
export const SWATCH_CLASS = 'size-5 rounded-full border border-white/30'

/** The thumbnails of a card: the page and the phone, side by side. */
export const THUMBS_CLASS = 'flex items-start gap-1.5'

/** The marker of the chosen card: a drawn check on a disc, at the card's top right corner. */
export const MARKER_CLASS =
  'absolute -top-2 -right-2 inline-flex size-6 items-center justify-center rounded-full bg-sky-300 text-neutral-950 shadow-[0_0_0_2px_rgb(10_10_10)]'

/** A thumbnail's frame: the page, 128 by 80. Its corner is 3px: the card's 12px less the 9px between their edges. */
export const WIDE_THUMB_CLASS =
  'relative h-20 w-32 shrink-0 overflow-hidden rounded-[3px] border'

/** A thumbnail's frame: the phone, 45 by 80. */
export const PHONE_THUMB_CLASS =
  'relative h-20 w-[45px] shrink-0 overflow-hidden rounded-[3px] border'

/** A shape drawn in a thumbnail: it is placed with pixel boxes, never with shares of the frame. */
export const SHAPE_CLASS = 'absolute'

/** The shared shape of a sample card of the key, without its background colour. */
const SAMPLE_CARD_BASE_CLASS =
  'relative flex flex-col gap-2 rounded-xl border border-white/15 p-2 text-neutral-100'

/** A sample card of the key: one card's look, held still, in the width of its sample's column. */
export const SAMPLE_CARD_CLASS = `${SAMPLE_CARD_BASE_CLASS} bg-neutral-900`

/** A sample card under the pointer: a lighter ground. */
export const SAMPLE_CARD_HOVER_CLASS = `${SAMPLE_CARD_BASE_CLASS} bg-neutral-800`

/** A sample card that the keyboard is on: the white ring. */
export const SAMPLE_CARD_FOCUS_CLASS = `${SAMPLE_CARD_CLASS} outline-2 outline-offset-2 outline-white`

/** A sample card that is chosen. */
export const SAMPLE_CARD_CHOSEN_CLASS =
  'relative flex flex-col gap-2 rounded-xl border border-sky-300 bg-sky-300/10 p-2 text-neutral-100'
