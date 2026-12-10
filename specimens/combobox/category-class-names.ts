/**
 * The Tailwind classes of the two category-picker variants of the combobox entry (create inline, picker footer). Only
 * those specimens load this file, so a build that shows none of them holds no rule of these classes
 * (`../shared/class-names.ts` says why).
 */

import type { CategoryColor } from './category-model.ts'

/** The dot beside a category's name, by colour: a dot is never the only sign, since the name stands beside it. */
export const DOT_CLASS: Readonly<Record<CategoryColor, string>> = {
  blue: 'bg-sky-400',
  orange: 'bg-orange-400',
  purple: 'bg-violet-400',
  green: 'bg-emerald-400',
  pink: 'bg-pink-400',
}

/** The size and shape of a dot. */
export const DOT_SHAPE_CLASS = 'inline-block size-3 shrink-0 rounded-full'

/** The journal panel: the writing surface and the bar of controls under it. */
export const JOURNAL_CLASS =
  'flex min-h-72 flex-col justify-between gap-4 rounded-xl border border-white/10 bg-neutral-900 p-4'

/** The bar at the bottom of the panel: the category control and the button beside it. */
export const JOURNAL_BAR_CLASS = 'flex flex-wrap items-center gap-3'

/** The trigger of the picker and the field of the combobox: 44 px tall, with a visible ring for the keyboard. */
export const CATEGORY_FIELD_CLASS =
  'inline-flex h-11 min-w-0 items-center gap-2 rounded-md bg-neutral-950 px-3 text-sm text-neutral-50 ring-1 ring-white/20 ring-inset hover:ring-white/50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white data-popup-open:ring-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-shadow motion-safe:duration-150'

/** The text field inside the combobox: it takes the room the dot and the chevron leave. */
export const COMBOBOX_INPUT_CLASS =
  'h-full min-w-0 flex-1 bg-transparent text-sm text-neutral-50 outline-none placeholder:text-neutral-400'

/**
 * The small button beside the field that opens the list: 44 px wide for a finger, out of the Tab order. A shade lighter
 * under the pointer and a stronger one while pressed, eased over 150 ms where motion is welcome.
 */
export const COMBOBOX_CHEVRON_CLASS =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-neutral-200 hover:bg-white/10 hover:text-white active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150'

/**
 * The list of the combobox: it opens over the page under the field. It fades in from 95 % of its size and fades out to it
 * over 150 ms, as the select's popup does. It is always in the page and is closed by the `data-closed` mark, which makes
 * it `invisible` (a `visibility` change waits for the transition, so the list is drawn until its fade has ended, and
 * takes no press, no focus and no place in the accessibility tree once it has) and takes it out of reach of a press at
 * once. Under reduced motion there is no transition: it shows and goes at once.
 */
export const COMBOBOX_LIST_CLASS =
  'absolute top-full left-0 z-20 mt-1 flex max-h-64 w-full min-w-56 origin-top flex-col overflow-y-auto rounded-[13px] border border-white/10 bg-neutral-900 p-1 shadow-[0_16px_48px_rgb(0_0_0/0.55)] motion-safe:transition-[opacity,scale,visibility] motion-safe:duration-150 data-closed:pointer-events-none data-closed:invisible data-closed:scale-95 data-closed:opacity-0'

/** A row of a list: 44 px tall, lighter while it is the highlighted one, with an inset outline so it is not colour alone. */
export const OPTION_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] data-highlighted:bg-white/10 data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-white/70 data-highlighted:active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150'

/** The row that creates the typed name. */
export const CREATE_OPTION_CLASS = `${OPTION_CLASS} border border-dashed border-white/30`

/** The words of a list that shows nothing yet. */
export const COMBOBOX_HINT_CLASS = 'px-3 py-2 text-sm text-neutral-300'

/** The popup of the select: the same surface as the combobox's list. */
export const SELECT_POPUP_CLASS =
  'min-w-56 max-w-[calc(100vw-1.5rem)] origin-(--transform-origin) rounded-[13px] border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)] outline-none motion-safe:transition-[opacity,scale] motion-safe:duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0'

