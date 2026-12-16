/**
 * The Tailwind classes of the docs layout specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */
import { PRESS_CLASS, RING_DARK_CLASS } from '../shared/screen-class-names.ts'

/** The shade and the lift every control of the docs screen answers with, under the pointer and the press. */
const ANSWER_CLASS = `${PRESS_CLASS} ${RING_DARK_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/** The bar across the top of the whole screen. */
export const DOCS_HEADER_CLASS =
  'shrink-0 border-b border-white/10 bg-slate-900 text-slate-100'

/** A section link of the header: a pill, the current one lit and heavier. */
export const SECTION_LINK_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 items-center rounded-full px-4 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white aria-[current=true]:bg-white/15 aria-[current=true]:text-white aria-[current=true]:hover:bg-white/25 ${ANSWER_CLASS}`

/** The search button: a pill with its words and the key that opens it. */
export const SEARCH_BUTTON_CLASS = `ml-auto flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white/10 px-4 text-sm text-slate-200 hover:bg-white/15 ${ANSWER_CLASS}`

/** The key hint inside the search button. */
export const KEY_HINT_CLASS =
  'grid size-6 place-items-center rounded-md bg-white/15 font-mono text-xs leading-4 text-slate-100'

/** A button of the bar under the header on a window too narrow for three columns. */
export const FOLD_BUTTON_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white/5 px-3 text-sm font-medium text-slate-100 hover:bg-white/10 aria-expanded:bg-white/15 ${ANSWER_CLASS}`

/**
 * The tree: a column from 896 px; below it a panel that lies over the article while it is open. The panel stands a step
 * lighter than the article under it, with a rule of 2px at its foot (the review of #279, `pr279-wd-104`: on the
 * article's own ground, with a rule of 10 per cent white and a shadow that a dark ground hides, its edge cut the title
 * through its letters and read as part of the menu), and the article under it is dimmed ({@link OPEN_PANEL_SCRIM_CLASS}).
 * Beside the page it fades its last 2.5rem, so that a list cut at its foot reads as one that goes on (`DESIGN.md`, "A
 * scroll area shows that more lies beyond its edge": in the stage's 1024 by 576px window it ended on a whole row); its
 * room at the foot is wider than the fade. The tree is no Tab stop of its own, though it scrolls (`tabIndex={-1}`: Firefox
 * makes a box that scrolls one, #1102), so its links are the stops. A press on its gap still gives it the focus, and a
 * key then draws the keyboard's ring round it, which the mask would cut, so the tree drops the fade while it has the
 * focus.
 */
export const TREE_CLASS =
  'flex-col gap-0.5 overflow-y-auto border-white/10 bg-slate-950 p-3 text-sm text-slate-200 max-[55.99rem]:absolute max-[55.99rem]:inset-x-0 max-[55.99rem]:top-0 max-[55.99rem]:z-20 max-[55.99rem]:max-h-full max-[55.99rem]:border-b-2 max-[55.99rem]:border-white/30 max-[55.99rem]:bg-slate-900 max-[55.99rem]:shadow-[0_20px_40px_rgb(0_0_0/0.5)] min-[56rem]:w-[16.5rem] min-[56rem]:shrink-0 min-[56rem]:border-r min-[56rem]:pb-36 min-[56rem]:[mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)] min-[56rem]:focus-visible:[mask-image:none]'

/** The outline: a column from 896 px; below it a panel that lies over the article while it is open, with the edge of {@link TREE_CLASS}. */
export const OUTLINE_CLASS =
  'flex-col gap-1 overflow-y-auto border-white/10 bg-slate-950 p-3 text-sm text-slate-300 max-[55.99rem]:absolute max-[55.99rem]:inset-x-0 max-[55.99rem]:top-0 max-[55.99rem]:z-20 max-[55.99rem]:border-b-2 max-[55.99rem]:border-white/30 max-[55.99rem]:bg-slate-900 max-[55.99rem]:shadow-[0_20px_40px_rgb(0_0_0/0.5)] min-[56rem]:w-48 min-[56rem]:shrink-0 min-[56rem]:border-l'

/**
 * The scrim of an open panel: the article's scroller is dimmed while a panel lies over it, below 896 px, where the panels
 * are layers. It is a filter, so nothing moves, and it comes over 200 ms for a reader who welcomes motion.
 */
export const OPEN_PANEL_SCRIM_CLASS =
  'max-[55.99rem]:brightness-50 motion-safe:transition-[filter] motion-safe:duration-200'

/** The small capital label of a section of the tree. */
export const TREE_LABEL_CLASS =
  'px-2 pt-4 pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase'

/** A row of the tree: a group's button or a page's link, the current page coloured, heavier and marked by a bar. */
export const TREE_ROW_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left hover:bg-white/10 hover:text-white aria-[current=page]:font-semibold aria-[current=page]:text-teal-300 aria-[current=page]:shadow-[inset_2px_0_0_var(--color-teal-300)] ${ANSWER_CLASS}`

