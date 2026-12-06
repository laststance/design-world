/**
 * The Tailwind classes of the buttons of the operated specimens of the found designs (the welcome dialog, the tour, the
 * confirmation with a name and a phrase, the combo button): 40 px tall with a mouse and 44 px on a touch screen, a shade
 * under the pointer and a darker one under a press, and the keyboard's ring. A specimen loads this file only through
 * one of them, so a build that shows none holds no rule of these classes (`class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of a state key,
 * since a Tailwind class has to appear whole in a source file. A look that an attribute holds (`aria-disabled`) is
 * written once: the sample carries the same attribute.
 */

/**
 * The shape every button shares: 40 px tall with a mouse, 44 px where a finger is, room for an icon beside the words,
 * and only the colour and the shade fading, never a size.
 */
const SIZED_BUTTON_SHAPE_CLASS =
  'relative inline-flex min-h-10 any-pointer-coarse:min-h-11 shrink-0 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border px-4 text-center text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:cursor-default motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The safe answer (Cancel, Back, Skip): a faint surface with a thin edge. */
export const QUIET_SIZED_BUTTON_CLASS = `${SIZED_BUTTON_SHAPE_CLASS} border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[.82] aria-disabled:border-dashed aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:brightness-100`

/** The answer that does the job and does no harm: a light surface, the one white control of a screen. */
export const STRONG_SIZED_BUTTON_CLASS = `${SIZED_BUTTON_SHAPE_CLASS} border-transparent bg-neutral-100 text-neutral-950 hover:bg-white active:brightness-[.82] aria-disabled:border-dashed aria-disabled:border-white/30 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:brightness-100`

/** The answer that cannot be taken back: a rose surface with white words (7:1 on its darkest step). */
export const DANGER_SIZED_BUTTON_CLASS = `${SIZED_BUTTON_SHAPE_CLASS} border-transparent bg-rose-700 text-white hover:bg-rose-600 active:brightness-[.82] aria-disabled:border-dashed aria-disabled:border-rose-300/40 aria-disabled:bg-transparent aria-disabled:text-rose-200/70 aria-disabled:hover:bg-transparent aria-disabled:active:brightness-100`

/** The kinds of button, which the samples of the state keys name. */
export type SizedButtonTone = 'quiet' | 'strong' | 'danger'

/** The looks of a button that the pointer, the keyboard and the specimen's work make, which a sample can hold. */
export type SizedButtonLook = 'rest' | 'hover' | 'focus' | 'press' | 'disabled'

/** The shape of a button as a sample in a state key draws it: the same height and padding, no pointer. */
export const SAMPLE_SIZED_BUTTON_SHAPE_CLASS =
  'inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-lg border px-4 text-center text-sm font-medium'

/**
 * The pinned look of each button in each state, for the samples of the state keys. Each holds the whole look (edge,
 * surface, words) beside {@link SAMPLE_SIZED_BUTTON_SHAPE_CLASS}, so that no two classes of one property meet on a
 * sample.
 */
export const PINNED_SIZED_BUTTON_CLASS: Readonly<
  Record<SizedButtonTone, Readonly<Record<SizedButtonLook, string>>>
> = {
  quiet: {
    rest: 'border-white/15 bg-white/5 text-neutral-100',
    hover: 'border-white/15 bg-white/10 text-neutral-100',
    focus:
      'border-white/15 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
    press: 'border-white/15 bg-white/5 text-neutral-100 brightness-[.82]',
    disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
  },
  strong: {
    rest: 'border-transparent bg-neutral-100 text-neutral-950',
    hover: 'border-transparent bg-white text-neutral-950',
    focus:
      'border-transparent bg-neutral-100 text-neutral-950 outline-2 outline-offset-2 outline-white',
    press:
      'border-transparent bg-neutral-100 text-neutral-950 brightness-[.82]',
    disabled: 'border-dashed border-white/30 bg-transparent text-neutral-400',
  },
  danger: {
    rest: 'border-transparent bg-rose-700 text-white',
    hover: 'border-transparent bg-rose-600 text-white',
    focus:
      'border-transparent bg-rose-700 text-white outline-2 outline-offset-2 outline-white',
    press: 'border-transparent bg-rose-700 text-white brightness-[.82]',
    disabled:
      'border-dashed border-rose-300/40 bg-transparent text-rose-200/70',
  },
}
