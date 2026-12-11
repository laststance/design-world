/**
 * The Tailwind classes of the working pill specimen (Agent working pill). Only that specimen loads this file, so a build
 * that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real button and once pinned as plain classes on a sample of the state key.
 */

import type { PillPhase } from './working-pill-model.ts'

/** The workspace the pill floats in: a dark panel with the pill at its foot, in the page's flow so that nothing covers a Tab stop. */
export const WORKSPACE_CLASS =
  'grid min-h-64 content-end gap-5 rounded-2xl border border-white/10 bg-linear-to-b from-slate-950 to-slate-900 p-4 sm:p-6'

/** The ghost panels behind the pill: bars where a workspace would be, never read. */
export const GHOST_BAR_CLASS = 'h-3 rounded-full bg-white/10'

/**
 * The pill: a column in a narrow box and a row where its box is 512 px or wider (a container query on {@link PillFace}'s
 * own wrapper, so that a sample in a narrow column of the key is laid out as the live pill is at that width), a constant
 * width whichever phase it is in.
 */
export const PILL_SHELL_CLASS =
  'mx-auto flex w-full max-w-[520px] flex-col items-stretch gap-3 rounded-[15px] border border-slate-500/30 bg-slate-900/90 p-3 shadow-[0_16px_48px_rgba(37,99,235,0.28)] @lg:flex-row @lg:items-center @lg:rounded-full @lg:pr-4'

/** The orb and the label: the part of the pill that says what is going on. */
export const PILL_MESSAGE_CLASS = 'flex min-w-0 flex-1 items-center gap-3'

/** The label: two lines high in every phase, so that the pill never changes its height. */
export const PILL_LABEL_CLASS =
  'grid min-h-12 flex-1 content-center text-base leading-6 font-medium'

/**
 * The button at the pill's end. It fills the pill's width in a narrow window and keeps 112 px from 640 px, is 40 px
 * high with a mouse and 44 px on a touch screen, darkens under a press and, while the stop is on its way, is dimmed and
 * still takes the keyboard (`data-disabled`, which Base UI sets).
 */
export const PILL_BUTTON_CLASS =
  'group relative inline-flex h-10 any-pointer-coarse:h-11 w-full min-w-28 shrink-0 cursor-pointer select-none items-center justify-center rounded-full px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[.82] data-disabled:cursor-progress data-disabled:bg-slate-700 data-disabled:text-slate-200 data-disabled:hover:bg-slate-700 data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150 @lg:w-auto'

/** What is inside the button: its words, which give a little under the press where motion is welcome. */
export const PILL_BUTTON_INSIDE_CLASS =
  'inline-flex items-center justify-center motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not([data-disabled])_&]:scale-[.96]'

/** The colour of the button in each phase: blue to stop, a quiet white to resume. */
export const PILL_BUTTON_TONE: Readonly<Record<PillPhase, string>> = {
  working: 'bg-blue-700 text-white hover:bg-blue-600',
  stopping: 'bg-blue-700 text-white',
  stopped: 'bg-slate-100 text-slate-900 hover:bg-white',
}

/**
 * The key of states in one column, so that each sample is as wide as the live pill and lays itself out as the pill does:
 * in the shared list's columns of 18rem a sample stood as a box, its label over a full-width Stop, where the live pill
 * stands on one row (#772; DESIGN.md "A button's label stands on one line wherever the page lays its buttons out, and a
 * sample of a state is drawn as the page draws the part"). It wraps the shared list, whose own columns it sets aside.
 *
 * The working pill's key puts it round {@link StateKeyList}.
 *
 * @example
 * ```tsx
 * <div className={PILL_KEY_ONE_COLUMN_CLASS}><StateKeyList intro="…" states={states} /></div>
 * ```
 */
export const PILL_KEY_ONE_COLUMN_CLASS =
  '[&_ul]:grid-cols-1 [&_li]:col-span-full'

/** A button on a sample of the state key: the shape of the real one, for looking at. */
export const SAMPLE_PILL_BUTTON_CLASS =
  'inline-flex h-10 w-full min-w-28 shrink-0 select-none items-center justify-center rounded-full px-5 text-sm font-semibold @lg:w-auto'

/** The pinned look of each state of the button, for the samples of the state key. */
export const PINNED_PILL_BUTTON_CLASS = {
  rest: 'bg-blue-700 text-white',
  hover: 'bg-blue-600 text-white',
  press: 'bg-blue-700 text-white brightness-[.82]',
  focus: 'bg-blue-700 text-white outline-2 outline-offset-2 outline-white',
  resume: 'bg-slate-100 text-slate-900',
  dimmed: 'bg-slate-700 text-slate-200',
} as const
