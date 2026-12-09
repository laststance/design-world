/**
 * The Tailwind classes of the three specimens whose text moves by itself (Rotating words, Text scramble, Typewriter):
 * their page, their row of controls and the pinned looks of a control. Only those specimens load this file, so a build
 * that shows none of them holds no rule of these classes (`class-names.ts` says why).
 *
 * Each look of a control is written twice on purpose: once behind its own selector (`hover:`, `active:`,
 * `focus-visible:`, `data-disabled:`) on the real control, and once pinned as plain classes on the sample of the state
 * key. A Tailwind class has to appear whole in a source file, so the two cannot be built from one string; each
 * end-to-end spec compares the colours of a pinned sample with those of the real control in the same state. Every
 * movement sits behind `motion-safe:`, which is the `prefers-reduced-motion: no-preference` media query.
 */

/** The column the specimen stands in: centred, with room at the sides of a phone. */
export const PAGE_COLUMN_CLASS =
  'mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8'

/** The small line above a headline: what the page is for, in capitals. */
export const EYEBROW_CLASS =
  'mb-3 text-xs font-semibold tracking-widest text-neutral-400 uppercase'

/**
 * The line under a headline. Its width is 608px (38rem at 16px, the introduction's measure, `DESIGN.md`, "Specimens"),
 * not 65ch: a `ch` comes to a different thousandth on each machine (654.16 and 654.162), which a look compared exactly
 * reads. A line of it is never wider than 609px: a browser that does not set short last lines right (`text-wrap: pretty`)
 * fills the box, and the opening of a specimen page (`tests/site/specimen-opening.spec.ts`) reads the widest line.
 */
export const SUBLINE_CLASS = 'mt-4 max-w-[608px] text-base text-neutral-300'

/** The panel under the text: the name of the state and the live region that says what a press did. */
export const STATUS_PANEL_CLASS =
  'min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The row of controls: wrapping on a phone. */
export const CONTROLS_CLASS =
  'flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow'

/** The shape every look of a control shares: a button 44 px tall, whatever the pointer. */
export const CONTROL_BASE_CLASS =
  'inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium select-none'

/**
 * The room a control gives up on its icon's side when the icon comes first: 2px less than the words' side
 * (`px-4` is 16px, `pl-3.5` 14px), because an icon is a mark and not text, so equal insets push it too far in. It
 * follows {@link CONTROL_BASE_CLASS} in a control's classes and takes the control's width down by the same 2px.
 */
export const CONTROL_ICON_FIRST_CLASS = 'pl-3.5'

/** The same room taken from the right when the icon comes after the words (`pr-3.5` against `px-4`). */
export const CONTROL_ICON_LAST_CLASS = 'pr-3.5'

/**
 * A control (Previous word, Pause, Decode, Skip to end, a switch): hover and press answer the pointer, a white outline
 * stands off it while the keyboard is on it, a disabled one (`data-disabled`) is dashed and dim, and a switch that is on
 * (`data-pressed`) is white, a shade darker under the pointer and darker again while pressed.
 */
export const CONTROL_CLASS =
  'border-white/20 bg-white/5 text-neutral-100 hover:border-white/50 hover:bg-white/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-transparent data-disabled:text-neutral-400 data-disabled:hover:border-white/15 data-disabled:hover:bg-transparent data-disabled:active:border-white/15 data-disabled:active:bg-transparent data-pressed:border-white data-pressed:bg-white data-pressed:text-neutral-950 data-pressed:hover:bg-neutral-200 data-pressed:active:brightness-[0.82] data-pressed:active:bg-neutral-400 motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The pinned look of each state of a control, for the samples of the state key. */
export const PINNED_CONTROL_CLASS = {
  rest: 'border-white/20 bg-white/5 text-neutral-100',
  hover: 'border-white/50 bg-white/15 text-neutral-100',
  press:
    'border-white/20 bg-white/5 [@media(hover:hover)]:border-white/50 [@media(hover:hover)]:bg-white/15 text-neutral-100 brightness-[0.82]',
  focus:
    'border-white/20 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
  disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
} as const

/** A control on a sample of the state key: smaller than a real one, which a sample is not for pressing. */
export const SAMPLE_CONTROL_BASE_CLASS =
  'inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-medium'

/** The row of controls on a sample. */
export const SAMPLE_CONTROLS_CLASS = 'flex flex-wrap items-center gap-1'

/** The name of the state on a sample, as a small pill: a word, never a colour alone. */
export const SAMPLE_TAG_CLASS =
  'inline-flex w-fit items-center rounded-full border border-white/20 px-2 py-0.5 text-xs font-medium text-neutral-200'
