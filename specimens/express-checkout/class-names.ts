/**
 * The Tailwind classes of the express checkout specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose: once
 * behind its own selector on a real control, and once pinned as plain classes on the sample of the state key. A Tailwind
 * class has to appear whole in a source file, so the two cannot be built from one string.
 */

/** What gives the content of a pressed control a small give under motion: its children shrink to 0.96 while it is held, and the control itself keeps its size. Under reduced motion only the shade shows. */
const PRESS_GIVE_CLASS =
  'motion-safe:*:transition-transform motion-safe:*:duration-150 motion-safe:active:*:scale-[0.96]'

/** The column of the page behind the sheet: a made-up support page. */
export const CHECKOUT_PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The button that opens the sheet, in the page's one white. */
export const CHECKOUT_OPEN_CLASS = `inline-flex h-11 w-fit min-w-32 cursor-pointer items-center justify-center rounded-lg bg-neutral-100 px-4 text-sm font-semibold text-neutral-950 hover:bg-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The dimmed layer behind the sheet, fading in and out where motion is welcome. */
export const CHECKOUT_BACKDROP_CLASS =
  'fixed inset-0 bg-black/60 motion-safe:transition-opacity motion-safe:duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0'

/**
 * The sheet: a white panel with its top edge fixed near the top of the window (the larger of 1rem and 8% of the window's
 * height), which scrolls inside itself when the window is short. Its top never moves, so that "See more" opens the other
 * wallets downward and the pressed button stays under the pointer (a sheet centred on the window re-centred, and moved
 * the button 40px, when its height changed). On a phone it is almost the window's whole width.
 */
export const CHECKOUT_POPUP_CLASS =
  'fixed top-[max(1rem,8dvh)] left-1/2 max-h-[calc(100dvh-max(1rem,8dvh)-1rem)] w-[min(26rem,calc(100vw-1rem))] -translate-x-1/2 overflow-y-auto rounded-[20px] bg-white px-5 pt-5 text-neutral-900 shadow-[0_24px_64px_rgb(0_0_0/0.45)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[scale,opacity] motion-safe:duration-200 motion-safe:ease-out'

/** The head of the sheet: the round picture, the title, the sum and the close button. */
export const CHECKOUT_HEAD_CLASS =
  'relative flex flex-col items-center gap-1 text-center'

/** The round picture at the top: a drawn gradient, since no outside picture comes in. */
export const CHECKOUT_AVATAR_CLASS =
  'flex size-14 items-center justify-center rounded-full bg-linear-to-br from-teal-500 to-indigo-600 text-lg font-semibold text-white'

/** The close button: a round 44 px target at the sheet's top right. */
export const CHECKOUT_CLOSE_CLASS = `absolute -top-2 -right-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-neutral-900 hover:bg-neutral-100 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The wallet button: dark and wide, with the wallet's mark, its name and the saved card on it. */
export const CHECKOUT_WALLET_CLASS = `flex min-h-14 w-full cursor-pointer flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-neutral-800 px-4 py-2 text-base font-medium text-white hover:bg-neutral-700 active:brightness-[0.82] aria-busy:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** A second wallet inside "See more": the same shape with a quieter fill. */
export const CHECKOUT_OTHER_WALLET_CLASS = `flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-lg border border-neutral-400 bg-white px-4 text-base font-medium text-neutral-900 hover:bg-neutral-100 active:brightness-[0.82] aria-busy:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/**
 * The panel of the other wallets: it opens from 0 to its height over 200ms (Base UI sets `--collapsible-panel-height`), so
 * that the rows come in under the pressed "See more" and the rows below follow. Its content keeps 4px round the buttons,
 * inside the clip, so that their focus rings (2px wide, 2px off) are not cut; the panel's own margin gives that room back.
 */
export const CHECKOUT_MORE_PANEL_CLASS =
  '-mx-1 h-(--collapsible-panel-height) overflow-hidden data-ending-style:h-0 data-starting-style:h-0 motion-safe:transition-[height] motion-safe:duration-200 motion-safe:ease-out'

/** What the panel of the other wallets says it is about: the height it opens by, so that the motion of a layout property is the subject and no accident (`DESIGN.md`, "A movement is drawn by the graphics processor"). */
export const CHECKOUT_MORE_PANEL_SUBJECT = {
  'data-layout-motion': 'height',
} as const

