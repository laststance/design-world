/**
 * The Tailwind classes of the form specimens (form, character counter, inline edit). Only those specimens load this
 * file, so a build that shows none of them holds no rule of these classes (`class-names.ts` says why).
 *
 * A look that a Base UI part marks with a `data-` attribute (`data-invalid`, `data-disabled`) is written once: the
 * pinned sample of the state key carries the same attribute, so the sample and the real part cannot drift apart. A
 * look that only the pointer or the keyboard makes (`hover:`, `focus-visible:`) is written twice, once behind its own
 * selector and once pinned.
 */

/** The label above a control: it is the control's name, so it is never smaller than the control's own text. */
export const FIELD_LABEL_CLASS = 'text-sm font-medium text-neutral-100'

/** The helper line under a label or a control: what to enter and in which shape. */
export const FIELD_HINT_CLASS = 'text-xs text-neutral-300'

/** The shape every text control of these specimens shares: 44 px tall, a thin edge, the site's dark surface. */
const TEXT_CONTROL_SHAPE_CLASS =
  'min-h-11 w-full rounded-lg border bg-neutral-950 px-3 text-sm text-neutral-50 placeholder:text-neutral-400 motion-safe:transition-colors motion-safe:duration-150'

/**
 * A one-line text control. A white outline stands off its edge for the keyboard; a control Base UI marks invalid
 * (`data-invalid`) takes a rose edge; a disabled one dims and shows the not-allowed cursor.
 */
export const TEXT_CONTROL_CLASS = `${TEXT_CONTROL_SHAPE_CLASS} border-white/25 hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-invalid:border-rose-400 data-invalid:hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-white/25`

/** The pinned look of a text control in each state the keyboard and the validation make, for the state keys. */
export const PINNED_TEXT_CONTROL_CLASS = {
  rest: `${TEXT_CONTROL_SHAPE_CLASS} border-white/25`,
  focus: `${TEXT_CONTROL_SHAPE_CLASS} border-white/25 outline-2 outline-offset-2 outline-white`,
  invalid: `${TEXT_CONTROL_SHAPE_CLASS} border-rose-400`,
  disabled: `${TEXT_CONTROL_SHAPE_CLASS} border-white/25 cursor-not-allowed opacity-60`,
} as const

/** An error message: an icon and words in rose, so that colour is never the only sign. */
export const FIELD_ERROR_CLASS =
  'flex items-start gap-1.5 text-sm text-rose-300 [overflow-wrap:anywhere]'

/** The mark in front of an error message. */
export const ERROR_ICON_CLASS = 'mt-0.5 size-4 shrink-0'

/** The shape every button of these specimens shares: 40 px tall with a mouse, 44 px on a device with a touch screen. */
const BUTTON_SHAPE_CLASS =
  'relative inline-flex h-10 any-pointer-coarse:h-11 shrink-0 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,background-color,border-color,filter] motion-safe:duration-150'

/** The main action of a form: the one light button of the page. A disabled one dims and keeps its shape. */
export const PRIMARY_BUTTON_CLASS = `${BUTTON_SHAPE_CLASS} border-transparent bg-neutral-100 text-neutral-950 hover:bg-white active:bg-neutral-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-neutral-100`

/** A quiet button beside the main action: Cancel, Start again, a sample filler. */
export const SECONDARY_BUTTON_CLASS = `${BUTTON_SHAPE_CLASS} border-white/20 bg-white/5 text-neutral-100 hover:bg-white/10 active:brightness-[0.82] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-white/5`

/** The pinned look of the main action while it is sending: the same shape, dimmed. */
export const PINNED_PRIMARY_BUTTON_CLASS = `${BUTTON_SHAPE_CLASS} border-transparent bg-neutral-100 text-neutral-950 opacity-60`

/**
 * The pinned looks of the two buttons at rest, for the state keys: the shapes and colours of {@link PRIMARY_BUTTON_CLASS}
 * and {@link SECONDARY_BUTTON_CLASS}, held on by plain classes, with no hover and no press. A key draws a button that is
 * off with `opacity-60` added, as the real button dims.
 */
export const PINNED_FORM_BUTTON_CLASS = {
  primary: `${BUTTON_SHAPE_CLASS} border-transparent bg-neutral-100 text-neutral-950`,
  secondary: `${BUTTON_SHAPE_CLASS} border-white/20 bg-white/5 text-neutral-100`,
} as const

/** The small heading of one part of a live page. */
export const GROUP_HEADING_CLASS = 'text-sm font-semibold text-neutral-50'

/** The line under the live controls that says in words what the last step did. */
export const STATUS_LINE_CLASS =
  'min-h-9 rounded-md border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-neutral-200'

/** The word the status line starts with, so a screen reader hears what the line is of. */
export const STATUS_LABEL_CLASS = 'font-medium text-neutral-400'
