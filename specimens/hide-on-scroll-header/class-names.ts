/**
 * The Tailwind classes of the hide-on-scroll header specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written twice on purpose: once behind its own
 * selector on the real control, and once pinned as plain classes on the sample of the state key. A Tailwind class has
 * to appear whole in a source file, so the two cannot be built from one string. A look that a `data-` attribute holds
 * (`data-visible`, `data-scrolled`, `data-disabled`) is written once: the sample carries the same attribute.
 */

/** A tool button above the page: 44 px tall, and dashed and dim while it is disabled (it stays in the tab order). */
export const TOOL_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] data-disabled:border-dashed data-disabled:border-white/15 data-disabled:text-neutral-400 data-disabled:hover:bg-white/5 data-disabled:active:border-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The scroll container: the made-up page the header belongs to. It scrolls on its own and takes the keyboard (it has a
 * name and a tab stop). Its top scroll padding is the header's own inset (0), not the document's 64px: Chromium and
 * WebKit scroll a focused control out of a scroller's top padding, and the search field of the stuck header stands 11px
 * under the page's top, so a Tab or a press on it took the scrolled page back to its top (#959). The page holds no stop
 * under the header. The `!` is needed: the document's rule stands outside Tailwind's layers, and the `scroll-pt-16` that
 * stood here never applied.
 */
export const SCROLLER_CLASS =
  'relative h-[min(30rem,62dvh)] overflow-y-auto scroll-pt-0! rounded-[10px] border border-white/15 bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * The header: sticky at the top of the scroller, and moved out of it by its own height when the page says it is not
 * visible. The slide is a transition of the transform only, under no-preference: with less motion asked for, it is at
 * once. Its shadow shows while it covers the page, never while it is away.
 */
export const HEADER_CLASS =
  'sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-white/10 bg-neutral-900/95 px-3 backdrop-blur-md data-[visible=false]:-translate-y-full data-[scrolled=true]:data-[visible=true]:shadow-lg data-[scrolled=true]:data-[visible=true]:shadow-black/60 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out'

/** The name of the fake publication, at the header's left. */
export const BRAND_CLASS =
  'flex shrink-0 items-center gap-2 text-sm font-semibold tracking-wide text-neutral-50'

/** The little square before the name: a drawing, no logo. */
export const BRAND_MARK_CLASS = 'size-6 rounded-md bg-neutral-200'

/** The header's search field: 44 px tall, with the white ring of the site's controls on focus. */
export const SEARCH_FIELD_CLASS =
  'h-11 min-w-0 flex-1 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The header's menu button: 44 px tall, lighter while the menu is open. Its icon comes last, so the icon's side (`pr-2.5`) has 2px less room than the words' side (`pl-3`). */
export const MENU_BUTTON_CLASS =
  'inline-flex h-11 shrink-0 items-center gap-2 rounded-md border border-white/20 bg-white/5 pl-3 pr-2.5 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] data-popup-open:border-white/60 data-popup-open:bg-white/15 data-popup-open:active:bg-neutral-950 data-popup-open:active:border-white/15 data-popup-open:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The box that holds the open menu, above the page and the header. */
export const MENU_POSITIONER_CLASS = 'z-50'

/** The open menu: a small dark panel. */
export const MENU_POPUP_CLASS =
  'min-w-44 rounded-lg border border-white/15 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-xl shadow-black/60 outline-none'

/** One choice of the menu: 44 px tall, with the highlight the keyboard and the pointer move. */
export const MENU_ITEM_CLASS =
  'flex min-h-11 cursor-default select-none items-center gap-2 rounded-md px-2 text-sm text-neutral-100 outline-none data-highlighted:bg-white/15 data-highlighted:text-white'

/** The check mark before the chosen section: it takes its room even when it is empty, so that the names line up. */
export const MENU_CHECK_CLASS = 'inline-flex w-4 justify-center text-white'

/** The content of the made-up page, under the header. */
export const PAGE_BODY_CLASS =
  'mx-auto flex w-full max-w-2xl flex-col gap-3 p-4'

/** The page's title, which the chosen section names. */
export const PAGE_TITLE_CLASS = 'text-xl font-semibold text-neutral-50'

/** One article of the page. */
export const ARTICLE_CLASS =
  'rounded-lg border border-white/10 bg-neutral-900 p-4'

/** The title of an article. */
export const ARTICLE_TITLE_CLASS = 'text-sm font-semibold text-neutral-50'

/** The summary under an article's title. */
export const ARTICLE_SUMMARY_CLASS = 'mt-1 text-sm text-neutral-300'

/** The words that stand for a search that matches no article. */
export const NO_ARTICLES_CLASS =
  'rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-neutral-300'

/** The strip that says where the page ends, which shows that the page has an end to scroll to. */
export const PAGE_END_CLASS = 'py-4 text-center text-xs text-neutral-400'

/** The panel that names the header's state and the page's offset. It keeps room for the longest line. */
export const STATUS_PANEL_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The pinned look of a header control in each state the pointer makes, for the samples of the state key. */
export const PINNED_CONTROL_CLASS = {
  rest: 'border-white/20 bg-white/5',
  hover: 'border-white/40 bg-white/10',
  press: 'border-white/70 bg-white/5',
} as const

/** The shape of a sample of a control: the menu button's shape without its paint, which a pinned state gives whole. */
export const SAMPLE_CONTROL_CLASS =
  'inline-flex h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium text-neutral-50'

/** The sample window: a small page in a frame, which clips what slides out of it. */
export const SAMPLE_WINDOW_CLASS =
  'relative h-28 w-full overflow-hidden rounded-lg border border-white/15 bg-neutral-950'

/** The sample's header bar, in the place of the real header, moved the way the state says (a key of {@link SLIDE_CLASS}). */
export const SAMPLE_BAR_CLASS =
  'absolute inset-x-0 top-0 flex h-8 items-center gap-1.5 border-b border-white/10 bg-neutral-800 px-2'

/** How far a sample's bar has slid out: none, half, all of the way. */
export const SLIDE_CLASS = {
  in: 'translate-y-0',
  half: '-translate-y-1/2',
  out: '-translate-y-full',
} as const

/** A line of text in a sample page: a bar. */
export const SAMPLE_LINE_CLASS = 'h-1.5 rounded-full bg-white/20'

/** The thumb of a sample's scroll bar. It sits where the page is scrolled to, a key of {@link THUMB_CLASS}. */
export const SAMPLE_THUMB_CLASS =
  'absolute right-1 h-6 w-1 rounded-full bg-white/50'

/** Where a sample's thumb stands: at the top, a third down, two thirds down. */
export const THUMB_CLASS = {
  top: 'top-1',
  middle: 'top-9',
  low: 'top-16',
} as const

/** A small pinned ring round a sample's search field, which stands for focus. */
export const SAMPLE_FOCUSED_FIELD_CLASS =
  'h-4 w-12 rounded-sm bg-neutral-950 outline-2 outline-offset-1 outline-white'

/** A sample's search field at rest. */
export const SAMPLE_FIELD_CLASS = 'h-4 w-12 rounded-sm bg-neutral-950'

/** The little menu of the sample that stands for an open menu. */
export const SAMPLE_MENU_CLASS =
  'absolute top-9 right-2 flex w-14 flex-col gap-1 rounded-md border border-white/20 bg-neutral-800 p-1.5'

/** The arrow that says which way a sample's page is moving. */
export const SAMPLE_ARROW_CLASS =
  'absolute right-4 bottom-1 text-lg leading-none text-neutral-200'