/** The "See more" control: words and a chevron after them, in a blue that reads on white. The chevron's side (the right) has 2px less room than the words' side (`pr-2.5`, `pl-3`). */
export const CHECKOUT_MORE_CLASS = `mx-auto flex min-h-11 min-w-28 cursor-pointer items-center justify-center gap-1 rounded-lg pr-2.5 pl-3 text-sm font-medium text-blue-700 hover:underline active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${PRESS_GIVE_CLASS}`

/** The divider with its words: a line, "Pay with", a line. */
export const CHECKOUT_DIVIDER_CLASS =
  'flex items-center gap-3 text-xs font-medium tracking-wider text-neutral-600 uppercase'

/** The label of a field. */
export const CHECKOUT_LABEL_CLASS = 'text-sm font-medium text-neutral-900'

/** The email field: 48 px tall, with a dark outline while the keyboard is in it and a red border while it is wrong. */
export const CHECKOUT_FIELD_CLASS =
  'h-12 w-full rounded-lg border border-neutral-500 bg-white px-3 text-base text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 aria-invalid:border-red-700'

/** The sentence under a wrong field, keeping one line of height at rest so showing a fault never shifts the Pay button. */
export const CHECKOUT_ERROR_CLASS = 'min-h-5 text-sm font-medium text-red-700'

/** The saved ways to pay: one rounded box (16px corners) that holds a row for each, 9px in from its edge. */
export const CHECKOUT_METHODS_CLASS =
  'flex flex-col gap-2 rounded-2xl border border-neutral-300 p-2'

/** One saved way to pay: a row 56 px tall with a round mark that is filled when it is the one chosen. Its corners are the box's minus the 9px between their edges (16 - 9 = 7px). */
export const CHECKOUT_METHOD_CLASS = `group flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[7px] border border-transparent bg-neutral-100 px-3 text-left text-base text-neutral-900 hover:bg-neutral-200 active:brightness-[0.82] data-checked:border-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The round mark of a saved way to pay. */
export const CHECKOUT_RADIO_MARK_CLASS =
  'flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-neutral-500 group-data-checked:border-neutral-900'

/** The dot inside the mark of the way that is chosen. */
export const CHECKOUT_RADIO_DOT_CLASS = 'size-2.5 rounded-full bg-neutral-900'

/** The foot of the sheet: the Pay button and the footnote, which stay at the foot of a short window. */
export const CHECKOUT_FOOT_CLASS =
  'sticky bottom-0 -mx-5 mt-4 flex flex-col gap-3 border-t border-neutral-200 bg-white px-5 pt-3 pb-4'

/** The Pay button: black and wide. */
export const CHECKOUT_PAY_CLASS = `inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 text-base font-semibold text-white hover:bg-neutral-800 active:brightness-[0.82] aria-busy:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The footnote under the button. */
export const CHECKOUT_FOOTNOTE_CLASS = 'text-center text-xs text-neutral-700'

/** The sentence that says where the payment is, above the Pay button. */
export const CHECKOUT_STATUS_CLASS =
  'min-h-5 text-center text-sm text-neutral-800'

/** The turning arc of a payment on its way, which stands still under reduced motion. */
export const CHECKOUT_SPINNER_CLASS =
  'size-4 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin'

/** The round mark of the thank-you. */
export const CHECKOUT_DONE_MARK_CLASS =
  'flex size-14 items-center justify-center rounded-full bg-green-700 text-3xl font-bold text-white'

/** The button that closes the thank-you. */
export const CHECKOUT_DONE_CLASS = `${CHECKOUT_PAY_CLASS} mb-4`

/** The pinned look of the wallet button while the pointer is over it, for the key. */
export const CHECKOUT_PINNED_WALLET_HOVER_CLASS = 'bg-neutral-700'

/** The pinned look of the wallet button while the keyboard is on it, for the key. */
export const CHECKOUT_PINNED_WALLET_FOCUS_CLASS =
  'outline-2 outline-offset-2 outline-neutral-900'

/** The pinned look of the wallet button while it is pressed, for the key. */
export const CHECKOUT_PINNED_WALLET_PRESS_CLASS = 'brightness-[0.82]'

/** The face of a sample in the key: a white card, as the sheet is. */
export const CHECKOUT_SAMPLE_CARD_CLASS =
  'flex flex-col gap-2 rounded-xl bg-white p-3 text-neutral-900'
