/**
 * The Tailwind classes that the waiting and status specimens share (the pinned terminal bar, the setup wait, the glyph
 * status line, the task steps, the working pill and the take-over cues). Only those specimens load this file, so a build
 * that shows none of them holds no rule of these classes (`class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose where a state key pins it: once on the real control and once as plain classes on the sample, because a
 * Tailwind class has to appear whole in a source file.
 */

/**
 * The specimen's own control (Pause, Stop, Start again): it fills its share of the row from 112 px, is 40 px high with
 * a mouse and 44 px on a touch screen, darkens under a press (the shade stays under reduced motion) and gives a little
 * inside (see {@link CONTROL_INSIDE_CLASS}, which only the motion adds).
 */
export const CONTROL_BUTTON_CLASS =
  'group relative inline-flex h-10 any-pointer-coarse:h-11 min-w-28 flex-1 cursor-pointer select-none items-center justify-center rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:text-neutral-400 data-disabled:hover:bg-white/5 data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** What is inside a control: its words, which give a little under the press where motion is welcome. */
export const CONTROL_INSIDE_CLASS =
  'inline-flex items-center justify-center gap-2 text-center motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not([data-disabled])_&]:scale-[.96]'

/** The row that holds the specimen's controls: they wrap under each other in a narrow window. */
export const CONTROL_ROW_CLASS =
  'flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow'

/** The page of a status specimen: padding at the sides and room under the last block, so that a Tab stop is never at an edge. */
export const STATUS_PAGE_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-6 pb-10 lg:px-8'

/** The line that names what the live part is and how to work it, small and quiet. */
export const STATUS_NOTE_CLASS = 'text-sm text-neutral-300 text-pretty'

/** A control's look as a sample of a state key: the shape of the real one for looking at, never a control. */
export const SAMPLE_CONTROL_CLASS =
  'inline-flex h-10 w-full select-none items-center justify-center rounded-lg border border-white/20 px-4 text-sm font-medium text-neutral-100'

/** The pinned look of each state of a control, for the samples of a state key. */
export const PINNED_CONTROL_CLASS = {
  hover: 'bg-white/10',
  press: 'bg-white/5 brightness-[.82]',
  focus: 'bg-white/5 outline-2 outline-offset-2 outline-white',
} as const
