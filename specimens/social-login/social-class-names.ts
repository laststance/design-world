/**
 * The Tailwind classes of the two social login specimens (One card, Providers above email). Only those specimens load
 * this file, so a build that shows neither holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that only the pointer or the keyboard makes (`hover:`, `active:`, `focus-visible:`) is written twice on
 * purpose: once on the real control, and once pinned as plain classes on a sample of a state key, because a Tailwind
 * class has to appear whole in a source file.
 */

/** The room the card stands in: it keeps the card in the middle of the window and gives it air. */
export const STAGE_CLASS =
  'mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-6 text-neutral-100'

/** The card: a light surface on the dark page, with the footer strip inside its rounded corners. */
export const CARD_CLASS =
  'overflow-hidden rounded-2xl bg-white text-neutral-900 shadow-[0_16px_48px_rgb(0_0_0/0.45)]'

/** The part of the card above the footer. */
export const CARD_BODY_CLASS = 'px-6 pt-7 pb-2 text-center'

/** The card's heading. */
export const CARD_TITLE_CLASS = 'text-lg font-semibold text-neutral-900'

/** The sentence under the heading: it keeps the room of two lines in both modes, so that nothing below it moves. */
export const CARD_LEAD_CLASS = 'mt-1 min-h-10 text-sm text-neutral-600'

/** The shape every provider button shares: it fills its row and is 48 px tall. */
const PROVIDER_SHAPE_CLASS =
  'group relative inline-flex min-h-12 w-full cursor-pointer select-none items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** A provider button on the light card: a white face with a thin edge. While a hand-off runs it is dimmed and takes no press. */
export const LIGHT_PROVIDER_CLASS = `${PROVIDER_SHAPE_CLASS} focus-visible:outline-neutral-900 mt-5 border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100 active:brightness-[.82] data-disabled:cursor-progress data-disabled:bg-neutral-100 data-disabled:hover:bg-neutral-100 data-disabled:active:brightness-100`

/** A provider button on the dark dialog: a white face, the loudest thing in it. */
export const DARK_PROVIDER_CLASS = `${PROVIDER_SHAPE_CLASS} focus-visible:outline-white bg-white text-neutral-950 hover:bg-neutral-200 active:brightness-[.82] data-disabled:cursor-progress data-disabled:bg-neutral-300 data-disabled:hover:bg-neutral-300 data-disabled:active:brightness-100`

/** What is inside a provider button: the mark or the ring, and the label, which give a little under the press. */
export const PROVIDER_INSIDE_CLASS =
  'inline-flex items-center justify-center gap-3 motion-safe:transition-transform motion-safe:duration-150 motion-safe:[.group:active:not([data-disabled])_&]:scale-[.96]'

/** The mark of a provider: a drawn shape, 20 px. */
export const PROVIDER_MARK_CLASS = 'size-5 shrink-0'

/** The ring that stands where the mark was while the hand-off runs; it turns only where motion is welcome. */
export const PROVIDER_RING_CLASS =
  'size-5 shrink-0 rounded-full border-2 border-current/25 border-t-current motion-safe:animate-spin'

/** The ring held still, for a sample of the state key. */
export const PROVIDER_RING_STILL_CLASS =
  'size-5 shrink-0 rounded-full border-2 border-current/25 border-t-current'

/** The label of a provider button while the hand-off runs: dimmed, with the same words. */
export const PROVIDER_LABEL_LOADING_CLASS = 'opacity-60'

/** The line under the provider button: the room of two lines is kept, so that the card does not grow when it speaks. */
export const CARD_LINE_CLASS =
  'mt-3 flex min-h-10 items-start justify-center gap-2 text-left text-sm text-neutral-700'

/** The mark in front of a refusal's words. */
export const CARD_ERROR_MARK_CLASS = 'mt-0.5 size-4 shrink-0 text-rose-700'

/** The footer strip: a grey band with the question and the button that switches the mode. */
export const CARD_FOOTER_CLASS =
  'flex flex-wrap items-center justify-center gap-x-1 bg-neutral-100 px-6 py-1 text-sm text-neutral-700'

