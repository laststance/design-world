/**
 * The Tailwind classes of the onboarding specimens (the step-by-step welcome and the checklist). Only those two
 * specimens load this file, so a build that shows none of them holds no rule of these classes
 * (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of a state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that a
 * `data-` or an `aria-` attribute holds (`data-done`, `aria-disabled`) is written once: the sample carries the same
 * attribute.
 */

/** The card that holds the welcome steps or the checklist: a quiet panel on the fake application's page. */
export const PANEL_CLASS =
  'flex flex-col gap-4 rounded-xl border border-white/15 bg-neutral-900 p-4 sm:p-5 starting:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/**
 * The card of the step-by-step welcome: the same look and place as {@link PANEL_CLASS}, and it stays on the page from step
 * to step, through Skip, Close for now and Done. It has no fade of its own, so a press never takes the whole card out
 * and back: only its words arrive ({@link STEP_WORDS_CLASS}).
 */
export const STEP_CARD_CLASS =
  'flex flex-col gap-4 rounded-xl border border-white/15 bg-neutral-900 p-4 sm:p-5'

/**
 * The words of the welcome card (the heading, the sentence and the hint of a step, or of a notice). They are keyed by
 * the step, so a new step is a new element that arrives from `starting:opacity-0` under no-preference, and appears at
 * once under reduce, where there is no transition. They lay out as the card does, so the gaps are the card's.
 */
export const STEP_WORDS_CLASS =
  'flex flex-col gap-4 starting:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/** The heading of a step, of a notice and of the checklist: it takes focus when the panel changes, and draws the keyboard's ring after a key. */
export const HEADING_CLASS =
  'text-lg font-semibold text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The quiet sentence under a heading. */
export const BODY_CLASS = 'text-sm leading-relaxed text-neutral-300'

/** The small count above a heading: "Step 2 of 4", "2 of 4 done". It is words first and a bar second. */
export const COUNT_CLASS = 'text-xs font-medium text-neutral-300 tabular-nums'

/** The row of segments that shows how far the welcome has got: one segment for each step. */
export const SEGMENTS_CLASS = 'grid grid-flow-col gap-1.5'

/** One segment: filled when its step has been reached. */
export const SEGMENT_CLASS =
  'h-1.5 rounded-full bg-white/15 data-reached:bg-neutral-100 motion-safe:transition-colors motion-safe:duration-300'

/** The line of buttons under a step: Skip at the left, Back and Next at the right, wrapping on a phone. */
export const ACTIONS_CLASS = 'flex flex-wrap items-center gap-2'

/** Pushes Back and Next to the right end of the line while there is room. */
export const ACTIONS_END_CLASS = 'ml-auto flex flex-wrap items-center gap-2'

/** The shape every look of a control shares: 44 px tall so that a finger lands on it. */
const BUTTON_BASE_CLASS =
  'inline-flex h-11 min-w-11 select-none items-center justify-center rounded-md border px-4 text-sm font-medium'

/**
 * A quiet control (Back, Skip, Close, Show me): a faint surface that lightens under the pointer, darkens while pressed
 * and dashes and dims while it has nothing to do. A white outline stands off it while the keyboard is on it.
 */
