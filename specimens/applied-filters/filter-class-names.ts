/**
 * The Tailwind classes of the five applied-filters variants (preset bar, two selects, filter chips, single view menu,
 * period navigator). Only those specimens load this file, so a build that shows none of them holds no rule of these
 * classes (`../shared/class-names.ts` says why).
 */

import type { CategoryId } from './filter-model.ts'

/** The dot beside a category's name: the name stands beside it, so the colour is never alone. */
export const CATEGORY_DOT_CLASS: Readonly<Record<CategoryId, string>> = {
  garden: 'bg-emerald-400',
  studio: 'bg-orange-400',
  home: 'bg-sky-400',
  learning: 'bg-violet-400',
}

/** The size and shape of a dot. */
export const DOT_SHAPE_CLASS = 'inline-block size-3 shrink-0 rounded-full'

/** The panel of the done list: a heading with its count, the toolbar and the days. It reaches the column's right edge, as the key of states under it does: the page has one width. */
export const PANEL_CLASS =
  'flex flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900 p-4'

/** The count of wins in the heading: a quiet pill with a monospaced number. It never breaks inside: the heading's words give way to it. */
export const COUNT_CLASS =
  'shrink-0 rounded-full border border-white/20 px-3 py-1 font-mono text-xs tabular-nums whitespace-nowrap text-neutral-100'

/** The toolbar of filters: controls that wrap onto a second row rather than overflow. */
export const TOOLBAR_CLASS = 'flex flex-wrap items-center gap-2'

/**
 * The period choices of the preset bar, round the shared row of compact choices: no box of its own (`contents`), and
 * 14 px beside each choice's words, where the compact choice keeps 6 px and the chosen white pill looked pinched round
 * "This month" (#755). The choices' one row (249 px) stands well inside a phone's stage (276 px) and well past the room
 * beside the setting's name everywhere else (301 px against 291 px), so that every machine's fonts lay it out alike: the
 * full 16 px stacked the choices into a column on the Linux runner's fonts and not on a Mac's.
 */
export const PRESET_CHOICES_CLASS = 'contents [&_[role=radio]]:px-3.5'

/** A native select, 44 px tall, with a visible ring for the keyboard. */
export const SELECT_CLASS =
  'h-11 min-w-0 rounded-md border border-white/20 bg-neutral-950 px-2 text-sm text-neutral-50 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/**
 * A control with its name beside it: the name in quiet text, the select in the same box. The box draws the keyboard's
 * ring while its select has it (`:has(:focus-visible)`), never for any focus inside it: a press of Clear that hands the
 * focus to the Period select drew the ring for a mouse and a finger (`pr631-wd-101`).
 */
export const LABELLED_CLASS =
  'inline-flex h-11 items-center gap-2 rounded-md bg-neutral-950 pl-3 text-sm text-neutral-300 ring-1 ring-white/20 ring-inset hover:ring-white/50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white'

/** The select inside a labelled control: it carries no border of its own. */
export const LABELLED_SELECT_CLASS =
  'h-full min-w-0 rounded-md bg-transparent pr-1 pl-1 text-sm font-medium text-neutral-50 outline-none'

/** What every button of the toolbar shares: 44 px tall. The padding is each button's own ({@link BUTTON_CLASS}, {@link ICON_FIRST_BUTTON_CLASS}). */
const BUTTON_BASE_CLASS =
  'inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-white/20 bg-neutral-950 text-sm font-medium text-neutral-50 hover:border-white/50 active:brightness-[0.65] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-popup-open:border-white data-popup-open:hover:bg-white/5 data-popup-open:active:bg-neutral-950 data-popup-open:active:border-white/15 data-popup-open:active:brightness-[0.82] disabled:cursor-not-allowed disabled:text-neutral-500 motion-safe:transition-colors motion-safe:duration-150'

