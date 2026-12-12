/**
 * The Tailwind classes of the off canvas specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written once on the real control. The
 * panel and the scrim take their looks from the `data-phase` attribute, which the component sets from the panel's
 * phase, so that the key's pinned samples and the real panel share one meaning for each phase.
 */

/** The page of the specimen: a column with the intro, the status line, the made-up window and the key. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The status line: it names the state the page is in and says what that state means. It keeps room for the longest sentence. */
export const STATUS_CLASS =
  'min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/**
 * The made-up app window of the narrow layout: a phone-width box that clips the panel while it is off the canvas. Its
 * corner (21 px) is the note's (8 px) plus the 13 px between their edges.
 */
export const PHONE_FRAME_CLASS =
  'relative h-[27rem] w-full max-w-[22rem] overflow-hidden rounded-[21px] border border-white/15 bg-neutral-900'

/**
 * The made-up app window of the wide layout: the sidebar and the content side by side. Its corner (21 px) is the note's
 * (8 px) plus the 13 px between their edges, matching the narrow frame.
 */
export const DESKTOP_FRAME_CLASS =
  'flex h-[27rem] w-full max-w-[40rem] overflow-hidden rounded-[21px] border border-white/15 bg-neutral-900'

/** The page of the made-up app, which is out of reach while the panel is a modal one. */
export const APP_PAGE_CLASS = 'flex h-full min-w-0 flex-1 flex-col'

/** The top bar of the made-up app. */
export const TOP_BAR_CLASS =
  'flex items-center gap-2 border-b border-white/10 bg-neutral-950 px-2 py-2'

/** A button of the specimen: 44 px tall, with the ring of the site's controls on focus and a hover and a press look. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 px-3 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The made-up app's name in its top bar. */
export const APP_NAME_CLASS = 'text-sm font-semibold text-neutral-50'

/** The content of the made-up app: a heading and three cards. */
export const APP_BODY_CLASS =
  'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3'

/** One card of the made-up app. */
export const CARD_CLASS =
  'rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-neutral-200'

/**
 * The scrim of the narrow layout: it dims the page while the panel is in, and takes a press to close it. It is a
 * picture for the pointer only (the Close button and Escape are the keyboard's way), so it is out of the Tab order.
 */
export const SCRIM_CLASS =
  'pointer-events-none absolute inset-0 z-10 bg-black/60 opacity-0 data-[phase=open]:pointer-events-auto data-[phase=open]:opacity-100 data-[phase=opening]:pointer-events-auto data-[phase=opening]:opacity-100 motion-safe:transition-opacity motion-safe:duration-250 motion-safe:ease-out'

/**
 * The panel of the narrow layout: off the left edge while closed (and out of sight, so that it is no stop for Tab and no
 * line for a screen reader), and slid in while opening and open. A panel on its way out stays in view until its slide ends,
 * and goes out of sight with the slide's last frame: its `visibility` turns with the slide, so that no timer of the same
 * length decides when (#869: the press read found Close drawn 256px to the side in Firefox, once the slide had ended and
 * before the timer had marked the panel closed). Only the way out turns `visibility` with the slide: on the way in the
 * panel is shown at once, or the focus that the panel asks for would land on a control still out of sight.
 */
export const PANEL_CLASS =
  'absolute inset-y-0 left-0 z-20 flex w-64 -translate-x-full flex-col border-r border-white/10 bg-neutral-900 shadow-[8px_0_32px_rgb(0_0_0/0.5)] data-[phase=closed]:invisible data-[phase=closing]:invisible data-[phase=open]:translate-x-0 data-[phase=opening]:translate-x-0 motion-safe:transition-transform motion-safe:duration-250 motion-safe:ease-out motion-safe:data-[phase=closing]:transition-[transform,translate,scale,rotate,visibility]'

/** The sidebar of the wide layout: the same menu, a plain part of the page. */
export const SIDEBAR_CLASS =
  'flex h-full w-44 shrink-0 flex-col border-r border-white/10 bg-neutral-900'

/** The header of the panel: its title, and its Close button in the narrow layout. */
export const PANEL_HEADER_CLASS =
  'flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2'

/** The title of the panel. */
export const PANEL_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The list of destinations in the panel. */
export const MENU_LIST_CLASS = 'flex flex-col gap-1 p-2'

/**
 * One destination: a full-width, 44 px button, marked while it is the current one. The current one's press drops its
 * fill under the mark's, where 0.82 of the lighter hover was the mark again (#769).
 */
export const DESTINATION_CLASS =
  'flex h-11 w-full items-center rounded-md px-3 text-left text-sm font-medium text-neutral-200 hover:bg-white/10 active:brightness-[0.82] aria-[current=page]:bg-white/15 aria-[current=page]:text-neutral-50 aria-[current=page]:hover:bg-white/20 aria-[current=page]:active:bg-white/5 aria-[current=page]:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The little window of one state in the key. */
export const MINI_FRAME_CLASS =
  'relative block h-24 w-full max-w-36 overflow-hidden rounded-lg border border-white/20 bg-neutral-900'

/** The bar of a sample, with the menu button's place. */
export const MINI_BAR_CLASS =
  'flex h-6 items-center gap-1 border-b border-white/10 bg-neutral-950 px-1.5'

/** The menu button of a sample, drawn as three lines in a small square. */
export const MINI_BUTTON_CLASS =
  'grid size-4 place-items-center rounded-sm border border-white/30 text-[13px] leading-none text-neutral-200'

/** The ring of a sample whose menu button has focus again. */
export const MINI_FOCUS_CLASS = 'outline-2 outline-offset-1 outline-white'

/** The panel of a sample, in the place each state gives it. */
export const MINI_PANEL_CLASS = {
  closed: '-translate-x-full',
  opening: '-translate-x-1/2',
  open: 'translate-x-0',
  closing: '-translate-x-1/2',
  focusReturned: '-translate-x-full',
  inline: 'translate-x-0',
} as const

/** The scrim of a sample, as dark as each state makes it. */
export const MINI_SCRIM_CLASS = {
  closed: 'opacity-0',
  opening: 'opacity-30',
  open: 'opacity-60',
  closing: 'opacity-30',
  focusReturned: 'opacity-0',
  inline: 'opacity-0',
} as const
