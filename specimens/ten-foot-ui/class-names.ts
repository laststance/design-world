/**
 * The Tailwind classes of the two 10-foot UI specimens. Only those specimens load this file, so a build that shows none
 * of them holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The TV screen is drawn in `em`: its frame sets `font-size` to a 192nd of its own width (one unit of the 192 by 108
 * screen, which is ten pixels of a 1920 by 1080 TV), so every size inside it scales with the frame, and a ring written as
 * `0.5em` is the same share of the screen at every width. The look of a tile in each state is written once, whole, in a
 * record: the live tile and the pinned sample of the state key draw from the same record.
 */

/** The wrapper that gives the frame something to measure: a container the frame's `cqw` unit reads. */
export const FRAME_WRAPPER_CLASS = '@container w-full max-w-5xl'

/** The frame: a 16 by 9 screen with the TV's dark ground, clipping what runs past its edge. */
export const FRAME_CLASS =
  'relative aspect-video w-full overflow-hidden rounded-xl border border-white/20 bg-[radial-gradient(ellipse_at_30%_20%,#1f2a44_0%,#0b0f1a_70%)] text-white'

/** The grid that holds the focusable tiles: it fills the frame, takes the keyboard, and rings the whole screen on focus. */
export const GRID_CLASS =
  'absolute inset-0 outline-none focus-visible:outline-solid focus-visible:outline-[0.5em] focus-visible:outline-sky-300 focus-visible:outline-offset-[-0.5em]'

/** A row of the grid: it draws nothing, only groups its tiles for assistive technology. */
export const ROW_CLASS = 'contents'

/** The label above a row of posters. */
export const ROW_LABEL_CLASS = 'font-semibold text-white/90'

/**
 * The shape every tile shares, whatever its kind and state: it is placed by its units, a row's scroll slides it with
 * `translate`, and it eases only when motion is allowed.
 */
export const TILE_BASE_CLASS =
  'absolute flex flex-col overflow-hidden rounded-[1em] border-[0.3em] border-transparent leading-tight font-semibold motion-safe:transition-[scale,box-shadow,translate,opacity,filter] motion-safe:duration-150'

/** The look of a tile in each state: a big white ring and a lift for the focus, amber while OK is down, dashed and dim when disabled. */
export const TILE_LOOK_CLASS = {
  rest: 'z-0 scale-100',
  focused:
    'z-10 scale-110 shadow-[0_0_0_0.5em_#ffffff,0_1.4em_3em_rgba(0,0,0,0.8)]',
  pressed:
    'z-10 scale-105 brightness-90 shadow-[0_0_0_0.5em_#fcd34d,0_0.6em_1.5em_rgba(0,0,0,0.8)]',
  selected:
    'z-10 scale-110 shadow-[0_0_0_0.5em_#6ee7b7,0_1.4em_3em_rgba(0,0,0,0.8)]',
  disabled: 'z-0 scale-100 border-dashed border-white/40 opacity-60',
  'focused-disabled':
    'z-10 scale-110 border-dashed border-white/40 opacity-80 shadow-[0_0_0_0.5em_#ffffff,0_1.4em_3em_rgba(0,0,0,0.8)]',
} as const

/** The paint of a tile by its kind: a word in the top bar, a button, or a poster. The poster's picture is set by its hue. */
export const TILE_KIND_CLASS = {
  nav: 'items-center justify-center bg-white/10',
  action: 'items-center justify-center bg-white text-neutral-950',
  poster: 'justify-end p-[1.2em]',
} as const

/**
 * The size of the words of a tile by its kind. They sit on an inner element, never on the tile's own box: the tile's
 * position and size are written in `em`, and an `em` is the font size of the element it is written on, so a font size on
 * the box would stretch the box.
 */
export const TILE_TEXT_CLASS = {
  nav: 'text-[2.8em]',
  action: 'text-[3em]',
  poster: 'text-[2.6em]',
} as const

/** The paint of the quieter featured action, My list: a see-through button beside the white Play. */
export const ACTION_SECONDARY_CLASS =
  'items-center justify-center bg-white/15 text-white'

/** The small tag on a tile that was selected. */
export const SELECTED_TAG_CLASS =
  'absolute top-[1.2em] left-[1.2em] rounded-[0.8em] bg-emerald-300 px-[1.2em] py-[0.4em] text-[2.2em] leading-none font-bold text-neutral-950'

/** The line along the safe margin. */
export const SAFE_AREA_CLASS =
  'pointer-events-none absolute border-[0.25em] border-dashed border-amber-300/80'

/** The caption on the safe margin's line. */
export const SAFE_AREA_CAPTION_CLASS =
  'absolute -top-[0.2em] right-[1em] -translate-y-full rounded-[0.5em] bg-amber-300 px-[0.8em] py-[0.3em] text-[2.2em] font-semibold text-neutral-950'

/** The screen that the selected tile opens, over the home screen. */
export const NOW_SHOWING_CLASS =
  'absolute inset-0 z-20 flex flex-col items-center justify-center gap-[1.5em] bg-neutral-950/90 text-center'

/** The row of the remote's buttons: the d-pad cross and the Back button. */
export const REMOTE_GRID_CLASS = 'grid w-fit grid-cols-3 gap-2'

/** A button of the remote: 48 px square, with the page's control look. */
export const REMOTE_BUTTON_CLASS = 'h-12! w-12! min-w-12! p-0! text-lg'

/** The sample of a tile on the state key: a box sized by its font, so that the em units of the tile read the same as on the screen. */
export const SAMPLE_BOX_CLASS = 'relative'

/** The line that stands for a tile that is not there, at the edge of a row. */
export const SAMPLE_WALL_CLASS =
  'absolute top-0 -right-[3.2em] z-20 h-full w-[0.5em] rounded-full bg-white/60'
