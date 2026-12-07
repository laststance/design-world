/**
 * The Tailwind classes of the one-thing-per-page specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real control, and once pinned as plain classes on the sample of the state key,
 * since a Tailwind class has to appear whole in a source file.
 */

/** The keyframes of a question coming in: it fades in and slides 24 px, from below when the reader goes on and from above when they go back. */
export const QUESTION_KEYFRAMES = `
@keyframes question-in-forward {
  from { opacity: 0; transform: translateY(24px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes question-in-back {
  from { opacity: 0; transform: translateY(-24px); }
  to { opacity: 1; transform: translateY(0); }
}
`

/** The screen: a soft gradient of two blurred lights over the page's dark, which fills the main area's width. */
export const SCREEN_CLASS =
  'relative isolate flex min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 bg-[radial-gradient(70%_90%_at_15%_0%,rgb(79_99_196/0.5),transparent_70%),radial-gradient(60%_80%_at_95%_100%,rgb(60_140_170/0.4),transparent_70%)] px-5 pt-8 pb-24 text-neutral-50 sm:px-10'

/** The bar along the top edge of the screen that holds the fill. */
export const PROGRESS_TRACK_CLASS = 'absolute inset-x-0 top-0 h-1 bg-white/10'

/** The fill of the progress bar: it grows by its scale, never by its width. */
export const PROGRESS_FILL_CLASS =
  'h-full origin-left bg-white motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out'

/** The block that holds one question, at the middle of the screen's height. */
export const QUESTION_BLOCK_CLASS =
  'flex flex-1 flex-col justify-center gap-3 md:flex-row md:gap-4'

/** The animation a question runs as it arrives, only where motion is welcome. */
export const ENTER_FORWARD_CLASS =
  'motion-safe:animate-[question-in-forward_240ms_ease-out]'

/** The animation a question runs as it arrives when the reader went back. */
export const ENTER_BACK_CLASS =
  'motion-safe:animate-[question-in-back_240ms_ease-out]'

/** The number of the question and the arrow after it, in the margin of the question on a wide screen. */
export const NUMBER_CLASS =
  'flex shrink-0 items-center gap-1 self-start text-lg font-medium text-neutral-100 md:w-14 md:pt-0.5'

/** The question: its visible label, and the biggest text of the screen. */
export const PROMPT_CLASS =
  'block text-2xl leading-snug font-semibold text-white'

/** The words under the question: what it is for, and whether it is required. */
export const HINT_CLASS = 'mt-2 text-base text-neutral-200'

/** The word that says in words whether the answer is required. */
export const REQUIRED_TAG_CLASS =
  'mt-2 inline-block rounded-full border border-white/30 px-2 py-0.5 text-sm font-medium text-neutral-100'

/**
 * The field: bare, a line under the answer and no box. Its line brightens and a ring stands off it for the keyboard, so
 * that the focus is never only a colour. A wrong answer turns the line rose, and the message says why.
 */
export const FIELD_CLASS =
  'mt-6 block w-full border-0 border-b-2 border-white/50 bg-transparent px-0 py-2 text-2xl text-white placeholder:text-white/60 read-only:text-neutral-300 focus-visible:border-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white aria-invalid:border-rose-300'

/** The message of a failed press: it stands under the OK row, so that the button just pressed stays under the pointer. */
export const ERROR_CLASS =
  'mt-3 flex items-start gap-2 text-base font-medium text-rose-200'

/** The row of the OK button and the key hint beside it. */
export const SUBMIT_ROW_CLASS =
  'mt-6 flex flex-wrap items-center gap-x-4 gap-y-2'

/**
 * The OK button, the screen's one white control: 40 px tall with a mouse and 44 px on a touch screen, a shade darker
 * under a press. It stays on the keyboard's path while a send is on its way and says so with `aria-disabled`.
 */
