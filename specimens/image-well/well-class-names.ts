/**
 * The Tailwind classes of the five image-well variants (compact, gallery, preview, quick change, presets). Only those
 * specimens load this file, so a build that shows none of them holds no rule of these classes (`../shared/class-names.ts`
 * says why).
 */

/** The page's two columns: the settings and the preview side by side from 768 px up, one over the other below. */
export const WELL_LAYOUT_CLASS =
  'grid items-start gap-4 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]'

/** The same two columns with the preview first, for the variant that puts the settings beside the live window. */
export const WELL_LAYOUT_PREVIEW_FIRST_CLASS =
  'grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]'

/** The panel of settings. */
export const WELL_PANEL_CLASS =
  'flex flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900 p-4'

/**
 * The image well: a box that shows the picture in use and takes a new one by a press, a drop or a paste. Dashed at
 * rest, solid white while a picture is dragged over it (`data-drag-over`), with the keyboard ring on focus.
 */
export const WELL_CLASS =
  'group relative flex cursor-pointer items-end overflow-hidden rounded-[11px] border border-dashed border-white/30 bg-neutral-900 p-0 text-left text-sm text-neutral-100 hover:border-white active:brightness-[0.82] data-drag-over:border-solid data-drag-over:border-white data-drag-over:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The size of a large well. */
export const WELL_LARGE_CLASS = 'h-36 w-full'

/** The size of a small well, the thumbnail of the compact row. */
export const WELL_SMALL_CLASS = 'h-16 w-24 shrink-0'

/** The words on the well: on a solid chip, so that they read over any picture. */
export const WELL_CHIP_CLASS =
  'relative m-1.5 rounded bg-neutral-950/85 px-2 py-0.5 text-xs text-neutral-50'

/** The words of an empty well, in its middle. */
export const WELL_EMPTY_CLASS =
  'm-auto px-3 text-center text-sm text-neutral-200'

/** The line under a well that says what presses, drops and keys do. */
export const WELL_HINT_CLASS = 'text-xs text-neutral-300'

/** The line that says why a file was refused: a dashed amber box. */
export const WELL_ERROR_CLASS =
  'rounded-md border border-dashed border-amber-300/70 bg-amber-300/10 px-3 py-2 text-sm text-amber-100'

/** The row of a setting: its name and, at the right, its value. */
export const WELL_FIELD_HEAD_CLASS =
  'flex items-center justify-between gap-2 text-sm font-medium text-neutral-100'

/** The slider of the opacity: 44 px tall so that a finger has a target, white when it is the keyboard's. */
export const WELL_RANGE_CLASS =
  'h-11 w-full cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The window of the preview: a box that holds the picture layer and the three panes. */
export const WELL_WINDOW_CLASS =
  'relative h-56 overflow-hidden rounded-xl border border-white/15 sm:h-72'

/** The three panes of the window, laid over the picture. */
export const WELL_PANES_CLASS =
  'relative grid h-full grid-cols-[26%_minmax(0,1fr)_30%]'

/** A pane's inner padding and text. */
export const WELL_PANE_CLASS = 'flex flex-col gap-2 p-3 text-xs'

/** A tile of the gallery: a thumbnail over its name, with a ring on the one that is on. */
export const WELL_TILE_CLASS =
  'relative flex min-h-11 cursor-pointer flex-col gap-1 rounded-[11px] border border-white/15 bg-neutral-950 p-1.5 text-left text-xs text-neutral-100 outline-0 hover:border-white/60 active:brightness-[0.82] data-checked:border-white data-checked:bg-white/10 data-checked:hover:bg-white/15 data-checked:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The thumbnail of a tile. A drawing can be as dark as the card it stands on (the harbour is 1.1 to 1 against it), so it
 * keeps a 1px edge of white at 10% inside its own (the review of #268, `pr268-mi-102`).
 */
export const WELL_TILE_THUMB_CLASS =
  'block h-14 w-full rounded ring-1 ring-white/10 ring-inset'

/** The grid of the gallery's tiles. */
export const WELL_TILES_CLASS = 'grid grid-cols-3 gap-2'

/** A card of the presets: a thumbnail beside a name and its numbers. */
export const WELL_PRESET_CLASS =
  'flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border border-white/15 bg-neutral-950 p-2 text-left text-sm text-neutral-100 outline-0 hover:border-white/60 active:brightness-[0.82] data-checked:border-white data-checked:bg-white/10 data-checked:hover:bg-white/15 data-checked:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The thumbnail of a preset, with the edge of {@link WELL_TILE_THUMB_CLASS}: the Dusk harbour is as dark as its card. */
export const WELL_PRESET_THUMB_CLASS =
  'block h-12 w-16 shrink-0 rounded ring-1 ring-white/10 ring-inset'

/** A card of the presets at rest on a sample of the state key: {@link WELL_PRESET_CLASS} less what the pointer and the keyboard add. */
export const SAMPLE_PRESET_CLASS =
  'flex min-h-16 items-center gap-3 rounded-lg border border-white/15 bg-neutral-950 p-2 text-left text-sm text-neutral-100'

/**
 * The card of the preset in use, and of the custom look once the settings match none, on a sample: white edge and a
 * lighter fill, as `data-checked` makes them on the live cards.
 */
export const SAMPLE_PRESET_CHOSEN_CLASS =
  'flex min-h-16 items-center gap-3 rounded-lg border border-white bg-white/10 p-2 text-left text-sm text-neutral-100'

/**
 * The card of the custom look: the fourth of the presets, made by the settings below and never pressed. It has the other
 * cards' size and corners; its edge is dashed while a preset is in use, since there is no custom look yet, and solid and
 * white while the settings match no preset.
 */
export const WELL_CUSTOM_LOOK_CLASS =
  'flex min-h-16 cursor-default items-center gap-3 rounded-lg border border-dashed border-white/25 bg-neutral-950 p-2 text-left text-sm text-neutral-300 data-checked:border-solid data-checked:border-white data-checked:bg-white/10 data-checked:text-neutral-100 motion-safe:transition-colors motion-safe:duration-150'

/** The thumbnail of the custom look while no look is in use: an empty frame, dashed like the card. */
export const WELL_CUSTOM_LOOK_EMPTY_THUMB_CLASS =
  'block h-12 w-16 shrink-0 rounded border border-dashed border-white/25'

/** The button laid over the corner of the preview that opens the quick-change menu. */
export const WELL_CHANGE_CLASS =
  'absolute top-2 right-2 inline-flex h-10 any-pointer-coarse:h-11 items-center gap-2 rounded-md border border-white/30 bg-neutral-950/90 px-3 text-sm font-medium text-neutral-50 hover:bg-neutral-800 active:bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-popup-open:border-white data-popup-open:active:border-white/15 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.65] motion-safe:transition-colors motion-safe:duration-150'

/** The line under the preview that says which picture and layout are in use. */
export const WELL_SUMMARY_CLASS = 'text-sm text-neutral-300'