/** The footer button: words drawn as a link, in a row 44 px high. */
export const FOOTER_BUTTON_CLASS =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md px-2 font-semibold text-neutral-900 underline underline-offset-4 hover:bg-neutral-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-disabled:cursor-not-allowed data-disabled:text-neutral-500 data-disabled:hover:bg-transparent data-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The pinned look of a provider button on the light card in each state, for the samples of the state key. */
export const PINNED_LIGHT_PROVIDER_CLASS = {
  rest: 'border border-neutral-300 bg-white text-neutral-900',
  hover: 'border border-neutral-300 bg-neutral-100 text-neutral-900',
  focus:
    'border border-neutral-300 bg-white text-neutral-900 outline-2 outline-offset-2 outline-neutral-900',
  press: 'border border-neutral-300 bg-white text-neutral-900 brightness-[.82]',
  loading: 'border border-neutral-300 bg-neutral-100 text-neutral-900',
} as const

/** A provider button as a picture on a sample: the shape of the real one, for looking at. */
export const PINNED_PROVIDER_SHAPE_CLASS =
  'inline-flex min-h-12 w-full select-none items-center justify-center rounded-lg px-4 text-sm font-semibold'

/** A sample of the light card, for the state key: the card's own surface and words. */
export const SAMPLE_CARD_CLASS =
  'overflow-hidden rounded-xl bg-white text-center text-neutral-900'

/** The specimen's own controls under the card. */
export const CONTROLS_CLASS = 'flex flex-wrap items-center gap-x-4 gap-y-3'

/** The footer strip of a sample: the same band with more room round it, since it is a picture and not a control's row. */
export const SAMPLE_FOOTER_CLASS =
  'flex flex-wrap items-center justify-center gap-x-1 bg-neutral-100 px-6 py-3 text-sm text-neutral-700'

/** The page behind the dialog: a made-up workspace that is signed out. */
export const BACKDROP_PAGE_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 text-neutral-100 md:px-6'

/** The button that opens the dialog: 40 px with a mouse, 44 px on a touch screen. */
export const OPENER_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 w-fit cursor-pointer items-center justify-center rounded-lg bg-neutral-100 px-5 text-sm font-semibold text-neutral-950 hover:bg-white active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The fade of the providers dialog: its scrim and its card take one duration and one curve, so that they arrive and leave together. */
const DIALOG_FADE_CLASS = 'motion-safe:duration-200 motion-safe:ease-out'

/** The dimmed layer behind the dialog, fading where motion is welcome. */
export const DIALOG_BACKDROP_CLASS = `fixed inset-0 bg-black/70 motion-safe:transition-opacity ${DIALOG_FADE_CLASS} data-ending-style:opacity-0 data-starting-style:opacity-0`

/** The dialog: black, rounded, in the middle of the window, and as tall as the window lets it be. */
export const DIALOG_POPUP_CLASS = `fixed top-1/2 left-1/2 max-h-[calc(100dvh-1.5rem)] w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-white/10 bg-black p-6 text-neutral-50 shadow-[0_24px_64px_rgb(0_0_0/0.7)] outline-none data-ending-style:translate-y-[calc(-50%+0.75rem)] data-ending-style:opacity-0 data-starting-style:translate-y-[calc(-50%+0.75rem)] data-starting-style:opacity-0 motion-safe:transition-[translate,opacity] ${DIALOG_FADE_CLASS}`

/** The close control at the corner: a 44 px target round a drawn cross. */
export const DIALOG_CLOSE_CLASS =
  'absolute top-2 right-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-neutral-200 hover:bg-white/10 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** The dialog's heading. */
export const DIALOG_HEADING_CLASS =
  'mt-4 mb-5 text-center text-xl font-semibold text-neutral-50'

/** The row of the product's mark and name. */
export const DIALOG_BRAND_CLASS =
  'flex items-center justify-center gap-2 text-lg font-semibold text-neutral-50'

/** The two provider buttons, one under the other. */
export const PROVIDERS_CLASS = 'grid gap-3'

/** The line the dialog says its hand-off in: hidden while it is empty, a live region all the same. */
export const DIALOG_LINE_CLASS =
  'mt-3 flex items-start gap-2 text-sm text-neutral-200 empty:hidden'

