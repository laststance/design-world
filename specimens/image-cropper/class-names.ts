/**
 * The Tailwind classes of the image cropper specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `group-focus-visible:`) is written twice on
 * purpose: once behind its own selector on the real handle, and once pinned as plain classes on the sample of the
 * state key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one string; the
 * end-to-end spec compares the colours of each sample with those of the real handle in the same state. A look that a
 * `data-` attribute holds (`data-resizing`, `data-dragging`, `data-disabled`) is written once: the sample carries the
 * same attribute.
 */

/** The page's columns: the stage beside the controls from 1024 px up, one above the other below. */
export const LAYOUT_CLASS =
  'grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start'

/**
 * The room round the stage: a handle on the picture's edge stands half outside the stage, so the room keeps all of its
 * press inside the page. On a touch screen a handle is 44 px, so 22 px of it lie outside the stage: 22 px above and below,
 * and 6 px at each side, where the page's own 16 px padding makes up the rest. It is a size container (`@container`) so
 * the well inside it can hold one square/bounded height across landscape and portrait turns.
 */
export const STAGE_ROOM_CLASS =
  '@container any-pointer-coarse:px-1.5 any-pointer-coarse:py-[22px] py-3'

/**
 * The fixed-height well inside {@link STAGE_ROOM_CLASS}: on stacked (`< lg`) screens where controls sit below the stage,
 * holds one height (`min(100cqw, 62dvh)`) whether the frame is landscape or rotated 90° to portrait, so rotating never
 * shifts the controls below it under the pointer on engines without CSS scroll anchoring (WebKit). On desktop (`>= lg`),
 * controls sit beside the stage, so the stage keeps its natural height.
 */
export const STAGE_WELL_CLASS =
  'flex max-lg:h-[min(100cqw,62dvh)] items-center justify-center'

/**
 * The stage: the picture's frame, with the picture, the crop box and the handles drawn over each other. It does not clip,
 * so that a handle on the picture's edge keeps the whole of its press; the picture and the cover round their own corners.
 */
export const STAGE_CLASS =
  'relative mx-auto select-none rounded-lg outline-1 outline-white/15 bg-neutral-900 touch-pan-y'

/** The picture and its shade, under the crop box: they take no press, so the stage's own press and scroll stay. */
export const STAGE_SVG_CLASS =
  'pointer-events-none absolute inset-0 size-full overflow-hidden rounded-lg'

/**
 * The crop box's move area: the whole box. A finger that starts here moves the box, so the page does not scroll under
 * it; a finger anywhere else on the stage scrolls the page.
 */
export const BOX_CLASS =
  'absolute z-10 cursor-move touch-none data-dragging:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-300'

/**
 * A handle: a square that stands on a corner or an edge of the box. It is 24 px for a mouse and 44 px for a finger, and
 * what it draws is its mark, which is smaller than the square.
 */
export const HANDLE_CLASS =
  'group absolute z-20 flex size-6 any-pointer-coarse:size-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center outline-none'

/** The cursor each handle shows over the stage. */
export const HANDLE_CURSORS = {
  nw: 'cursor-nwse-resize',
  n: 'cursor-ns-resize',
  ne: 'cursor-nesw-resize',
  e: 'cursor-ew-resize',
  se: 'cursor-nwse-resize',
  s: 'cursor-ns-resize',
  sw: 'cursor-nesw-resize',
  w: 'cursor-ew-resize',
} as const

/** The shape of a handle's mark: a bracket on a corner, a short bar on the middle of an edge. */
export const MARK_SHAPE_CLASS = {
  corner: 'size-4 rounded-sm',
  across: 'h-6 w-1.5 rounded-full',
  down: 'h-1.5 w-6 rounded-full',
} as const

/**
 * The look every state of a handle's mark shares. The states that the pointer and the keyboard make are in
 * {@link MARK_STATE_CLASS} (live) and {@link PINNED_MARK_CLASS} (held still, for the state key).
 */
export const MARK_BASE_CLASS =
  'pointer-events-none block shadow-[0_0_0_1px_rgba(0,0,0,0.7)] motion-safe:transition-transform motion-safe:duration-150'

/**
 * The live states of a handle's mark: hover lights it and grows it, the keyboard puts a sky outline off it, and a press
 * (which starts a resize at once, so `data-resizing` is on the handle for as long as the press lasts) keeps it lit and
 * large.
 */
export const MARK_STATE_CLASS =
  'bg-white/80 group-hover:scale-125 group-hover:bg-white group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-sky-300 group-data-resizing:scale-125 group-data-resizing:bg-white'

/** The pinned look of a mark in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_MARK_CLASS = {
  rest: 'bg-white/80',
  hover: 'scale-125 bg-white',
  focus: 'bg-white/80 outline-2 outline-offset-2 outline-sky-300',
  resizing: 'scale-125 bg-white',
} as const

/** The key under the stage: a short line of the keys the stage takes. */
export const KEYS_HELP_CLASS = 'text-sm text-neutral-300'

/** The panel that holds the controls. */
export const PANEL_CLASS =
  'flex flex-col gap-5 rounded-lg border border-white/10 bg-neutral-900 p-4'

/** The heading of a group of controls. */
export const GROUP_LABEL_CLASS = 'text-sm font-semibold text-neutral-50'

/** The row a group of buttons stands in. */
export const BUTTON_ROW_CLASS = 'flex flex-wrap gap-2'

/** One ratio of the radio group: a pill that the checked one fills. */
export const RATIO_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 min-w-12 any-pointer-coarse:min-w-12 cursor-pointer select-none items-center justify-center rounded-md border border-white/20 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] data-checked:border-white data-checked:bg-white data-checked:text-neutral-950 data-checked:hover:bg-neutral-200 data-checked:active:bg-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-not-allowed data-disabled:opacity-40 motion-safe:transition-colors motion-safe:duration-150'

