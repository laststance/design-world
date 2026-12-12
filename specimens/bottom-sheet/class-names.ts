/**
 * The Tailwind classes of the two bottom sheet specimens (Modal and Standard). Only they load this file, so a build that
 * shows neither holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * Motion is written under `motion-safe:` and, where the drag must follow the finger at once, as
 * `motion-safe:data-swiping:` (a variant that comes later in Tailwind's order than `data-swiping:` alone and so would
 * lose to the transition's own duration). A reader who asked for less motion gets the sheet at its height with no
 * transition at all.
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real handle bar, and once pinned as plain classes on the sample of the state key.
 */

/**
 * The dimmed page behind a modal sheet: the same dimming at half height and at full height, fading in when the sheet
 * opens and out when it closes. (Base UI's own `--drawer-swipe-progress` would make it vanish at the lowest height,
 * which suits a drawer that is only a drawer when fully out and not a modal sheet.)
 */
export const SCRIM_CLASS =
  'fixed inset-0 min-h-dvh bg-black/60 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-[450ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]'

/** The frame the sheet slides in: the whole window, with the sheet at its bottom edge. */
export const VIEWPORT_CLASS =
  'fixed inset-0 flex touch-none items-end justify-center'

/** The frame of a standard sheet: it takes no press itself, so the page behind stays usable around the sheet. */
export const STANDARD_VIEWPORT_CLASS = `${VIEWPORT_CLASS} pointer-events-none`

/**
 * The sheet: as wide as a phone and no wider than 640 px on a big window, with a 28 px curve on its top corners. Its
 * transform moves it to the height it rests at and follows the drag (`--drawer-snap-point-offset`,
 * `--drawer-swipe-movement-y`); its bottom padding takes the same length, so that the part that scrolls is exactly the
 * part that shows.
 */
export const POPUP_CLASS =
  '[--top-margin:1rem] [--bleed:3rem] relative z-1 flex h-[calc(100dvh-var(--top-margin))] min-h-0 w-full max-w-[40rem] flex-col overflow-visible rounded-t-[1.75rem] border-t border-white/10 bg-neutral-900 text-neutral-100 shadow-[0_-16px_48px_rgb(0_0_0/0.5)] outline-none touch-none [padding-bottom:max(0px,calc(var(--drawer-snap-point-offset)+var(--drawer-swipe-movement-y)))] [transform:translateY(calc(var(--drawer-snap-point-offset)+var(--drawer-swipe-movement-y)))] after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-(--bleed) after:bg-[inherit] after:content-[""] data-ending-style:[padding-bottom:0] data-ending-style:[transform:translateY(calc(100%+2px))] data-starting-style:[padding-bottom:0] data-starting-style:[transform:translateY(calc(100%+2px))] motion-safe:transition-[transform,box-shadow] motion-safe:duration-[450ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] motion-safe:data-swiping:duration-0'

/** The popup of a standard sheet: it takes presses again, which its frame does not. */
export const STANDARD_POPUP_CLASS = `${POPUP_CLASS} pointer-events-auto`

/**
 * The part under the title that holds the facts: it scrolls within the part of the sheet that shows, and takes the
 * keyboard. A fade of 24px at its foot says more lies below (`DESIGN.md`, "A scroll area shows that more lies beyond its
 * edge": at its peek height the standard sheet's facts scrolled a strip 24px tall with no sign, and a row cut by the edge
 * at one height falls between two rows at another, #852): a box after the facts, in place of the room the body kept at
 * its foot, that sticks to the foot of the part that shows and lies over the facts there while more lies below, and
 * stands under the last row once the body is scrolled to its end.
 */
export const CONTENT_CLASS =
  "min-h-0 flex-1 touch-auto overflow-y-auto overscroll-contain px-5 pb-[env(safe-area-inset-bottom,0px)] after:pointer-events-none after:sticky after:bottom-0 after:-mx-5 after:block after:h-6 after:bg-linear-to-b after:from-transparent after:to-neutral-900 after:content-[''] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"

/**
 * The drag handle's zone: 96 by 44 px, so that a finger or a pointer finds it, with the bar drawn inside. It is no
 * button, because Base UI starts no mouse drag on one; the Expand button beside the title is its keyboard alternative.
 */
export const HANDLE_ZONE_CLASS =
  'group mx-auto flex h-11 w-24 shrink-0 cursor-grab items-center justify-center active:cursor-grabbing'