/** The divider: a rule, a caption in spaced mono capitals, a rule. */
export const DIVIDER_CLASS = 'my-4 flex items-center gap-3'

/** One rule of the divider. */
export const DIVIDER_RULE_CLASS = 'h-px flex-1 bg-white/20'

/** The caption of the divider: it introduces the email route as the fallback. */
export const DIVIDER_CAPTION_CLASS =
  'font-mono text-xs tracking-[0.12em] text-neutral-300 uppercase'

/** A field of the email form: its label is hidden and its words are the placeholder's, as the boxes are few. */
export const DIALOG_FIELD_CLASS = 'grid gap-1'

/**
 * The room of a box's error line, reserved before the line comes: one line of `text-sm` (20 px), which the two sentences
 * of the form ("Error: Enter an email address.", "Error: Use at least 8 characters.") fill at no window of 320px or more.
 * It stands where the boxes' margin stood, so that the dialog is no taller than a 576px window holds, and a press of Log
 * in that shows the errors moves nothing under the pointer (`DESIGN.md`, "A press moves nothing under the pointer").
 */
export const DIALOG_ERROR_ROOM_CLASS = 'min-h-5'

/** A box of the email form: dark, rounded, 48 px tall. */
export const DIALOG_BOX_CLASS =
  'block min-h-12 w-full rounded-xl border border-white/20 bg-neutral-900 px-4 text-base text-neutral-50 placeholder:text-neutral-400 hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-invalid:border-rose-400 motion-safe:transition-colors motion-safe:duration-150'

/**
 * The pinned look of a dialog box in each state, for the samples of the state key: its word in the middle of its
 * height, as the live box's input sets its placeholder (#689: a `block` box set "Email" at its top).
 */
export const PINNED_DIALOG_BOX_CLASS = {
  rest: 'flex min-h-12 w-full items-center rounded-xl border border-white/20 bg-neutral-900 px-4 text-base text-neutral-400',
  focus:
    'flex min-h-12 w-full items-center rounded-xl border border-white/20 bg-neutral-900 px-4 text-base text-neutral-400 outline-2 outline-offset-2 outline-white',
  invalid:
    'flex min-h-12 w-full items-center rounded-xl border border-rose-400 bg-neutral-900 px-4 text-base text-neutral-400',
} as const

/** The row that holds the forgotten-password button at the end. */
export const FORGOT_ROW_CLASS = 'mb-2 flex justify-end'

/** The forgotten-password button: lime words in a row 44 px high. */
export const FORGOT_BUTTON_CLASS =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md px-2 text-sm text-lime-300 underline underline-offset-4 hover:text-lime-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[color,filter] motion-safe:duration-150'

/** The email route's one button: lime, the only colour in the dialog. */
export const LOG_IN_BUTTON_CLASS =
  'inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-lime-300 px-4 text-base font-semibold text-neutral-950 hover:bg-lime-200 active:brightness-[.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/** A provider button of a sample of the dialog's key: a picture of the white button. */
export const PINNED_DARK_PROVIDER_CLASS = {
  rest: 'bg-white text-neutral-950',
  hover: 'bg-neutral-200 text-neutral-950',
  loading: 'bg-neutral-300 text-neutral-950',
} as const

/** A sample of the dialog's surface in the key, at the dialog's own 16px corner, so that its 12px boxes stand under it. */
export const SAMPLE_DIALOG_CLASS =
  'grid gap-3 rounded-2xl border border-white/10 bg-black p-4 text-neutral-50'

/** The surface of a sample of the light card's button: the card's own white, with room round the button. */
export const SAMPLE_LIGHT_SURFACE_CLASS = `${SAMPLE_CARD_CLASS} p-4`

/** The refusal under a sample of the light card's button. */
export const SAMPLE_LIGHT_REFUSAL_CLASS =
  'mt-3 flex items-start gap-2 text-left text-sm text-neutral-700'

/** The refusal under a sample of the dialog's button. */
export const SAMPLE_DARK_REFUSAL_CLASS =
  'flex items-start gap-2 text-sm text-neutral-200'

/** The words of the footer button in a sample of the card: drawn as a link, never a control. */
export const SAMPLE_LINK_CLASS =
  'font-semibold text-neutral-900 underline underline-offset-4'
