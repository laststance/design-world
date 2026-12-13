/**
 * The Tailwind classes of the inset bar specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on a real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

/** The ring of the keyboard: a white outline that stands 2px off the control. */
const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The bar's frame: it sticks 12px under the window's top and floats 12px in from its sides. */
export const BAR_FRAME_CLASS = 'sticky top-3 z-30 mx-3 mt-3'

/**
 * The screen's main area, which the article scrolls in under the bar: its top scroll padding is the bar's own 12px
 * (`top-3`), not the document's 64px. Chromium and WebKit scroll a focused control out of a scroller's top padding, and a
 * control of the stuck bar stands 18px under the area's top: a Tab or Shift+Tab into the bar took the scrolled article
 * back to its top (issue #929). The area holds no stop under the bar, so no focus can land behind it. The `!` is needed:
 * the document's 64px (`:where(*)` of `SpecimenDocument.astro`) stands outside Tailwind's layers, and a rule outside the
 * layers wins over every utility of the `utilities` layer that is not `!important`.
 */
export const ARTICLE_SCROLLER_CLASS = 'scroll-pt-3!'

/**
 * The bar itself: a landmark whose ground is a layer of its own, behind its row, so that the panel can blur the page itself.
 * It is the container (`bar`) that the bar's own parts ask how wide they may be: the window is wider than the bar, since
 * the screen's rail and the frame's sides come off it, so a window's breakpoint would fold the bar too late. The links,
 * the dropdown and "Contact us" stand in the row from a bar of 46rem (736px; the row needs about 700px), and fold into the
 * Menu button and its sheet below it.
 */
export const BAR_NAV_CLASS = '@container/bar relative isolate mx-auto max-w-5xl'

/** The bar's row of controls. */
export const BAR_ROW_CLASS = 'flex items-center gap-1 px-2 py-1.5'

/**
 * The bar's ground: a solid colour where the browser cannot blur, and a blurred, see-through one where it can. Once
 * content lies under the bar (`data-scrolled`) the ground is denser and its edge brighter, so that words over a bright
 * picture keep their contrast.
 */
export const BAR_GROUND_CLASS =
  'absolute inset-0 -z-10 rounded-2xl border border-white/10 bg-neutral-900 shadow-lg shadow-black/30 supports-[backdrop-filter]:bg-neutral-950/55 supports-[backdrop-filter]:backdrop-blur-xl group-data-scrolled/bar:border-white/20 group-data-scrolled/bar:bg-neutral-900 group-data-scrolled/bar:supports-[backdrop-filter]:bg-neutral-950/75 motion-safe:transition-colors motion-safe:duration-200'

/** The pinned look of the ground in the key: the same classes, with the scrolled look held on. */
export const PINNED_GROUND_CLASS = {
  top: 'border-white/10 bg-neutral-950/55',
  scrolled: 'border-white/20 bg-neutral-950/75',
} as const

/** A link or a button of the bar: 40px high with a mouse, 44px on a touch screen. */
export const BAR_ITEM_CLASS = `group inline-flex h-10 whitespace-nowrap any-pointer-coarse:h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-lg px-3 text-sm font-medium text-neutral-200 hover:bg-white/10 hover:text-white active:brightness-[.82] data-popup-open:bg-white/10 data-popup-open:text-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** The dropdown's own button: the chevron after its words takes 2px less room on its side (10px) than the words (12px). */
export const BAR_DROPDOWN_ITEM_CLASS = `${BAR_ITEM_CLASS} pr-2.5`

/** What is inside a control, which gives a little under a press (never the control itself). */
export const GIVE_CLASS =
  'inline-flex items-center gap-1 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]'

/** The bar's one light control. */
export const BAR_MAIN_CLASS = `group inline-flex h-10 whitespace-nowrap any-pointer-coarse:h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg bg-neutral-100 px-4 text-sm font-semibold text-neutral-950 hover:bg-white active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** The brand's link: the bar's first stop. Its mark takes 2px less room on its own side (6px) than its words (8px). */
export const BRAND_CLASS = `group inline-flex h-10 whitespace-nowrap any-pointer-coarse:h-11 min-w-11 items-center gap-2 rounded-lg pr-2 pl-1.5 text-base font-semibold tracking-tight text-white hover:bg-white/10 active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** The panel's frame: it hangs from the trigger, with a 12px bridge of its own so that a pointer crossing the gap never leaves it. */
export const PANEL_FRAME_CLASS =
  'invisible absolute top-full left-0 z-40 w-[min(26rem,calc(100vw-2rem))] pt-3 opacity-0 data-open:visible data-open:opacity-100 motion-safe:translate-y-1 motion-safe:transition-[opacity,translate,visibility] motion-safe:duration-150 motion-safe:data-open:translate-y-0 motion-safe:data-open:transition-[opacity,translate]'

/** The panel's face: the bar's material, one step denser, since it lies over whatever the page holds. */
export const PANEL_FACE_CLASS =
  'rounded-2xl border border-white/15 bg-neutral-900 p-2 shadow-2xl shadow-black/50 supports-[backdrop-filter]:bg-neutral-950/80 supports-[backdrop-filter]:backdrop-blur-xl'

/** A destination in the panel: its title over its line, the whole row the link, its corner concentric with the panel's (16px less the 9px it stands in). */
export const DESTINATION_CLASS = `group grid min-h-14 gap-0.5 rounded-[7px] px-3 py-2 hover:bg-white/10 active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${FOCUS_RING}`

/** A destination pinned as hovered, for the key. */
export const PINNED_DESTINATION_CLASS = 'bg-white/10'

/** The pinned look of the keyboard's ring, for the key. */
export const PINNED_FOCUS_CLASS = 'outline-2 outline-offset-2 outline-white'

/** The pinned look of a press, for the key: the shade a pressed control takes. */
export const PINNED_PRESS_CLASS = 'brightness-[.82]'

/** The pinned look of a control with its panel open, for the key. */
export const PINNED_OPEN_CLASS = 'bg-white/10 text-white'

/** The page's reading column. */
export const COLUMN_CLASS = 'mx-auto w-full max-w-2xl px-4'

/** The sheet that the Menu button opens where the bar is narrower than 46rem: the bar's material, under the bar, holding every destination. */
export const SHEET_CLASS =
  'invisible absolute inset-x-0 top-full mt-2 grid gap-1 rounded-2xl border border-white/15 bg-neutral-900 p-2 opacity-0 shadow-2xl shadow-black/50 data-open:visible data-open:opacity-100 supports-[backdrop-filter]:bg-neutral-950/85 supports-[backdrop-filter]:backdrop-blur-xl motion-safe:transition-[opacity,visibility] motion-safe:duration-150 motion-safe:data-open:transition-opacity @min-[46rem]/bar:hidden'

/** A link in the sheet: a row at least 44px high. */
export const SHEET_LINK_CLASS =
  'group flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * The bar's main action as the sheet's last row: the light fill of {@link BAR_MAIN_CLASS}, the whole width of the sheet and
 * at least 44px high. It stands in the sheet only where the bar itself has no room for the action (a bar under 30rem),
 * so that a phone reader reaches "Get Cindermoth" from the Menu, and a wider bar never lists it twice.
 */
export const SHEET_MAIN_CLASS = `group mt-1 flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-neutral-100 px-3 text-sm font-semibold text-neutral-950 hover:bg-white active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 @min-[30rem]/bar:hidden ${FOCUS_RING}`
