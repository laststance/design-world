import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'

/**
 * The Tailwind classes of the cookie notices and of the shop page behind them. Only those specimens load this file, so
 * a build that shows none of them holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/**
 * The page column inside the fake application: it spans the window and is a screen tall at least, so that a docked
 * notice has room to dock. It never shrinks to the window's height, or its content would overflow it and a notice
 * would dock inside a column one screen tall.
 */
export const PAGE_CLASS =
  'flex min-h-full w-full shrink-0 flex-col text-neutral-100'

/** One block of the shop's own content: centred, at most 64rem wide, with the page's sides. A notice that spans the window stands outside it. */
export const CONTENT_CLASS = 'mx-auto w-full max-w-5xl px-4 md:px-6'

/** The sample bar above the shop: what the reader has answered and what an answer costs. It belongs to the sample, not to the shop. */
export const SAMPLE_BAR_CLASS =
  'mt-4 grid gap-1 rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-[13px] leading-snug text-neutral-200'

/**
 * What the sample bar adds while a modal layer holds the page back: it stands at layer 30, over the scrim (20) and under
 * the dialog (40), so that the words that say what an answer costs are read at their own colours and not through the
 * scrim, which would leave them at 3.4 to 1. It is no part of the shop that the scrim dims.
 */
export const SAMPLE_BAR_LIFTED_CLASS = 'relative z-30'

/** The words of the answer in the sample bar. */
export const SAMPLE_ANSWER_CLASS = 'text-neutral-100'

/** The shop's front: a screen tall at least, so that the notice docks under it and covers the shop's lower part. */
export const FRONT_CLASS = 'flex min-h-dvh flex-col gap-6 pt-6'

/** The shop's top line: its name, and a menu that is a picture. */
export const SHOP_BAR_CLASS =
  'flex items-center justify-between gap-4 border-b border-white/10 pb-4'

/** The shop's name. */
export const SHOP_NAME_CLASS =
  'text-lg font-semibold tracking-tight text-amber-100'

/** The shop's headline. */
export const SHOP_HEADLINE_CLASS =
  'max-w-xl text-3xl leading-tight font-semibold text-balance text-neutral-50 md:text-4xl'

/** The sentence under the headline. */
export const SHOP_LEAD_CLASS = 'max-w-lg text-base text-neutral-300'

/** The row of products: one column on a phone, three from 768px. */
export const SHOP_TILES_CLASS = 'grid items-start gap-3 md:grid-cols-3'

/** One product: a picture that is only a colour, a name and a price. */
export const SHOP_TILE_CLASS =
  'grid gap-1 rounded-xl border border-white/10 bg-neutral-900 p-3 text-sm text-neutral-200'

/** The colour that stands for a product's picture. */
export const SHOP_PICTURE_CLASS =
  'mb-2 h-24 rounded-lg bg-linear-to-br from-amber-300/35 to-amber-800/35'

/** The footer of the shop: the sample policy, then the control that brings the notice back. */
export const FOOTER_CLASS =
  'mt-10 mb-8 grid gap-4 border-t border-white/10 pt-6 text-sm text-neutral-300'

/** The sample policy the notices' link row leads to. */
export const POLICY_SECTION_CLASS =
  'grid gap-3 rounded-xl border border-white/10 bg-neutral-900 p-4'

/** The title of the sample policy. */
export const POLICY_TITLE_CLASS = 'text-base font-semibold text-neutral-50'

/** The list of purposes in the sample policy: a name, then the cookies it stores and how long each stays. */
export const POLICY_LIST_CLASS = 'grid gap-3'

/** The row of the footer that holds the control which brings the notice back. */
export const FOOTER_ACTIONS_CLASS = 'flex flex-wrap items-center gap-3'

/**
 * The notice that stays at the foot of the window while the page scrolls under it, and rests under the state key at the
 * page's end. It comes in and goes out as a card does: it fades and rises 8px over 200ms on `ease-out` where motion is
 * welcome (the curve the banner strip's fade takes), from the
 * slot's `data-closed` ({@link NOTICE_SLOT_CLASS}), which the slot sets while the notice is on its way out and for the
 * frame before it comes back. It stands at layer 10, under the scrim and the dialog that its own button opens.
 *
 * Its controls are always in view, so they take a scroll margin that cancels the 64px scroll padding the specimen's
 * document gives every scroller (`-scroll-mb-16`): a control of a notice docked at the window's foot stood inside that
 * band, and Chromium scrolled the page 31px for each one a key focused (Customise, then Reject all), though the notice
 * stayed where it was and the sample bar's first line went under the window's top (#565).
 */
export const DOCKED_CLASS =
  'sticky z-10 [&_*]:-scroll-mb-16 motion-safe:transition-[opacity,translate] motion-safe:duration-200 motion-safe:ease-out group-data-closed/notice:translate-y-2 group-data-closed/notice:opacity-0'

/**
 * Where a card docked to the window's foot stands: 16px above the foot while the page scrolls under it, and with 16px
 * of its own below it in the page's flow, so that at the page's end it rests 16px above the foot as well, under the
 * state key and clear of it. With no room of its own below it, the card was lifted 16px over the key's foot there.
 */
export const CARD_DOCK_CLASS = 'bottom-4 mb-4'

/**
 * The slot the page puts the first layer in: a box of no size of its own, so that the docked notice inside it still
 * sticks to the page's scroll and stands in the page's column. {@link DOCKED_CLASS} reads its `data-closed` as a group.
 */
