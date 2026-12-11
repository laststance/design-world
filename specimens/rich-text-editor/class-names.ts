/**
 * The Tailwind classes of the rich text editor specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real part, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`data-pressed` on a button, `data-empty` and `aria-readonly` on the region) is written once: the
 * sample carries the same attribute.
 */

/** The strip of buttons over the region: the top of the editor's one box. */
export const TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-1 rounded-t-[11px] border border-white/20 bg-neutral-900 p-1'

/** The thin line between the marks of text and the lists. */
export const SEPARATOR_CLASS = 'mx-1 h-6 w-px bg-white/20'

/** The shape every toolbar button shares: 40 px square with a mouse, 44 px on a device with a touch screen. */
const FORMAT_BUTTON_SHAPE_CLASS =
  'relative inline-flex size-10 any-pointer-coarse:size-11 items-center justify-center rounded-md text-sm text-neutral-100'

/**
 * The look a toolbar button takes from its own state: switched on (`data-pressed`) it fills light with a dark glyph and
 * a bar under it, so that the state is more than a colour, and switched off by a read-only region it dims.
 */
const FORMAT_BUTTON_LOOK_CLASS =
  'data-pressed:bg-neutral-100 data-pressed:text-neutral-950 data-pressed:after:absolute data-pressed:after:bottom-1 data-pressed:after:h-0.5 data-pressed:after:w-4 data-pressed:after:rounded-full data-pressed:after:bg-current data-disabled:opacity-40'

/** The toolbar button: the shape and the look above, and what the pointer and the keyboard add. */
export const FORMAT_BUTTON_CLASS = `${FORMAT_BUTTON_SHAPE_CLASS} ${FORMAT_BUTTON_LOOK_CLASS} hover:bg-white/10 active:brightness-[0.82] data-pressed:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/** The look a sample of the state key takes from `data-pressed`, the same rules as the real button. */
export const FORMAT_BUTTON_SAMPLE_CLASS = `${FORMAT_BUTTON_SHAPE_CLASS} ${FORMAT_BUTTON_LOOK_CLASS}`

/** The pinned look of a toolbar button in each state the pointer and the keyboard make, for the samples of the key. */
export const PINNED_FORMAT_BUTTON_CLASS = {
  rest: '',
  hover: 'bg-white/10',
  focus: 'outline-2 outline-offset-1 outline-white',
  press: 'bg-white/20',
} as const

/**
 * The editing region: a text box of many lines under the toolbar, the bottom of the editor's one box. Its placeholder
 * stands in while it is empty (`data-empty`); read only (`aria-readonly`) it takes a quieter surface. The marks and the
 * lists are styled here, because the site's reset takes the browser's own look away. Its floor of 200px holds the
 * sample note at every width from 320px up (seven lines on a phone), so that Clear note and Load sample move nothing
 * below it (#657).
 */
export const REGION_SHAPE_CLASS =
  'relative min-h-50 max-h-64 overflow-y-auto rounded-b-lg border border-t-0 border-white/20 bg-neutral-950 p-3 text-sm leading-6 text-neutral-100 data-empty:before:pointer-events-none data-empty:before:absolute data-empty:before:content-[attr(data-placeholder)] data-empty:before:text-neutral-400 aria-readonly:bg-neutral-900 aria-readonly:text-neutral-200 [&_b]:font-bold [&_em]:italic [&_i]:italic [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:min-h-6 [&_strong]:font-bold [&_u]:underline [&_ul]:list-disc [&_ul]:ps-6'

/** The real region: the shape above, and the ring that the keyboard's place draws inside its edge. */
export const REGION_CLASS = `${REGION_SHAPE_CLASS} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white`

/** The pinned look of the region in the state the keyboard makes, for the sample of the state key. */
export const PINNED_REGION_CLASS = {
  rest: '',
  focus: 'outline-2 -outline-offset-2 outline-white',
} as const

/**
 * A scroll shadow on the box's ground (`--color-neutral-950`): two covers that move with the content and hide an edge
 * once the reader has reached it, over two light edges that stay with the box, so that a phone, which draws no scroll
 * bar, shows that more waits past a side. The pattern of the scroll view's `pane-cue`, along the x axis.
 */
const SCROLL_SHADOW_X_CLASS =
  '[background:linear-gradient(to_right,var(--color-neutral-950)_30%,transparent)_0_0/28px_100%_no-repeat_local,linear-gradient(to_left,var(--color-neutral-950)_30%,transparent)_100%_0/28px_100%_no-repeat_local,linear-gradient(to_right,rgb(255_255_255/0.2),transparent)_0_0/14px_100%_no-repeat_scroll,linear-gradient(to_left,rgb(255_255_255/0.2),transparent)_100%_0/14px_100%_no-repeat_scroll,var(--color-neutral-950)]'

/**
 * The box that shows what the editor keeps: monospace markup, never wider than the page. A tag or a word never breaks
 * inside itself (`whitespace-pre`, where a wrap broke "Saturday.</p>" in the stage's 342px), so a line wider than the box
 * scrolls inside it: the box is a named region that the keyboard reaches (`tabIndex`, `role`, `aria-label` on the
 * element), with the ring that every control of the page draws.
 */
export const KEPT_CLASS = `overflow-x-auto rounded-lg border border-white/10 p-3 font-mono text-xs leading-5 whitespace-pre text-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${SCROLL_SHADOW_X_CLASS}`

/** The small heading of a part of the page. */
export const PART_HEADING_CLASS = 'text-sm font-semibold text-neutral-50'

/** A key cap, as the state key draws the keys of the shortcuts. */
export const KEY_CAP_CLASS =
  'inline-flex min-w-7 items-center justify-center rounded border border-white/25 bg-white/10 px-1.5 py-0.5 align-top font-mono text-xs text-neutral-50'

/** A control that is on: the quiet button, filled light, with a dark label. */
export const TOGGLE_ON_CLASS =
  'aria-pressed:border-white aria-pressed:bg-neutral-100 aria-pressed:text-neutral-950 aria-pressed:hover:bg-white'

/** A control that is off: dimmed, with a dashed edge, and out of the tab order. */
export const OFF_BUTTON_CLASS =
  'disabled:cursor-not-allowed disabled:border-dashed disabled:border-white/15 disabled:bg-transparent disabled:text-neutral-400 disabled:hover:bg-transparent'
