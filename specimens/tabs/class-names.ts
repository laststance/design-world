/**
 * The Tailwind classes of the scrollable tabs: only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

import type { CSSProperties } from 'react'

import { FOOT_FADE_ON_NEUTRAL_950_CLASS } from '../shared/foot-fade-class-names.ts'

/**
 * The page: one column of sections. Nothing of it anchors the screen's scroll: a tab that swapped its panel took the
 * anchor with it, and the screen scrolled 90px under the pressed tab at the page's end (#657).
 */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 p-4 md:p-8 [overflow-anchor:none]'

/** One demonstration: a heading, a sentence and the tabs. Its 16px corner is over the 12px of the tab list inside it. */
export const SECTION_CLASS =
  'flex min-w-0 flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-900 p-4'

/** The heading of a demonstration. */
export const SECTION_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The sentence under a heading. */
export const NOTE_CLASS = 'text-sm text-neutral-300'

/** The root of a horizontal tab set: the list above the panel. */
export const HORIZONTAL_ROOT_CLASS = 'flex min-w-0 flex-col gap-3'

/** The root of a vertical tab set: the list beside the panel on a window that is wide enough, above it on a phone. */
export const VERTICAL_ROOT_CLASS = 'flex min-w-0 flex-col gap-3 sm:flex-row'

/**
 * The list of a horizontal tab set: a row that scrolls sideways when its tabs do not fit. Its corner is 12px, so that a
 * tab at the real 6px radius, 5px in from the edge (4px of padding and the border), sits in a concentric corner.
 */
export const HORIZONTAL_LIST_CLASS =
  'relative flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-white/10 bg-neutral-950 p-1 [scrollbar-width:thin]'

/** The list of a vertical tab set: a column that scrolls when its tabs do not fit. Its corner is 12px, as the row's. */
export const VERTICAL_LIST_CLASS = `relative flex max-h-44 min-w-0 shrink-0 flex-col gap-1 overflow-y-auto rounded-xl border border-white/10 bg-neutral-950 p-1 [scrollbar-width:thin] sm:w-40 ${FOOT_FADE_ON_NEUTRAL_950_CLASS}`

/** Added to a horizontal list that centres its tabs: the first and the last tab push the others to the middle, and give way when they do not fit. */
export const CENTRED_LIST_CLASS =
  '[&>*:first-child]:ml-auto [&>*:last-child]:mr-auto'

/**
 * One tab: 44px tall, quiet at rest, lit by the pointer, with an underline when chosen and a ring for the keyboard. A
 * press chooses the tab at once, so the press is drawn on the chosen fill, a shade darker and without its underline: a
 * near-black press looked like a quiet tab at rest, and an underline kept under the press lit it past the hover (#769).
 */
export const TAB_CLASS =
  'relative inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-start rounded-md px-4 text-sm font-medium whitespace-nowrap text-neutral-300 select-none hover:bg-white/10 hover:text-neutral-50 active:brightness-[0.82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-active:bg-white/10 data-active:text-neutral-50 data-active:shadow-[inset_0_-3px_0_0_#f5a524] data-active:hover:bg-white/15 data-active:active:bg-white/10 data-active:active:shadow-none data-active:active:brightness-[0.82] data-disabled:cursor-not-allowed data-disabled:text-neutral-500 data-disabled:hover:bg-transparent data-disabled:hover:text-neutral-500 data-disabled:active:bg-transparent motion-safe:transition-colors motion-safe:duration-150'

/** The panel of the chosen tab, with a ring when the keyboard reaches it. */
export const PANEL_CLASS =
  'min-w-0 rounded-lg border border-white/10 bg-neutral-950 p-4 text-sm text-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The heading of a panel. */
export const PANEL_TITLE_CLASS = 'mb-1 text-sm font-semibold text-neutral-50'

/** The row of keys under a list: each key in a small box. */
export const KEY_ROW_CLASS =
  'flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-300'

/** One key of the row: inline-block so its vertical padding and border stay inside the line box, and align-top so its vertical place never depends on baseline rounding across machines. */
export const KEY_CLASS =
  'inline-block rounded border border-white/20 bg-white/5 px-1.5 py-0.5 align-top font-mono text-xs text-neutral-100'

/** The look a sample tab of the state key is held in: the same face as a real tab, with the state held on by classes. */
export const SAMPLE_TAB_CLASS = {
  rest: 'inline-flex h-11 items-center rounded-md px-4 text-sm font-medium text-neutral-300',
  hover:
    'inline-flex h-11 items-center rounded-md bg-white/10 px-4 text-sm font-medium text-neutral-50',
  focus:
    'inline-flex h-11 items-center rounded-md px-4 text-sm font-medium text-neutral-300 outline-2 -outline-offset-2 outline-white',
  selected:
    'inline-flex h-11 items-center rounded-md bg-white/10 px-4 text-sm font-medium text-neutral-50 shadow-[inset_0_-3px_0_0_#f5a524]',
  disabled:
    'inline-flex h-11 items-center rounded-md px-4 text-sm font-medium text-neutral-500',
} as const

/**
 * The edges of a list that scrolls sideways: an amber fade at the edge that has more tabs beyond it, which goes when
 * the list is scrolled to that end. The two covers move with the content (`local`) and hide the two fades (`scroll`)
 * once nothing lies beyond an edge.
 */
export const SCROLL_HINT_STYLE: CSSProperties = {
  backgroundImage:
    'linear-gradient(to right, #0a0a0a, #0a0a0a), linear-gradient(to left, #0a0a0a, #0a0a0a), linear-gradient(to right, rgba(245, 165, 36, 0.35), transparent), linear-gradient(to left, rgba(245, 165, 36, 0.35), transparent)',
  backgroundPosition: 'left center, right center, left center, right center',
  backgroundRepeat: 'no-repeat',
  backgroundSize: '24px 100%, 24px 100%, 20px 100%, 20px 100%',
  backgroundAttachment: 'local, local, scroll, scroll',
}