export const QUIET_CLASS = `${BUTTON_BASE_CLASS} border-white/20 bg-white/5 text-neutral-100 hover:border-white/40 hover:bg-white/10 active:brightness-[0.82] aria-disabled:border-dashed aria-disabled:border-white/15 aria-disabled:bg-transparent aria-disabled:text-neutral-400 aria-disabled:hover:bg-transparent aria-disabled:active:border-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/** The main control of a step (Next, Done, Send invite): light on the dark panel, one for each panel. */
export const PRIMARY_CLASS = `${BUTTON_BASE_CLASS} border-neutral-100 bg-neutral-100 text-neutral-950 hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150`

/** The pinned look of a control in each state the pointer and the keyboard make, for the samples of a state key. */
export const PINNED_CLASS = {
  quiet: 'border-white/20 bg-white/5 text-neutral-100',
  hover: 'border-white/40 bg-white/10 text-neutral-100',
  press: 'border-white/70 bg-white/5 text-neutral-100',
  focus:
    'border-white/20 bg-white/5 text-neutral-100 outline-2 outline-offset-2 outline-white',
  disabled: 'border-dashed border-white/15 bg-transparent text-neutral-400',
  primary: 'border-neutral-100 bg-neutral-100 text-neutral-950',
} as const

/** The shape of a sample of a control in a state key: smaller than the real control, which a sample only pictures. */
export const SAMPLE_BUTTON_BASE_CLASS =
  'inline-flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium'

/** A sample of a panel in a state key: the panel's surface and rhythm, at the size of the key's narrow cell. */
export const SAMPLE_CARD_CLASS =
  'flex flex-col gap-2 rounded-lg border border-white/15 bg-neutral-900 p-3'

/** The row of sample buttons under a sample card's words. */
export const SAMPLE_ROW_CLASS = 'flex flex-wrap items-center gap-1.5'

/** The buttons of a sample card that stand at the row's right end, as Back and Next do on the live card. */
export const SAMPLE_ROW_END_CLASS =
  'ml-auto flex flex-wrap items-center gap-1.5'

/** The text field of the checklist's fake application: 44 px tall, a lighter border under the pointer. */
export const FIELD_CLASS =
  'h-11 w-full min-w-0 rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 hover:border-white/40 aria-invalid:border-rose-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The label above a field. */
export const FIELD_LABEL_CLASS =
  'mb-1 block text-xs font-medium text-neutral-300'

/** The sentence under a field that says what is wrong with it: in words, with a rose colour that only adds to them. */
export const FIELD_ERROR_CLASS = 'mt-1 text-xs font-medium text-rose-300'

/** The status panel above the panel: the name of the state, and the live region that says what the last press did. */
export const STATUS_CLASS =
  'min-h-20 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** One row of the checklist: a mark, the item's words and its control. */
export const ITEM_CLASS =
  'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-white/10 bg-neutral-950/60 p-3 data-done:border-emerald-400/50'

/** The mark at the left of a checklist row: a ring while the item is to do, a green disc with a tick when it is done. */
export const MARK_CLASS =
  'grid size-6 shrink-0 place-items-center rounded-full border border-white/30 text-xs font-bold text-transparent data-done:border-emerald-400 data-done:bg-emerald-400 data-done:text-neutral-950 motion-safe:transition-colors motion-safe:duration-200'

/** The words of a checklist row. */
export const ITEM_TEXT_CLASS = 'min-w-0 flex-1 basis-28'

/** The title of a checklist row. */
export const ITEM_TITLE_CLASS = 'text-sm font-medium text-neutral-50'

/** The word under a row's title: To do or Done, said in words as well as by the mark. */
export const ITEM_STATUS_CLASS =
  'text-xs text-neutral-300 data-done:text-emerald-300'

/** The cards of the fake application that the checklist asks the reader to use. */
export const APP_CARD_CLASS =
  'flex flex-col gap-3 rounded-xl border border-white/10 bg-neutral-900/60 p-4'

/** The title of a card of the fake application. */
export const APP_CARD_TITLE_CLASS =
  'text-sm font-semibold text-neutral-50 tabular-nums'

/** A pretend note in the fake application's list. */
export const NOTE_CLASS =
  'rounded-md border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-neutral-200'

/** The switch of the daily reminder: a pill track with a knob, drawn on a real check box. */
export const SWITCH_CLASS =
  'relative inline-flex h-11 cursor-pointer items-center gap-3 text-sm text-neutral-100'

/** The track of the switch, which the check box's state colours. */
export const SWITCH_TRACK_CLASS =
  'relative h-6 w-11 shrink-0 rounded-full border border-white/30 bg-white/10 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-neutral-100 peer-hover:bg-white/20 peer-active:brightness-[0.82] peer-checked:border-emerald-400 peer-checked:bg-emerald-400 peer-checked:peer-hover:bg-emerald-300 peer-checked:peer-active:bg-emerald-500 peer-checked:after:translate-x-5 peer-checked:after:bg-neutral-950 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150 motion-safe:after:transition-transform motion-safe:after:duration-150'