export const OK_BUTTON_CLASS =
  'inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-24 cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 text-base font-semibold text-neutral-950 hover:bg-neutral-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:cursor-default aria-disabled:opacity-70 aria-disabled:hover:bg-white aria-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The hint of the Enter key: it is no use on a screen with no keyboard, so a touch screen leaves it out. */
export const KEY_HINT_CLASS =
  'inline-flex items-center gap-1.5 text-sm text-neutral-200 any-pointer-coarse:hidden'

/** The key's cap. */
export const KEY_CAP_CLASS =
  'rounded border border-white/30 bg-white/10 px-1.5 py-0.5 font-mono text-xs leading-4 font-medium text-white'

/** The two arrows at the bottom right of the screen, side by side. */
export const NAV_CLASS =
  'absolute right-4 bottom-4 flex gap-2 sm:right-6 sm:bottom-6'

/**
 * One of the two round arrows: a faint disc, 40 px with a mouse and 44 px on a touch screen. The first question's
 * Previous arrow is `aria-disabled`: dim, on the keyboard's path, and it does nothing.
 */
export const NAV_BUTTON_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:cursor-default aria-disabled:text-white/50 aria-disabled:hover:bg-white/10 aria-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The heading of the done screen. */
export const DONE_HEADING_CLASS =
  'text-2xl font-semibold text-white outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The button of the done screen that asks the questions again. */
export const AGAIN_BUTTON_CLASS =
  'mt-6 inline-flex min-h-10 any-pointer-coarse:min-h-11 min-w-32 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-white/10 px-5 text-base font-medium text-white hover:bg-white/20 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The picture of a screen in the state key: the same two lights, smaller, in a box as wide as its column. */
export const SAMPLE_SCREEN_CLASS =
  'flex w-full flex-col gap-1.5 rounded-lg border border-white/10 bg-neutral-900 bg-[radial-gradient(70%_90%_at_15%_0%,rgb(79_99_196/0.5),transparent_70%),radial-gradient(60%_80%_at_95%_100%,rgb(60_140_170/0.4),transparent_70%)] p-2 text-xs text-neutral-50'

/** The question's words in a sample. */
export const SAMPLE_PROMPT_CLASS = 'text-xs font-semibold text-white'

/** The bare field of a sample at rest: a line and the words that wait in it. */
export const SAMPLE_FIELD_REST_CLASS =
  'border-b-2 border-white/50 pb-0.5 text-xs text-white/70'

/** The bare field of a sample with the keyboard in it: the line is white and a ring stands off it. */
export const SAMPLE_FIELD_FOCUS_CLASS =
  'border-b-2 border-white pb-0.5 text-xs text-white outline-2 outline-offset-2 outline-white'

/** The bare field of a sample with a wrong answer: the line is rose. */
export const SAMPLE_FIELD_WRONG_CLASS =
  'border-b-2 border-rose-300 pb-0.5 text-xs text-white'

/** The message of a sample with a wrong answer. */
export const SAMPLE_ERROR_CLASS = 'text-xs font-medium text-rose-200'

/** The OK button in a sample, pinned in a look the pointer or the keyboard would make. */
export const PINNED_OK_CLASS = {
  rest: 'bg-white text-neutral-950',
  hover: 'bg-neutral-200 text-neutral-950',
  focus: 'bg-white text-neutral-950 outline-2 outline-offset-2 outline-white',
  press: 'bg-white text-neutral-950 brightness-[.82]',
} as const

/** The shape of the OK button in a sample. */
export const SAMPLE_OK_CLASS =
  'inline-flex min-h-6 w-fit items-center rounded-full px-3 text-xs font-semibold'

/** The OK button of the sample that sends the last answer: the live button's `aria-disabled` look, with the spinner before its word. */
export const SAMPLE_OK_SENDING_CLASS = 'gap-1.5 opacity-70'

/** The Answer again button of the done sample: the live button's look (a pale ground and a white edge) at the sample's size. */
export const SAMPLE_AGAIN_CLASS =
  'inline-flex min-h-6 w-fit items-center rounded-full border border-white/40 bg-white/10 px-3 text-xs font-medium text-white'
