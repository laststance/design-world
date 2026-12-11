/**
 * The Tailwind classes of the Token-aware property inspector specimen: its page, the layer list, the canvas, the panel
 * of properties and the pinned looks of the state key. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes. A Tailwind class has to appear whole in a source file, so each state's classes are
 * written out in full. Every movement sits behind `motion-safe:` and every hover behind `hover:`, which Tailwind answers
 * only for a pointer that hovers.
 */

/** The page: the title and the three parts of the workspace. */
export const PAGE_CLASS = 'flex flex-col gap-4 p-3 md:p-4'

/** The page's one headline. */
export const TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/**
 * The layers, the canvas and the inspector: one column on a phone, the layers beside the canvas with the inspector in a
 * row of its own from 768px, and all three side by side from 1024px. The canvas was the smallest of the three at 768px
 * (224 by 140, the frames drawn at a quarter of their size); it is the widest part at every width now.
 */
export const WORKSPACE_CLASS =
  'grid items-start gap-3 md:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-[11rem_minmax(0,1fr)_16rem]'

/** A part of the workspace. */
export const PANEL_CLASS =
  'min-w-0 rounded-xl border border-white/10 bg-neutral-900/60 p-3'

/** The inspector's part: the width of the two others from 768px, a column of its own from 1024px. */
export const INSPECTOR_PANEL_CLASS = `${PANEL_CLASS} md:col-span-2 lg:col-span-1`

/** The heading of a part. */
export const PANEL_TITLE_CLASS =
  'mb-2 text-xs font-semibold tracking-wide text-neutral-300 uppercase'

/** The list of layers. */
export const LAYER_LIST_CLASS = 'flex flex-col gap-1'

/** A frame's row in the list: 40px with a mouse, 44px under a finger, ringed while chosen. */
export const LAYER_ROW_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-medium text-neutral-50 hover:bg-white/10 active:brightness-[0.82] aria-pressed:bg-sky-400/20 aria-pressed:hover:bg-sky-400/30 aria-pressed:ring-2 aria-pressed:ring-sky-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** A shape's row in the list: indented under its frame. */
export const SHAPE_ROW_CLASS =
  'ml-4 flex min-h-10 any-pointer-coarse:min-h-11 w-[calc(100%-1rem)] items-center gap-2 rounded-md px-2 text-left text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-pressed:bg-sky-400/20 aria-pressed:hover:bg-sky-400/30 aria-pressed:ring-2 aria-pressed:ring-sky-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The small word that says a row is a frame or a shape. */
export const KIND_WORD_CLASS = 'ml-auto text-xs font-normal text-neutral-300'

/**
 * The canvas: twice as wide as it is high, and a container, so that sizes in `cqw` follow its width. Its 30px corner is
 * more than a drawn frame's corner plus that frame's distance from the edge at the widest the canvas gets, about 740px
 * (each frame's radius and place are a share of the canvas's width), so that the frames' corners stay inside it.
 */
export const CANVAS_CLASS =
  'relative aspect-[2/1] w-full min-w-0 overflow-hidden rounded-[30px] border border-white/10 bg-neutral-800 [container-type:inline-size]'

/** A frame or a shape drawn on the canvas: a picture the pointer can also choose. */
export const DRAWN_CLASS =
  'absolute cursor-pointer data-selected:outline-3 data-selected:outline-offset-2 data-selected:outline-sky-300'

/** The line under the canvas that says the chosen layer and its size in words. */
export const CANVAS_NOTE_CLASS = 'mt-2 text-sm text-neutral-100'

/** The inspector's words when nothing is chosen. */
export const EMPTY_CLASS = 'text-sm text-neutral-200'

/** The chosen layer's name at the head of the inspector. */
export const LAYER_NAME_CLASS = 'mb-2 text-sm font-semibold text-neutral-50'

/** A section of the inspector. */
export const SECTION_CLASS = 'border-t border-white/10 py-1'