/** The pages inside an open group, on a thin vertical rule. */
export const TREE_CHILDREN_CLASS =
  'ml-3 flex flex-col gap-0.5 border-l border-white/15 pl-2'

/** A link of the outline: the heading being read is coloured, heavier and marked by a bar. */
export const OUTLINE_LINK_CLASS = `flex min-h-10 any-pointer-coarse:min-h-11 items-center rounded-lg px-2 hover:bg-white/10 hover:text-white aria-[current=location]:font-semibold aria-[current=location]:text-teal-300 aria-[current=location]:shadow-[inset_2px_0_0_var(--color-teal-300)] ${ANSWER_CLASS}`

/** The article's column: a reading width, centred in what the middle column leaves, with a gutter at its end where the floating button stands. */
export const ARTICLE_CLASS =
  'mx-auto w-full max-w-[44rem] py-6 pr-16 pl-5 md:pl-8 [&>p+p]:mt-4'

/**
 * A paragraph of the article. Two paragraphs in a row stand 16px apart ({@link ARTICLE_CLASS}): they had no margin, and
 * "The mark is kept with the ledger..." ran into "If a team keeps several ledgers..." (the review of #279, `pr279-mi-101`).
 */
export const PARAGRAPH_CLASS = 'text-base leading-7 text-slate-200'

/** A heading of the second level: it keeps room under the top of the scroller, so that a jump to it lands clear. */
export const H2_CLASS =
  'mt-10 mb-3 scroll-mt-4 text-2xl font-semibold text-white'

/** The quiet callout: a bar at its start and soft words, a note that can be skipped. */
export const NOTE_CLASS =
  'my-5 rounded-r-lg border-l-4 border-slate-500 bg-slate-900 px-4 py-3 text-slate-300'

/** The loud callout: an orange frame, an icon and a label in words, a warning that must be read. */
export const WARNING_CLASS =
  'my-5 rounded-xl border-2 border-amber-500 bg-amber-950/40 px-4 py-3 text-slate-100'

/**
 * A piece of code inside a sentence: 13px (Geist Mono's descent rounds the same on every machine at 12, 13 and 16px) with
 * a line height under its line's (16px in a 20px or a 24px line), so that the line keeps its height on every machine. It
 * is an inline box (`whitespace-nowrap`), not an inline-block on the baseline, so it moves to the next line whole without
 * depending on machine baseline rounding (`DESIGN.md`, "A number stays with its unit, and a short name stays whole").
 */
export const INLINE_CODE_CLASS =
  'rounded bg-white/10 px-1.5 py-0.5 font-mono text-[13px] leading-4 whitespace-nowrap'

/** The floating assistant button: a round button pinned to the foot of the scroller, in the gutter at the article's end, clear of the text. */
export const ASSISTANT_BUTTON_CLASS = `grid size-12 cursor-pointer place-items-center rounded-full bg-teal-300 text-slate-950 shadow-[0_8px_24px_rgb(0_0_0/0.5)] hover:bg-teal-200 ${ANSWER_CLASS}`

/**
 * The scrolling main column of the docs screen: slate ground with scroll padding for the floating button and a CSS
 * scroll shadow (`local` covers over `scroll` shadows) that shows at the lower edge while more of the article waits below.
 */
export const ARTICLE_SCROLLER_CLASS =
  'scroll-pb-24 bg-slate-950 bg-no-repeat text-slate-100 [background-attachment:local,local,scroll,scroll] [background-image:linear-gradient(var(--color-slate-950)_40%,transparent),linear-gradient(transparent,var(--color-slate-950)_60%),linear-gradient(rgb(255_255_255/0.2),transparent),linear-gradient(to_top,rgb(255_255_255/0.2),transparent)] [background-position:0_0,0_100%,0_0,0_100%] [background-size:100%_28px,100%_28px,100%_14px,100%_14px]'