/** The main action of the page: a white button, Apply. */
export const PRIMARY_BUTTON_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 items-center justify-center rounded-md border border-white bg-white px-4 text-sm font-semibold text-neutral-950 hover:bg-neutral-200 active:bg-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40 motion-safe:transition-colors motion-safe:duration-150'

/** A button that cannot be pressed now: dimmed, with no pointer. Reset has it while the crop is the starting crop. */
export const DISABLED_BUTTON_CLASS =
  'data-disabled:cursor-not-allowed data-disabled:opacity-40 disabled:cursor-not-allowed disabled:opacity-40'

/**
 * The room a button gives up on its icon's side when the icon comes first (Rotate left, Rotate right): 2px less than the
 * words' side, because an icon is a mark and not text (`pl-2.5` is 10px against the quiet button's `px-3`, 12px). It
 * follows {@link QUIET_BUTTON_CLASS} of `../shared/class-names.ts` in a button's classes.
 */
export const ICON_FIRST_BUTTON_CLASS = 'pl-2.5'

/** A slider's row: its name and value above, the track below. */
export const SLIDER_CLASS = 'flex flex-col gap-1'

/** The name and the value of a slider, on one line. */
export const SLIDER_HEAD_CLASS =
  'flex items-baseline justify-between text-sm text-neutral-100'

/** The area a slider takes a press in: as tall as a finger. */
export const SLIDER_CONTROL_CLASS =
  'flex h-10 any-pointer-coarse:h-11 w-full touch-none items-center select-none data-disabled:cursor-not-allowed data-disabled:opacity-40'

/** The line a slider's thumb runs along. */
export const SLIDER_TRACK_CLASS =
  'relative h-1.5 w-full rounded-full bg-white/20'

/** The filled part of the line, up to the thumb. */
export const SLIDER_INDICATOR_CLASS = 'rounded-full bg-neutral-100'

/**
 * A slider's thumb: a 44 px square for a finger on a touch screen and 24 px for a mouse, with a stretched `::after` that
 * gives a mouse 40 px each way, and the drawn mark inside it
 * (the thumb's own fill is clear, so the mark is what is seen). Base UI's input stands in the thumb, hidden: it is made a
 * pixel square and placed in the thumb (its own style fills the window), so that it is a hidden stop that the thumb, which
 * the cropper renders as a `<label>`, draws.
 */
export const SLIDER_THUMB_CLASS =
  'group relative flex size-6 any-pointer-coarse:size-11 items-center justify-center outline-none select-none after:absolute after:-inset-2 any-pointer-coarse:after:inset-0 [&>input]:absolute! [&>input]:size-px!'

/** The drawn mark of a slider's thumb, which the focus outlines. */
export const SLIDER_MARK_CLASS =
  'pointer-events-none block size-4 rounded-full border-2 border-neutral-950 bg-white shadow-[0_0_0_1px_rgba(255,255,255,0.5)] group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-sky-300 group-active:brightness-[0.82] motion-safe:transition-transform motion-safe:duration-150 group-hover:scale-110'

/** The picture's own controls: Reload image and the switch that makes the next load fail. */
export const SWITCH_ROW_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center gap-3 text-sm text-neutral-100'

/** The switch's track: 24 px tall to look at, with a stretched `::after` that gives a mouse 40 px and a finger 44 px. */
export const SWITCH_CLASS =
  'relative flex h-6 w-11 shrink-0 items-center rounded-full after:absolute after:inset-x-0 after:-inset-y-[9px] any-pointer-coarse:after:-inset-y-3 border border-white/30 bg-white/10 p-0.5 hover:bg-white/20 active:brightness-[0.82] data-checked:bg-white data-checked:hover:bg-neutral-200 data-checked:active:bg-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 motion-safe:transition-colors motion-safe:duration-150'

/** The switch's knob. */
export const SWITCH_KNOB_CLASS =
  'pointer-events-none block size-4.5 rounded-full bg-white data-checked:translate-x-5 data-checked:bg-neutral-950 motion-safe:transition-transform motion-safe:duration-150'

/** A figure of the preview or of the applied result: the picture over its caption. */
export const FIGURE_CLASS =
  'flex flex-col gap-2 rounded-lg border border-white/10 bg-neutral-900 p-3'

/** The picture of a figure: the figure's whole width and one fixed height, so that the crop's shape never moves what is below. */
export const FIGURE_PICTURE_CLASS =
  'block h-52 w-full overflow-hidden rounded-md bg-neutral-950'

/** A figure's caption, which names the crop's size in figures that change as the box does. */
export const CAPTION_CLASS = 'text-sm text-neutral-300 tabular-nums'

/** The layer over the stage while the picture loads or has failed: it stands where the picture was. */
export const COVER_CLASS =
  'absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-lg bg-neutral-900 px-4 text-center'

/** The pulse of a loading picture's skeleton. */
export const SKELETON_CLASS =
  'h-3/5 w-3/5 rounded-md bg-white/10 motion-safe:animate-pulse'

/** The words of the failed picture's cover. */
export const ERROR_TEXT_CLASS = 'text-sm font-medium text-rose-300'

/**
 * The page's status panel: the state's name and the live region. It keeps the room of its longest lines on a phone: a
 * turn of the picture writes a readout that wraps to a second line, and the panel grew 128 to 134px above Rotate left and
 * Rotate right, which moved 6px under the finger in WebKit, which has no scroll anchoring to hold them (#850).
 */
export const STATUS_PANEL_CLASS =
  'min-h-36 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-28'