/** A button of the toolbar whose icon, if it has one, stands after its words: the icon's side (the right) has 2px less room than the words' side. */
export const BUTTON_CLASS = `${BUTTON_BASE_CLASS} pr-2.5 pl-3`

/** A button of the toolbar whose icon stands before its words (Reset): the icon's side (the left) has 2px less room than the words' side. */
export const ICON_FIRST_BUTTON_CLASS = `${BUTTON_BASE_CLASS} pr-3 pl-2.5`

/** The text button that clears every filter: it stands only while a filter is in force. */
export const CLEAR_CLASS =
  'inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-md px-3 text-sm text-neutral-200 underline underline-offset-4 hover:text-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A removable chip: the words and a cross, in one box. */
export const CHIP_CLASS =
  'inline-flex h-9 items-center gap-1 rounded-md border border-white/25 bg-neutral-800 pl-3 text-sm text-neutral-50'

/** The cross of a chip: a small glyph with a 44 px target stretched round it. */
export const CHIP_REMOVE_CLASS =
  'relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-neutral-200 after:absolute after:-inset-1 after:content-[""] hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The count on the Filter button. */
export const BADGE_CLASS =
  'inline-flex min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-semibold text-neutral-950 tabular-nums'

/** The popup of a popover: a panel under its button that never outgrows the window. */
export const POPUP_CLASS =
  'flex max-h-[min(32rem,var(--available-height))] w-[min(22rem,calc(100vw-1.5rem))] origin-(--transform-origin) flex-col gap-3 overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 p-3 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)] outline-none motion-safe:transition-[opacity,scale] motion-safe:duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0'

/** The heading of a group of choices in a popup. */
export const GROUP_HEADING_CLASS =
  'text-xs font-medium tracking-wide text-neutral-300'

/** The shared shape of a popup group choice, without its resting border colour. */
const CHOICE_BASE_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-left text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] data-checked:border-white/60 data-checked:bg-white/10 data-checked:hover:bg-white/15 data-checked:active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A choice of a popup's group: a row with its mark, 44 px tall, lighter when it is the one chosen. */
export const CHOICE_CLASS = `${CHOICE_BASE_CLASS} border-transparent`

/** A sample choice pinned in its checked look, with one border colour only. */
export const SAMPLE_CHOICE_CHECKED_CLASS = `${CHOICE_BASE_CLASS} border-white/60 bg-white/10`

/** The grid of period choices in the chips popup: two to a row. */
export const CHOICE_GRID_CLASS = 'grid grid-cols-2 gap-2'

/** A day's heading in the list. */
export const DAY_CLASS = 'text-xs font-medium tracking-wide text-neutral-300'

/** A finished job's row: the mark, the title with its category, and the time. */
export const JOB_CLASS =
  'flex min-h-14 items-center gap-3 rounded-lg border border-white/10 bg-neutral-950 px-3'

/** The time of a job: monospaced, so that the digits line up. */
export const TIME_CLASS =
  'ml-auto font-mono text-xs tabular-nums text-neutral-300'

/** The words of a list with nothing in it: a dashed box and a way out. */
export const EMPTY_CLASS =
  'flex min-h-28 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/25 px-3 text-center text-sm text-neutral-300'

/** The group of the navigator's two arrows and its label: one bordered box. */
export const STEPPER_CLASS =
  'inline-flex h-11 items-center rounded-md border border-white/20 bg-neutral-950'

/** An arrow of the navigator: 44 px wide. */
export const ARROW_CLASS =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-md text-neutral-50 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The name between the navigator's arrows: one width for every month and every week ("September 2026", "28 Sep to 4 Oct
 * 2026"), 11 rem, wider than the longest of either, with the name centred in it and its digits all of one width. A name
 * that changed the width of the group would move the arrow after it, and with it every control that stands after it.
 */
export const NAVIGATOR_LABEL_CLASS =
  'w-44 shrink-0 px-2 text-center text-sm font-medium whitespace-nowrap tabular-nums text-neutral-50'