/** A row of the select's popup. */
export const SELECT_ITEM_CLASS =
  'flex min-h-11 cursor-default select-none items-center gap-2 rounded-lg px-3 outline-0 data-highlighted:bg-white/10 data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-white/70 data-highlighted:active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150'

/** The thin line above the footer row. */
export const SELECT_SEPARATOR_CLASS = 'mx-1 my-1 h-px bg-white/10'

/** The dimmed layer behind the manager. */
export const MANAGER_BACKDROP_CLASS =
  'fixed inset-0 z-30 bg-black/60 motion-safe:transition-opacity motion-safe:duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0'

/** The manager: a dialog centred in the window, never wider than the window. */
export const MANAGER_CLASS =
  'fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 p-5 text-neutral-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none motion-safe:transition-[scale,opacity] motion-safe:duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0'

/** A row of the manager: the dot, the name, the count and the actions. */
export const MANAGER_ROW_CLASS =
  'flex min-h-14 flex-wrap items-center gap-2 border-b border-white/10 py-1 last:border-b-0'

/** A text field of the manager: 44 px tall. */
export const MANAGER_FIELD_CLASS =
  'h-11 min-w-0 flex-1 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The text field of a row being renamed: it takes the whole first line of the row, with the colours and the buttons under it. */
export const MANAGER_EDIT_FIELD_CLASS =
  'h-11 w-full min-w-0 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** A colour button of the rename row: a dot with a ring where it is the one chosen, and a name for assistive technology. */
export const COLOR_BUTTON_CLASS =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-white/30 after:absolute after:-inset-2.5 after:content-[""] aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The dot, name and entry count of a manager row: stays on one line and lets the action pair wrap together when narrow. */
export const MANAGER_INFO_CLASS = 'flex min-w-36 flex-1 items-center gap-2'

/** The count of entries in a row. */
export const MANAGER_COUNT_CLASS =
  'ml-auto text-xs whitespace-nowrap text-neutral-300'

/** A pair of buttons at the end of a manager row (Rename/Delete or Save/Cancel), kept together so neither wraps alone. */
export const MANAGER_ACTIONS_CLASS = 'flex shrink-0 items-center gap-2'

/**
 * A button of the manager held still in a sample of the state key: the shape and the colours of the site's quiet button
 * less what the pointer and the keyboard add, since a sample is a picture and takes neither.
 */
export const SAMPLE_QUIET_BUTTON_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100'

/** The ring the keyboard puts on a button, held on a sample by plain classes (the focus is on Cancel in the question). */
export const SAMPLE_FOCUS_RING_CLASS =
  'outline-2 outline-offset-2 outline-white'

/** The destructive confirm button of the category manager: the quiet button's shape and states with a rose border only. */
export const MANAGER_DANGER_BUTTON_CLASS =
  'relative inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-rose-400/60 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The dangerous answer of the delete question: the quiet button with a rose border, as the live Delete is. */
export const SAMPLE_DANGER_BUTTON_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 items-center justify-center rounded-md border border-rose-400/60 bg-white/5 px-3 text-sm font-medium text-neutral-100'

/** A colour button of a sample row being renamed: the live dot (24 px, a thin ring) without the hit area it stretches. */
export const SAMPLE_COLOR_BUTTON_CLASS =
  'inline-flex size-6 shrink-0 rounded-full border border-white/30'

/** The ring of the colour in force in a sample row being renamed, as `aria-pressed` draws it on the live button. */
export const SAMPLE_COLOR_PRESSED_CLASS =
  'outline-2 outline-offset-2 outline-white'

/** A text field of the manager held still in a sample: the live field's box with its words, and no caret. */
export const SAMPLE_MANAGER_FIELD_CLASS =
  'flex h-11 min-w-0 flex-1 items-center rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50'

/** A placeholder text field of the manager held still in a sample. */
export const SAMPLE_MANAGER_PLACEHOLDER_CLASS =
  'flex h-11 min-w-0 flex-1 items-center rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-400'
