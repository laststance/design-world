/**
 * The Tailwind classes of the view transition specimen, and the one style sheet it needs for the pictures the browser
 * takes during a transition. Only that specimen loads this file, so a build that shows none of it holds no rule of these
 * classes (`../shared/class-names.ts` says why).
 */

/** The column the gallery stands in. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The row of the pretend setting and the facts about this browser. */
export const SETTINGS_CLASS = 'flex flex-col gap-3'

/** The line that says what this browser has and what the reader asked for. */
export const FACTS_CLASS = 'text-xs text-neutral-300'

/** The grid of cards: two across on a phone, three from 768 px. */
export const GRID_CLASS = 'grid max-w-3xl grid-cols-2 gap-3 md:grid-cols-3'

/**
 * One card of the grid: a button with the tile above the name. It answers the pointer with its border, and the keyboard
 * with a white outline; while a transition runs (`data-disabled`) it is dashed and dim, and stays on the Tab path.
 */
export const CARD_CLASS =
  'flex min-h-11 flex-col gap-2 rounded-[20px] border border-white/10 bg-neutral-900 p-2 text-left text-sm font-medium text-neutral-50 hover:border-white/40 active:border-white/70 data-disabled:border-dashed data-disabled:text-neutral-400 data-disabled:hover:border-white/10 data-disabled:active:border-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The tile of a card: a drawing in the shape of a small picture. */
export const TILE_CLASS =
  'relative block aspect-4/3 w-full overflow-hidden rounded-lg'

/** The tile of the detail view: the same drawing, wider and taller. */
export const HERO_CLASS =
  'relative block h-40 w-full overflow-hidden rounded-2xl sm:h-56'

/** The sun drawn on every tile, so that a tile is more than a gradient. */
export const SUN_CLASS =
  'absolute top-[18%] right-[14%] block aspect-square w-[20%] rounded-full bg-white/40'

/** The hill drawn on every tile, under the sun. */
export const HILL_CLASS =
  'absolute -bottom-[30%] -left-[10%] block h-[70%] w-[85%] rounded-full bg-black/25'

/** The detail view: the picture, then the words. */
export const DETAIL_CLASS = 'flex max-w-3xl flex-col gap-4'

/** The name in the detail view. */
export const DETAIL_TITLE_CLASS = 'text-xl font-semibold text-neutral-50'

/** The sentence in the detail view. */
export const DETAIL_NOTE_CLASS = 'max-w-[572px] text-sm text-neutral-300'

/**
 * A button of the gallery's own: 44 px tall, dashed and dim while a transition runs, with a white ring for the keyboard.
 * It is Back in the detail view.
 */
export const BACK_BUTTON_CLASS =
  'inline-flex h-11 w-fit min-w-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 data-disabled:border-dashed data-disabled:border-white/15 data-disabled:text-neutral-400 data-disabled:hover:bg-white/5 data-disabled:active:border-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A small picture of a view for the state key: a frame with its parts drawn inside. */
export const MINI_FRAME_CLASS =
  'relative block h-20 w-36 overflow-hidden rounded-md border border-white/15 bg-neutral-950'

/**
 * The small picture of a view, for the pair in the picture of a plain swap. It does not shrink: in a flex row it gave up
 * the width of its neighbours' words (66.56 px on one machine, 66.97 on another), so what stands inside it came out a
 * pixel apart.
 */
export const MINI_FRAME_SMALL_CLASS =
  'relative block h-10 w-[4.25rem] shrink-0 overflow-hidden rounded border border-white/15 bg-neutral-950'

/** The tiles of the list picture in the key: a grid of six. */
export const MINI_GRID_CLASS = 'grid h-full grid-cols-3 gap-1 p-1.5'

/** The line under a picture in the key, in the words of the state. */
export const MINI_CAPTION_CLASS = 'mt-1 block text-xs text-neutral-300'

/** The outline of a place a tile has been or will be, in the picture of a running transition. */
export const MINI_OUTLINE_CLASS =
  'absolute block rounded border border-dashed border-white/50'

/**
 * The status panel above the settings. Its words change while a transition runs (a longer name of the state, a longer
 * sentence), and on a phone they came to a third more lines, so that the panel grew by 18px and the chips under it
 * jumped down and back. 7.5rem holds the longest of them (114px at 342 and 390px wide); from 640px up the panel is
 * 96px in every state.
 */
export const GALLERY_STATUS_PANEL_CLASS =
  'min-h-30 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-24'

/**
 * The style sheet of the pictures a view transition takes. Only the shared tile is a picture: it is named `hero` in both
 * views, and the browser moves it from its place in the list to its place in the detail view, taking a little longer and
 * a soft stop so that the eye can follow it (480ms to open, 300ms to come back, since the reader knows the way back).
 * The rest of the page is not named, so its new picture stands over the old one at once: a cross-fade of the whole page
 * printed the old words and the new over each other for 320ms. Everything stands under `no-preference`: a reader who
 * asked for less motion never starts a transition at all, and the rule is here as well so that no motion exists outside
 * the media query.
 */
export const VIEW_TRANSITION_STYLES = `@media (prefers-reduced-motion: no-preference) {
  ::view-transition-group(hero) {
    animation-duration: 480ms;
    animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
  }
  :root[data-vt-direction='back']::view-transition-group(hero) {
    animation-duration: 300ms;
  }
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation: none;
    mix-blend-mode: normal;
  }
  ::view-transition-old(root) {
    display: none;
  }
}`
