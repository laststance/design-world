/**
 * The Tailwind classes of the autofill specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string. A look that a
 * `data-` attribute holds (`data-autofilled`, `data-invalid`, `data-pressed`) is written once: the sample carries the
 * same attribute.
 */

/** The row of the controls above the form: the fill, the clear and the phone toggle. */
export const TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow'

/** The primary button, which stands for the browser's own fill: white on the dark screen, 44 px tall. */
export const FILL_BUTTON_CLASS =
  'inline-flex h-11 items-center justify-center rounded-md border border-white bg-neutral-100 px-4 text-sm font-semibold text-neutral-950 hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The phone toggle: a button that stays pressed while the Phone field is disabled, with its state said in words. */
export const TOOLBAR_BUTTON_CLASS =
  'inline-flex h-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 data-pressed:border-amber-300 data-pressed:bg-amber-950/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The form: one column on a phone, two from 768 px up. */
export const FORM_CLASS = 'grid gap-4 md:grid-cols-2'

/** One field with its label, its token, its control and its notes. */
export const FIELD_ROW_CLASS = 'relative flex min-w-0 flex-col gap-1.5'

/** A field that spans both columns of the form. */
export const WIDE_ROW_CLASS = 'md:col-span-2'

/** The line above a control: the label at the left, the token it carries at the right. */
export const LABEL_LINE_CLASS =
  'flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5'

/** The label of a field. */
export const LABEL_CLASS = 'text-sm leading-5 font-medium text-neutral-50'

/**
 * The `autocomplete` token a field carries, written as the attribute is: a chip 20 px tall (a 16 px line and 2 px above
 * and below), as tall as its label's line, so that the line stands at 20 px with the two centred, not on a baseline.
 */
export const TOKEN_CLASS =
  'rounded-sm bg-white/10 px-1.5 py-0.5 font-mono text-xs leading-4 text-neutral-200'

/**
 * A `code` word inside a line of text. Its own face (Geist Mono) stands a different distance from the baseline than the
 * text's, which makes the line one pixel taller or shorter on each machine (21 px and 20 px) when the two boxes are as
 * tall as each other. Its line height is 16 px against the line's 20 px (`leading-5` on the paragraph), so that its box
 * lies inside the line's whatever the machine's own rounding of the face, and it holds a height of its own: a line
 * height of 0 would collapse any box that the word is given.
 */
export const INLINE_CODE_CLASS = 'leading-4'

/**
 * The shape and the look every control of the form shares: 44 px tall, a quiet border that lightens under the pointer,
 * a white outline off its edge while it has the keyboard. The tint of a filled field (`data-autofilled`) is pale blue
 * with dark text, as a browser draws it whatever the page's colours are; an error (`data-invalid`) is a dashed rose
 * border and a rose surface, so that colour is never the only sign; a disabled field is dashed and dim.
 */
export const INPUT_CLASS =
  'block min-h-11 w-full rounded-md border border-white/20 bg-neutral-950 px-3 py-2 text-sm text-neutral-50 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-autofilled:border-sky-300 data-autofilled:bg-sky-100 data-autofilled:text-neutral-950 data-invalid:border-dashed data-invalid:border-rose-400 data-invalid:bg-rose-950/40 disabled:border-dashed disabled:border-white/15 disabled:bg-neutral-900/40 disabled:text-neutral-400 motion-safe:transition-colors motion-safe:duration-150'

/**
 * The look of the country select: {@link INPUT_CLASS} with the browser's own drawing of a select taken off and a chevron
 * of the form's own put at the right. Safari draws a select it has not restyled at its own height and ignores
 * `min-height`, which left the control 22 px tall; a restyled select takes the 44 px of {@link INPUT_CLASS} in every
 * browser.
 */
export const SELECT_CLASS = `${INPUT_CLASS} appearance-none bg-no-repeat pr-9 bg-[length:1rem_1rem] bg-[position:right_0.75rem_center] bg-[url(data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2016%2016%27%3E%3Cpath%20d%3D%27M4%206l4%204%204-4%27%20fill%3D%27none%27%20stroke%3D%27%2394a3b8%27%20stroke-width%3D%271.5%27%2F%3E%3C%2Fsvg%3E)]`

/** The look of a sample of a control in a state that follows the keyboard, for the state key. */
export const PINNED_FOCUS_CLASS = 'outline-2 outline-offset-2 outline-white'

/** The word under a field that says where its value came from. */
export const NOTE_CLASS = 'text-xs font-medium text-neutral-300'

/** The sentence under a field that the last save refused: the word Error comes first, then the sentence. */
export const ERROR_CLASS = 'text-sm font-medium text-rose-300'

/**
 * The browser's menu of saved details: a panel under the Given name field. It is drawn over the fields below it, as a
 * browser's own menu is, and takes no room from the form.
 */
export const SUGGESTION_MENU_CLASS =
  'absolute top-full left-0 right-0 z-10 mt-1 rounded-md border border-white/30 bg-neutral-800 p-1 shadow-lg shadow-black/50'

/** The menu as a sample holds it: the same look in the flow of the key, so that it takes its own room. */
export const SAMPLE_MENU_CLASS =
  'flex flex-col rounded-md border border-white/30 bg-neutral-800 px-3 py-1.5 shadow-lg shadow-black/50'

/** The one saved entry of the menu: its name above its address, 56 px tall with room to press. */
export const SUGGESTION_ROW_CLASS =
  'flex min-h-14 w-full flex-col items-start justify-center rounded-sm px-3 py-1.5 text-left hover:bg-white/10 active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The name of the saved entry. */
export const SUGGESTION_NAME_CLASS = 'text-sm font-semibold text-neutral-50'

/** The second line of the saved entry: where it comes from. */
export const SUGGESTION_DETAIL_CLASS = 'text-xs text-neutral-300'

/** The Save button under the form. */
export const SAVE_BUTTON_CLASS =
  'inline-flex h-11 items-center justify-center rounded-md border border-white/30 bg-white/10 px-5 text-sm font-semibold text-neutral-50 hover:border-white/60 hover:bg-white/20 active:border-white active:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The row of the form's own buttons, under the fields. */
export const ACTIONS_CLASS = 'flex flex-wrap items-center gap-3 md:col-span-2'

/** The sample of a control in the state key: a box as tall as a field, which holds a value or a note. */
export const SAMPLE_INPUT_CLASS =
  'flex min-h-11 w-full items-center rounded-md border border-white/20 bg-neutral-950 px-3 text-sm text-neutral-50 data-autofilled:border-sky-300 data-autofilled:bg-sky-100 data-autofilled:text-neutral-950 data-invalid:border-dashed data-invalid:border-rose-400 data-invalid:bg-rose-950/40 data-disabled:border-dashed data-disabled:border-white/15 data-disabled:bg-neutral-900/40 data-disabled:text-neutral-400'

/** A sample of a state: its control above its note, with a small gap. */
export const SAMPLE_STACK_CLASS = 'flex flex-col gap-1.5'

/** The look of the saved note, in the sample and on the page. */
export const SAVED_NOTE_CLASS = 'text-sm font-medium text-emerald-300'