export const NOTICE_SLOT_CLASS = 'group/notice contents'

/** The close icon of a card: a 44px target in the card's corner. */
export const CLOSE_ICON_CLASS =
  'absolute top-1 right-1 inline-flex size-10 any-pointer-coarse:size-11 items-center justify-center rounded-full text-neutral-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[0.82] motion-safe:transition-[filter,background-color] motion-safe:duration-150'

/** The words of a notice: one paragraph at 14px, with room to wrap to the next line. */
export const NOTICE_TEXT_CLASS = 'text-sm leading-relaxed text-pretty'

/** The title of a notice. */
export const NOTICE_TITLE_CLASS = 'text-base leading-snug font-semibold'

/** The row of a notice's buttons: stacked on a phone, side by side from 640px, every button the same height. */
export const BUTTON_ROW_CLASS = 'flex flex-col gap-2 sm:flex-row'

/** A button that shares its row with the others: it takes an equal part of the width, never less than 8rem. */
export const SHARE_ROW_CLASS = 'sm:min-w-32 sm:flex-1'

/** The link row of a notice on a dark surface. */
export const POLICY_ROW_DARK_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full items-center gap-2 rounded-md text-sm font-medium text-sky-200 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[0.82] motion-safe:transition-[color,filter] motion-safe:duration-150'

/** The link row of a notice on a light surface. */
export const POLICY_ROW_LIGHT_CLASS =
  'flex min-h-10 any-pointer-coarse:min-h-11 w-full items-center gap-2 rounded-md text-sm font-medium text-indigo-800 underline underline-offset-4 hover:text-indigo-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 active:bg-black/10 motion-safe:transition-[background-color,color] motion-safe:duration-150'

/** The dark card of the first layer: a dark grey surface with a thin edge, over the dark page. */
export const DARK_CARD_CLASS =
  'rounded-[24px] border border-white/15 bg-neutral-800 p-4 text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/** The light card of the first layer: a near-white surface with dark words, over the dark page. */
export const LIGHT_CARD_CLASS =
  'rounded-[24px] border border-neutral-300 bg-neutral-50 p-4 text-neutral-900 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/**
 * The scrim behind a dialog of the cookie notices: the shared scrim at layer 20, over the first layer (10), which it
 * dims with the rest of the page, and under the dialog (40).
 */
export const DIALOG_BACKDROP_CLASS = `${BACKDROP_CLASS} z-20`

/**
 * The popup of a dialog on a light surface: it stands at layer 40, over the scrim and the first layer, keeps its height
 * inside the window, and fades where motion is welcome. It is centred across the window and, between its top and the
 * window's foot, centred when it is short (`inset` with `margin: auto` and a height that fits); the top is 16px until
 * {@link useDialogPlace} puts it under the sample bar's foot, so that the bar's words stay clear of it.
 */
export const DIALOG_POPUP_CLASS =
  'fixed z-40 inset-x-0 top-4 bottom-4 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] flex-col rounded-[24px] bg-white text-neutral-900 shadow-[0_24px_64px_rgb(0_0_0/0.6)] outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200'

/**
 * The scroll shadow of a part of a notice that scrolls inside itself on a white ground (`DESIGN.md`, "A scroll area shows
 * that more lies beyond its edge"): two shades that stay at the box's top and foot, under two covers of the ground that
 * move with its words, so that a shade shows only at an edge past which more waits, as the three-column bar's text
 * shows it. The switch panel's rows scrolled in the stage's 1024 by 576px window and ended on a whole row with nothing
 * to say more lay below (#593).
 */
export const SCROLL_SHADOW_ON_WHITE_CLASS =
  'bg-white bg-no-repeat [background-attachment:local,local,scroll,scroll] [background-image:linear-gradient(var(--color-white)_35%,transparent),linear-gradient(transparent,var(--color-white)_65%),linear-gradient(rgb(0_0_0/0.14),transparent),linear-gradient(to_top,rgb(0_0_0/0.18),transparent)] [background-position:0_0,0_100%,0_0,0_100%] [background-size:100%_36px,100%_36px,100%_14px,100%_18px]'

/**
 * The part of a dialog that scrolls when the words are taller than the window; a focused control scrolls clear of its
 * edges. A fade of 16px at its foot says more lies below (`DESIGN.md`, "A scroll area shows that more lies beyond its
 * edge": in the stage's 342 by 576px window the dialogs ended on a whole line, #662): a box after the words, in place of
 * the body's room at its foot, that sticks to the foot of the body's window and lies over the words there while more
 * lies below. A scroll shadow on the body's own ground would have done it with no box, but a picture behind the words
 * keeps a contrast check from measuring them.
 */
export const DIALOG_BODY_CLASS =
  "min-h-0 flex-1 overflow-y-auto scroll-py-6 px-6 pt-5 pb-0 after:pointer-events-none after:sticky after:bottom-0 after:-mx-6 after:block after:h-4 after:bg-linear-to-b after:from-transparent after:to-white after:content-['']"

/** The foot of a dialog: it stays in view and holds the button that stores the choices. */
export const DIALOG_FOOT_CLASS =
  'shrink-0 border-t border-neutral-200 p-4 sm:px-6'

/** The title of a dialog. */
export const DIALOG_TITLE_CLASS =
  'text-xl leading-tight font-semibold text-neutral-900'