/** A section's header, which folds it: 40px with a mouse, 44px under a finger. */
export const SECTION_HEAD_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full items-center justify-between gap-2 rounded-md px-1 text-left text-sm font-semibold text-neutral-50 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The fields of a section. */
export const SECTION_BODY_CLASS =
  'grid grid-cols-2 gap-2 px-1 pt-1 pb-3 max-[22rem]:grid-cols-1'

/** A field: its short label and its input side by side. */
export const FIELD_CLASS = 'flex min-w-0 items-center gap-2'

/** The label of a field. */
export const FIELD_LABEL_CLASS = 'w-12 shrink-0 text-xs text-neutral-300'

/** The input of a field: a number or a hex, in the mono face with every digit one width. */
export const INPUT_CLASS =
  'h-10 any-pointer-coarse:h-11 min-w-0 flex-1 rounded-md border border-white/20 bg-neutral-950 px-2 font-mono text-[13px] text-neutral-50 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white aria-invalid:border-red-300'

/** The words under a field that says what is wrong with it. */
export const ERROR_CLASS = 'col-span-2 text-xs text-red-300'

/** A button of the inspector: 40px with a mouse, 44px under a finger, pressed darker. */
export const BUTTON_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 min-w-20 items-center justify-center rounded-md border border-white/20 bg-neutral-800 px-3 text-sm font-medium text-neutral-50 hover:bg-neutral-700 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The choices of the layout: a group of radio buttons that stand side by side. */
export const SEGMENT_GROUP_CLASS = 'col-span-2 grid grid-cols-3 gap-1'

/** One choice of the layout, ringed and filled white while it is on. */
export const SEGMENT_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-neutral-800 px-2 text-sm font-medium text-neutral-50 hover:bg-neutral-700 active:brightness-[0.82] data-checked:border-white data-checked:bg-white data-checked:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter,background-color]'

/** The fill's row: a swatch, then the token's name or the colour. */
export const FILL_ROW_CLASS = 'col-span-2 flex min-w-0 items-center gap-2'

/** The swatch of a fill. */
export const SWATCH_CLASS = 'size-6 shrink-0 rounded-xs border border-white/40'

/** The name of a token: the point of the section, in the mono face. */
export const TOKEN_NAME_CLASS =
  'min-w-0 flex-1 truncate font-mono text-[13px] text-neutral-50'

/** A line of small print in the fill section. */
export const FINE_PRINT_CLASS = 'col-span-2 text-xs text-neutral-300'

/** The group of buttons that bind a token. */
export const TOKEN_CHOICES_CLASS = 'col-span-2 flex flex-wrap gap-2'

/** A sample of the key: a small panel in the inspector's own look. */
export const SAMPLE_CLASS =
  'rounded-sm border border-white/10 bg-neutral-950 p-2 text-sm text-neutral-100'

/** A sample row of the list, pinned as chosen. */
export const SAMPLE_CHOSEN_ROW_CLASS =
  'flex min-h-10 items-center gap-2 rounded-xs bg-sky-400/20 px-2 text-sm font-medium text-neutral-50 ring-2 ring-sky-300'

/**
 * A sample of the colour field, pinned as the keyboard's focus: the live input's own class list ({@link INPUT_CLASS}),
 * its ring held on, and its text in the middle of its height as an input sets it.
 */
export const SAMPLE_FOCUSED_INPUT_CLASS = `${INPUT_CLASS} flex items-center outline-2 outline-offset-1 outline-white`

/** The arrow of a section header that is folded: a drawn chevron that points right. */
export const CHEVRON_CLOSED_CLASS =
  'inline-block size-2 shrink-0 -rotate-45 border-r-2 border-b-2 border-current'

/** The arrow of a section header that is open: the same chevron, turned to point down. */
export const CHEVRON_OPEN_CLASS =
  'inline-block size-2 shrink-0 rotate-45 border-r-2 border-b-2 border-current'
