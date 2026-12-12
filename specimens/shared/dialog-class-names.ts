/**
 * The Tailwind classes of the two dialogs that interrupt with a question (the alert dialog and the confirmation dialog).
 * Only those specimens load this file, so a build that shows neither holds no rule of these classes
 * (`class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that an
 * attribute holds (`aria-disabled`, `data-nudged`) is written once: the sample carries the same attribute.
 */

/**
 * The card of a dialog that interrupts: fixed in the middle of the screen, as wide as a phone allows, easing in and
 * out where motion is welcome. It slides a little and fades, and never scales, so that its buttons keep their full size
 * (and their 44 px) while it moves. It keeps its own height inside the window, so a long message scrolls in its body and
 * the buttons stay in reach.
 */
export const DIALOG_CARD_CLASS =
  'fixed top-1/2 left-1/2 flex max-h-[min(36rem,calc(100dvh-2rem))] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-white/10 bg-neutral-900 text-neutral-100 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:translate-y-[calc(-50%+0.75rem)] data-ending-style:opacity-0 data-starting-style:translate-y-[calc(-50%+0.75rem)] data-starting-style:opacity-0 motion-safe:transition-[translate,opacity,box-shadow] motion-safe:duration-200 motion-safe:ease-out'

/**
 * The part of the card that holds the words: it scrolls when a message is longer than the window. A fade of 16px at its
 * foot says more lies below (`DESIGN.md`, "A scroll area shows that more lies beyond its edge": in the stage's 342 by
 * 576px window the name-and-phrase confirmation ended on a whole line, #841): a box after the words, in place of the
 * body's room at its foot, that sticks to the foot of the body's window and lies over the words there while more lies
 * below, and stands under the last line once the body is scrolled to its end.
 */
export const DIALOG_BODY_CLASS =
  "min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-0 [overflow-wrap:anywhere] after:pointer-events-none after:sticky after:bottom-0 after:-mx-6 after:block after:h-4 after:bg-linear-to-b after:from-transparent after:to-neutral-900 after:content-['']"

/** The title of a dialog that interrupts. */
export const DIALOG_TITLE_CLASS = 'text-lg font-semibold text-neutral-50'

/** The sentences under the title: what happened and what each answer does. */
export const DIALOG_DESCRIPTION_CLASS = 'mt-2 text-sm text-neutral-300'

/** The row of buttons: stacked on a narrow screen, side by side from 640 px, always under the words. */
export const DIALOG_ACTIONS_CLASS =
  'flex shrink-0 flex-col gap-2 px-6 pt-2 pb-6 sm:flex-row sm:flex-wrap sm:justify-end'

/**
 * The line inside the card that says what the dialog is doing (its answer's work) or that a press outside did nothing;
 * a live region that is empty, and so hidden, until one of them happens.
 */
export const DIALOG_STATUS_CLASS =
  'mx-6 mb-2 rounded-md border border-white/20 bg-white/5 px-3 py-2 text-sm text-neutral-100 empty:hidden'

/** The words of the nudge, which the real card and its sample share. */
export const DIALOG_NUDGE_TEXT =
  'A press outside does not close this dialog. Choose one of the answers.'

/** The ring that the card takes once a press outside was ignored (`data-nudged`). */
export const DIALOG_NUDGED_CLASS =
  'data-nudged:ring-2 data-nudged:ring-white/70'

/**
 * The shape every button of these dialogs shares: 40 px tall with a mouse (the least a dense desktop control has), 44 px
 * on a device with a touch screen, with room for a label of two lines.
 */
const DIALOG_BUTTON_SHAPE_CLASS =
  'relative inline-flex min-h-10 any-pointer-coarse:min-h-11 shrink-0 items-center justify-center rounded-md border px-3 py-1.5 text-center text-sm font-medium select-none aria-disabled:cursor-default'

/** The ring the keyboard draws on every button of these dialogs. */
const DIALOG_FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The safe answer (Cancel, Keep editing, Got it): a faint surface with a thin edge. */
export const DIALOG_QUIET_BUTTON_CLASS = `${DIALOG_BUTTON_SHAPE_CLASS} border-white/15 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] aria-disabled:border-dashed aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent ${DIALOG_FOCUS_RING_CLASS}`

/** The answer that does the job and is not harmful: a light surface. */
export const DIALOG_STRONG_BUTTON_CLASS = `${DIALOG_BUTTON_SHAPE_CLASS} border-transparent bg-neutral-100 text-neutral-950 hover:bg-white active:bg-neutral-300 aria-disabled:border-dashed aria-disabled:border-white/30 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent ${DIALOG_FOCUS_RING_CLASS}`

/** The answer that cannot be taken back: a rose surface with white words (7:1 on its darkest step). */
export const DIALOG_DANGER_BUTTON_CLASS = `${DIALOG_BUTTON_SHAPE_CLASS} border-transparent bg-rose-700 text-white hover:bg-rose-600 active:bg-rose-800 aria-disabled:border-dashed aria-disabled:border-rose-300/40 aria-disabled:bg-transparent aria-disabled:text-rose-200/70 aria-disabled:hover:bg-transparent ${DIALOG_FOCUS_RING_CLASS}`

/** The kinds of button, which the samples of the state keys name. */
export type DialogButtonTone = 'quiet' | 'strong' | 'danger'

/** The looks of a button that the pointer, the keyboard and the dialog's work make, which a sample can hold. */
export type DialogButtonLook = 'rest' | 'hover' | 'focus' | 'press' | 'disabled'

/**
 * The pinned look of each button in each state, for the samples of the state keys. Each holds the whole look (edge,
 * surface, words) beside the sample's own shape, so that no two classes of one property meet on a sample.
 */
export const PINNED_DIALOG_BUTTON_CLASS: Readonly<
  Record<DialogButtonTone, Readonly<Record<DialogButtonLook, string>>>
> = {
  quiet: {
    rest: 'border-white/15 bg-white/5 text-neutral-100',
    hover: 'border-white/15 bg-white/10 text-neutral-100',
    focus:
      'border-white/15 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
    press:
      'border-white/15 bg-white/5 [@media(hover:hover)]:bg-white/10 text-neutral-100 brightness-[0.82]',
    disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
  },
  strong: {
    rest: 'border-transparent bg-neutral-100 text-neutral-950',
    hover: 'border-transparent bg-white text-neutral-950',
    focus:
      'border-transparent bg-neutral-100 text-neutral-950 outline-2 outline-offset-2 outline-white',
    press: 'border-transparent bg-neutral-300 text-neutral-950',
    disabled: 'border-dashed border-white/30 bg-transparent text-neutral-400',
  },
  danger: {
    rest: 'border-transparent bg-rose-700 text-white',
    hover: 'border-transparent bg-rose-600 text-white',
    focus:
      'border-transparent bg-rose-700 text-white outline-2 outline-offset-2 outline-white',
    press: 'border-transparent bg-rose-800 text-white',
    disabled:
      'border-dashed border-rose-300/40 bg-transparent text-rose-200/70',
  },
}
