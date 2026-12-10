/**
 * The Tailwind classes of the whiteboard specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The objects live in a layer that the camera scales, so a border or an outline drawn at its own width would shrink
 * with the zoom and vanish at 25 percent. The marks that must stay visible (the focus ring and the selection ring) take
 * their width from two custom properties, `--ring-width` and `--ring-gap`, which the viewport sets to the width it needs
 * in the layer's own units: three pixels on the screen whatever the zoom (`canvas-style.ts`).
 *
 * Each state of an object is written twice on purpose: once behind the state's own selector (`hover:`,
 * `focus-visible:`, `aria-pressed:`, `data-[status=…]:`) on a real object, and once pinned as plain classes on the sample
 * of the state key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one string;
 * the end-to-end spec compares the colours of each sample with those of a real object in the same state.
 */

/** The viewport: the window on the plane. It clips what the camera moves out of it, and a finger on it pans. */
export const VIEWPORT_CLASS =
  'relative h-[28rem] w-full cursor-grab touch-none overflow-clip rounded-xl border border-white/10 bg-neutral-900 select-none focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-white data-[gesture=panning]:cursor-grabbing data-[gesture=panning]:border-white/60 motion-safe:transition-colors motion-safe:duration-150'

/** The layer that the camera moves and scales: every object stands in it, at its place on the plane. */
export const WORLD_CLASS = 'absolute top-0 left-0 origin-top-left'

/**
 * What every object shares: its place at the layer's corner (the transform moves it), a border, and the marks of its
 * states. A focused object has a white outline off its edge; a selected one (`aria-pressed`) has a white border and a
 * white ring; a dragged one has a dashed border and is a little see-through.
 */
export const OBJECT_BASE_CLASS =
  "absolute top-0 left-0 box-border cursor-move border-2 text-neutral-950 select-none after:absolute after:top-1/2 after:left-1/2 after:h-[calc(44px/var(--zoom))] after:w-[calc(44px/var(--zoom))] after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] focus-visible:[outline-offset:var(--ring-gap)] focus-visible:[outline-width:var(--ring-width)] focus-visible:outline-solid focus-visible:outline-white aria-pressed:border-white aria-pressed:shadow-[0_0_0_var(--ring-width)_#fff] data-[status=dragging]:cursor-grabbing data-[status=dragging]:border-dashed data-[status=dragging]:border-white data-[status=dragging]:opacity-80 motion-safe:transition-colors motion-safe:duration-150"

/** A sticky note: amber paper whose text starts at the top left. */
export const NOTE_CLASS =
  'flex items-start rounded-md border-amber-400 bg-amber-200 text-left hover:border-white hover:bg-amber-100 data-[status=dragging]:hover:bg-amber-200'

/** A rectangle shape. */
export const RECTANGLE_CLASS =
  'flex items-center justify-center rounded-lg border-sky-500 bg-sky-300 hover:border-white hover:bg-sky-200 data-[status=dragging]:hover:bg-sky-300'

/** An ellipse shape: the same as the rectangle with a round edge. */
export const ELLIPSE_CLASS =
  'flex items-center justify-center rounded-[50%] border-sky-500 bg-sky-300 hover:border-white hover:bg-sky-200 data-[status=dragging]:hover:bg-sky-300'

/** A note's text. */
export const NOTE_TEXT_CLASS =
  'block w-full p-3 text-[15px] leading-snug font-medium break-words whitespace-pre-wrap'

/** A shape's label. */
export const SHAPE_TEXT_CLASS =
  'block px-3 text-center text-[15px] leading-snug font-semibold break-words'

/** The box of a note while its text is edited: the note's size and place, with the ring on the box and not the field. */
export const NOTE_EDITOR_CLASS =
  'absolute top-0 left-0 box-border rounded-md border-2 border-white bg-amber-50 has-focus-visible:[outline-offset:var(--ring-gap)] has-focus-visible:[outline-width:var(--ring-width)] has-focus-visible:outline-solid has-focus-visible:outline-white'

/** The text field of a note being edited: it has the note's whole box and no mark of its own, the box carries the ring. */
export const NOTE_FIELD_CLASS =
  'block h-full w-full resize-none bg-transparent p-3 text-[15px] leading-snug font-medium text-neutral-950 outline-none'

/** The words that stand in the middle of a canvas with no object on it. */
export const EMPTY_HINT_CLASS =
  'pointer-events-none absolute inset-0 grid place-items-center px-6 text-center text-sm text-neutral-300'

/** The panel above the canvas that names the state and says each change. */
export const STATUS_PANEL_CLASS =
  'min-h-[4.25rem] rounded-lg border border-white/10 bg-neutral-900 px-2.5 py-1.5 sm:min-h-20 sm:px-3 sm:py-2'

/** A row of the toolbar's controls: compact single rows on narrow phones so the canvas stays above the fold. */
export const TOOLBAR_GROUP_CLASS =
  'flex flex-wrap items-center gap-1.5 max-sm:w-full sm:gap-2'

/** A toolbar button that holds only a sign (a minus or a plus): square, so a finger has its 44 px target each way. */
export const SIGN_BUTTON_CLASS =
  'min-w-10 any-pointer-coarse:min-w-11 max-sm:px-0 text-base disabled:cursor-not-allowed disabled:opacity-50'

/** A toolbar button of words: compact on narrow screens so each toolbar group fits one row, dimmed while disabled. */
export const WORD_BUTTON_CLASS =
  'whitespace-nowrap max-sm:grow max-sm:px-1.5 max-sm:text-xs disabled:cursor-not-allowed disabled:opacity-50'

/** The zoom level between the two signs. */
export const ZOOM_LEVEL_CLASS =
  'min-w-10 text-center text-xs font-medium text-neutral-50 tabular-nums sm:min-w-14 sm:text-sm'

/** What every pinned sample of an object shares with a real one: its size, border and text. */
export const SAMPLE_NOTE_BASE_CLASS =
  'box-border grid h-16 w-28 content-start rounded-md border-2 p-2 text-[15px] leading-snug font-medium text-neutral-950'

/** The pinned look of each state on its sample: the plain classes the real object's selectors apply. */
export const PINNED_NOTE_CLASS = {
  rest: 'border-amber-400 bg-amber-200',
  hover: 'border-white bg-amber-100',
  focus:
    'border-amber-400 bg-amber-200 outline-[3px] outline-offset-[5px] outline-white outline-solid',
  selected: 'border-white bg-amber-200 shadow-[0_0_0_3px_#fff]',
  dragging: 'border-dashed border-white bg-amber-200 opacity-80',
} as const

/** A sample of a canvas on the key: a small viewport with its dot grid, which the sample's own style draws. */
export const SAMPLE_CANVAS_CLASS =
  'relative grid h-32 w-full place-items-center overflow-clip rounded-lg border border-white/10 bg-neutral-900 p-3'

/** The pinned look of the canvas while it is panned: the border of a viewport under a pointer. */
export const PINNED_PANNING_CLASS = 'border-white/60'