/**
 * The Expand button: a square quiet button, 40 px with a mouse and 44 px on a device with a touch screen, with a chevron that points
 * the way a press moves the sheet.
 */
export const EXPAND_BUTTON_CLASS =
  'relative inline-flex size-10 any-pointer-coarse:size-11 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The bar of the handle: 40 by 6 px, a step lighter under the pointer and at its lightest while pressed. */
export const HANDLE_BAR_CLASS =
  'h-1.5 w-10 rounded-full bg-white/40 group-hover:bg-white/70 group-active:bg-white/30 motion-safe:transition-colors motion-safe:duration-150'

/** The header of the sheet: the trail's name and its one line, beside the Close button. */
export const HEADER_CLASS =
  'flex shrink-0 items-start justify-between gap-3 px-5 pb-4'

/** The trail's name. */
export const TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The trail's one line. */
export const SUMMARY_CLASS = 'mt-0.5 text-sm text-neutral-300'

/** The list of facts: a label and its value on each row, split by thin lines. */
export const FACTS_CLASS = 'divide-y divide-white/10 text-sm'

/** One row of the facts. */
export const FACT_ROW_CLASS =
  'flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5'

/** The map of the standard sheet's page: a box with a faint grid of streets, and its pins on top. */
export const MAP_CLASS =
  'relative h-64 overflow-hidden rounded-lg border border-white/10 bg-neutral-950 bg-[linear-gradient(rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.05)_1px,transparent_1px)] bg-[size:2rem_2rem]'

/** A pin on the map: a button 44 px square, with the trail's name beside its dot. */
export const PIN_CLASS =
  'absolute flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-white/20 bg-neutral-900 px-3 text-sm font-medium text-neutral-100 hover:bg-neutral-800 active:bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-white aria-pressed:bg-neutral-100 aria-pressed:text-neutral-950 aria-pressed:hover:bg-neutral-200 aria-pressed:active:bg-neutral-300 motion-safe:transition-colors motion-safe:duration-150'

/** The row of a trail on the modal sheet's page. */
export const TRAIL_ROW_CLASS =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-white/10 bg-neutral-950 p-4'

/** The sample sheet of the state key: a small frame, with the dimmed page when the sheet is modal. */
export const SAMPLE_FRAME_CLASS =
  'relative h-28 w-full max-w-60 overflow-hidden rounded-lg border border-white/10 bg-neutral-950'

/** The dimmed layer of a sample frame. */
export const SAMPLE_SCRIM_CLASS = 'absolute inset-0 bg-black/60'

/** The sample sheet itself: a card at the bottom edge of its frame, whose height the sample sets. Its top corners are 6px, under the 8px corner of the frame that holds it one pixel in. */
export const SAMPLE_SHEET_CLASS =
  'absolute inset-x-2 bottom-0 flex flex-col items-center rounded-t-md border-t border-white/10 bg-neutral-900 px-2 pt-1 text-center text-xs text-neutral-100'

/** How tall a sample sheet is at each height, inside the sample's frame. */
export const SAMPLE_SHEET_HEIGHT_CLASS = {
  peek: 'h-9',
  half: 'h-16',
  full: 'h-24',
} as const

/** A sample sheet that is being dragged down: lower than its height, with the finger on it. */
export const SAMPLE_DRAGGED_CLASS = 'translate-y-4'

/** The line of a pinned status under a sample, in the key's cell. */
export const SAMPLE_STATUS_CLASS =
  'w-full max-w-60 rounded-md border border-white/10 bg-neutral-950 px-2 py-1.5 text-xs text-neutral-200'

/** The bar of a sample handle, before a look is pinned on it. */
export const SAMPLE_BAR_CLASS = 'h-1.5 w-10 rounded-full'

/** The pinned look of the handle bar in each state the pointer makes, for the samples of the state key. */
export const PINNED_HANDLE_CLASS = {
  rest: 'bg-white/40',
  hover: 'bg-white/70',
  press: 'bg-white',
} as const

/** The Expand button as a sample holds it: a small square with the chevron, at rest. */
export const SAMPLE_EXPAND_CLASS =
  'absolute top-5 right-2 inline-flex size-5 items-center justify-center rounded border border-white/15 bg-white/5 text-neutral-100'

/** The ring the keyboard draws round the Expand button, as a sample holds it. */
export const SAMPLE_EXPAND_FOCUS_CLASS =
  'outline-2 outline-offset-1 outline-white'
