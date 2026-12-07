/**
 * The Tailwind classes of the dark mode specimen's React variant (the three-way switch with a soft fade). Only that
 * specimen loads this file, so a build that shows none of it holds no rule of these classes (`../shared/class-names.ts`
 * says why).
 *
 * The colours of the previewed page are not here: they come from the theme's tokens and stand in `style`, so that one
 * list of colours (`theme-model.ts`) feeds the page, the pictures of the key and the numbers.
 */

/** What gives the content of a pressed control a small give under motion: its children shrink to 0.96 while it is held, and the control itself keeps its size. Under reduced motion only the shade shows. */
const PRESS_GIVE_CLASS =
  'motion-safe:*:transition-transform motion-safe:*:duration-150 motion-safe:active:*:scale-[0.96]'

/** The column the specimen stands in. */
export const MODE_PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/**
 * What lets a surface of the previewed page cross-fade to the other theme over a quarter of a second. Under reduced motion
 * the page changes at once: nothing here moves without `motion-safe:`.
 */
const MODE_FADE_CLASS =
  'motion-safe:transition-colors motion-safe:duration-250 motion-safe:ease-out'

/** The previewed page: a docs page with a header, an article and a note, in the colours of the theme. */
export const MODE_PREVIEW_CLASS = `overflow-hidden rounded-2xl border ${MODE_FADE_CLASS}`

/** The header of the previewed page: its name at the left and the three-way switch at the right. */
export const MODE_HEADER_CLASS =
  'flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2'

/** The body of the previewed page: the article, and the note beside it from 1024 px. */
export const MODE_BODY_CLASS =
  'grid items-start gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_16rem]'

/** A card of the previewed page. */
export const MODE_CARD_CLASS = `rounded-xl border p-4 ${MODE_FADE_CLASS}`

/** The code in the article: two lines, each on one line. */
export const MODE_CODE_CLASS =
  'mt-3 flex flex-col rounded-lg border px-3 py-2 font-mono text-[13px] leading-5'

/** The pill that holds the three options of the switch. */
export const MODE_SWITCH_CLASS = `m-0 inline-flex min-w-0 gap-1 rounded-full border p-1 ${MODE_FADE_CLASS}`

/**
 * One option of the switch: a pill 44 px tall. Hover brightens it and a press darkens it, whichever theme the page is in,
 * and a ring that takes the page's accent stands off it for the keyboard.
 */
export const MODE_OPTION_CLASS = `inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-medium select-none hover:brightness-125 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-[background-color,color,filter] motion-safe:duration-250 ${PRESS_GIVE_CLASS}`

/** The row of the system setting's stand-in: a check box and its words, 44 px tall. The row answers a mouse (a shade lighter, a shade darker, eased), whatever the browser draws in the box. */
export const MODE_SYSTEM_ROW_CLASS =
  'flex min-h-11 w-fit cursor-pointer items-center gap-3 rounded-lg text-sm text-neutral-100 hover:brightness-125 active:brightness-[0.82] motion-safe:transition-[filter] motion-safe:duration-150'

/** The check box of the stand-in: a native one, drawn larger than the browser's own so that a finger finds it. */
export const MODE_SYSTEM_BOX_CLASS =
  'size-5 cursor-pointer accent-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The panel of the root's rule: the lines of CSS and the two pictures of a pull past the top edge. */
export const MODE_ROOT_PANEL_CLASS =
  'flex flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900/60 p-4 sm:flex-row sm:items-start'

/** The lines of CSS of the root's rule: each on one line, in Geist Mono. */
export const MODE_RULE_CLASS =
  'flex min-w-0 flex-col font-mono text-[13px] leading-5 text-neutral-100'

/** One line of the rule: never broken inside a CSS name. */
export const MODE_RULE_LINE_CLASS = 'whitespace-nowrap'

/** The two pictures of a pull past the top edge, side by side. */
export const MODE_PULL_ROW_CLASS = 'flex flex-wrap gap-4'

/** One picture of a pull, drawn as a small phone: a strip that the pull shows, then the page. */
export const MODE_PULL_FRAME_CLASS =
  'flex h-24 w-28 flex-col overflow-hidden rounded-lg border border-white/20'

/** The strip of a pull picture: what shows above the page when it is pulled down. */
export const MODE_PULL_STRIP_CLASS = 'block h-8 w-full'

/** A small picture of a theme in the key: a page, a card on it, a heading and a line. */
export const MODE_MINI_PAGE_CLASS = 'block rounded-lg border p-2'

/** The card of a small picture. */
export const MODE_MINI_CARD_CLASS =
  'block rounded-md border px-2 py-1.5 text-xs'

/** A small pinned option of the switch, for the key. */
export const MODE_MINI_OPTION_CLASS =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-4 text-sm font-medium select-none'

/** The look of a pinned option while the keyboard is on it. */
export const MODE_PINNED_FOCUS_CLASS =
  'outline-2 outline-offset-2 outline-white'
