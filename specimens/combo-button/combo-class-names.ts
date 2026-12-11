/**
 * The Tailwind classes of the publish combo button specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of the state key,
 * since a Tailwind class has to appear whole in a source file. A look that an attribute holds (`aria-disabled`,
 * `data-highlighted`, `data-popup-open`) is written once: the sample carries the same attribute.
 */

/** The two halves side by side; on a narrow screen the group fills its row. */
export const COMBO_GROUP_CLASS = 'flex w-full max-w-full items-stretch sm:w-fit'

/**
 * What both halves share: 40 px tall with a mouse and 44 px where a finger is, the green surface of the page's one main
 * action, a lighter green under the pointer and a darker one under a press. Both halves go off together
 * (`aria-disabled`): dim words on a grey surface with a thin edge, still on the keyboard's path.
 */
const COMBO_HALF_CLASS =
  'relative inline-flex min-h-10 any-pointer-coarse:min-h-11 cursor-pointer select-none items-center justify-center bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-700 active:brightness-[.82] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:cursor-default aria-disabled:bg-neutral-800 aria-disabled:text-neutral-400 aria-disabled:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)] aria-disabled:hover:bg-neutral-800 aria-disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150'

/**
 * The main half: it carries the chosen way and does it in one press; wide enough for the longest title. Its press darkens
 * its own green, not the lighter green of the hover, which 0.82 would turn back into rest's (#769).
 */
export const COMBO_MAIN_CLASS = `${COMBO_HALF_CLASS} min-w-44 flex-1 gap-2 rounded-l-lg px-4 text-center active:bg-emerald-800 aria-disabled:active:bg-neutral-800 sm:flex-none`

/** The arrow half: it opens the menu, and its seam to the main half is a thin dark line. */
export const COMBO_ARROW_CLASS = `${COMBO_HALF_CLASS} w-10 any-pointer-coarse:w-11 shrink-0 rounded-r-lg border-l border-emerald-950 aria-disabled:border-neutral-950 data-popup-open:bg-emerald-700`

/** The menu: a panel under the group with a soft shadow, easing in and out only where motion is welcome. */
export const COMBO_POPUP_CLASS =
  'w-[min(22rem,calc(100vw-1.5rem))] origin-(--transform-origin) rounded-[13px] border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100 shadow-[0_16px_48px_rgb(0_0_0/0.55)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[opacity,scale] motion-safe:duration-150'

/** One option of the menu: a mark, a title and the line on what the option will do. The one the pointer or the keyboard is on lightens and takes an inset ring. */
export const COMBO_ITEM_CLASS =
  'flex w-full cursor-default select-none items-start gap-3 rounded-lg px-3 py-2.5 any-pointer-coarse:min-h-14 outline-0 data-highlighted:bg-white/10 data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-white/70'

/** The place at the start of an option where its check stands, so that every title lines up whether marked or not. */
export const COMBO_MARK_CLASS =
  'mt-0.5 inline-flex size-4 shrink-0 items-center justify-center text-neutral-50'

/** The title of an option. */
export const COMBO_TITLE_CLASS = 'block font-semibold text-neutral-50'

/** The line under a title that says what the option will do. */
export const COMBO_CONSEQUENCE_CLASS = 'mt-0.5 block text-neutral-300'

/** The card of the post that the combo button publishes. */
export const POST_CARD_CLASS =
  'flex flex-col gap-4 rounded-xl border border-white/10 bg-neutral-950 p-4'

/** The small word beside the post's status. */
export const STATUS_WORD_CLASS =
  'inline-flex w-fit items-center rounded-full border border-white/20 px-2.5 py-0.5 text-sm font-medium text-neutral-100'

/**
 * The pinned look of a half in the state key. The focus look lifts its half over the other (`z-10`), as the live half does
 * while it has the keyboard, so that the ring stands whole beside the seam.
 */
export const PINNED_HALF_CLASS = {
  rest: 'bg-emerald-800 text-white',
  hover: 'bg-emerald-700 text-white',
  focus:
    'relative z-10 bg-emerald-800 text-white outline-2 outline-offset-2 outline-white',
  press: 'bg-emerald-800 text-white brightness-[.82]',
  off: 'bg-neutral-800 text-neutral-400 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]',
} as const

/** The shape of the main half in the state key. */
export const SAMPLE_MAIN_CLASS =
  'inline-flex min-h-10 min-w-28 items-center justify-center gap-2 rounded-l-lg px-3 text-sm font-semibold'

/** The shape of the arrow half in the state key. */
export const SAMPLE_ARROW_CLASS =
  'inline-flex min-h-10 w-10 items-center justify-center rounded-r-lg border-l border-emerald-950'

/** The menu of a sample in the state key: the panel without a position, as wide as its column. */
export const SAMPLE_MENU_CLASS =
  'flex w-full flex-col gap-0.5 rounded-[11px] border border-white/10 bg-neutral-900 p-1 text-xs text-neutral-100'

/** One option of a sample menu. */
export const SAMPLE_ITEM_CLASS =
  'flex items-start gap-1.5 rounded-md px-1.5 py-1'

/** One option of a sample menu, with the pointer on it. */
export const SAMPLE_ITEM_HIGHLIGHTED_CLASS =
  'flex items-start gap-1.5 rounded-md bg-white/10 px-1.5 py-1 outline-2 -outline-offset-2 outline-white/70'

/** The row of the switch that makes the preview check fail: the whole row is the target, 44 px tall, and it draws the keyboard's ring for the box, and a shade under the pointer and under a press. */
export const SWITCH_ROW_CLASS =
  '-mx-2 flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm text-neutral-100 hover:bg-white/10 active:brightness-[0.82] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The check box of the switch, drawn in white. */
export const SWITCH_BOX_CLASS = 'size-5 shrink-0 accent-white'
