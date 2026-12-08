/**
 * The Tailwind classes of the keepsake card specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** What gives the content of a pressed control a small give under motion: its children shrink to 0.96 while it is held, and the control itself keeps its size. Under reduced motion only the shade shows. */
const PRESS_GIVE_CLASS =
  'motion-safe:*:transition-transform motion-safe:*:duration-150 motion-safe:active:*:scale-[0.96]'

/** The column the specimen stands in. */
export const KEEPSAKE_PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The card's side and the reply form's side: stacked on a phone, side by side from 1024 px. */
export const KEEPSAKE_ROW_CLASS =
  'flex flex-col items-start gap-6 lg:flex-row lg:gap-8'

/** The table the card lies on: a lighter ground than the page, so that the card's shadow can be seen. */
export const KEEPSAKE_TABLE_CLASS =
  'flex w-full max-w-[400px] flex-col items-center gap-4 rounded-2xl bg-neutral-800 p-5 lg:w-[400px]'

/**
 * The stage of the card: an untilted box that takes the pointer and the keys. A finger may still scroll the page up and
 * down over it (`touch-pan-y`), since the card is tall and a page that a card traps would not scroll on a phone.
 */
export const KEEPSAKE_STAGE_CLASS =
  'relative aspect-[17/24] w-full max-w-[320px] touch-pan-y rounded-[15px] select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The shadow under the card: a soft dark plate that slides the other way from the lean. */
export const KEEPSAKE_SHADOW_CLASS =
  'pointer-events-none absolute inset-3 rounded-[15px] bg-black/70 blur-xl'

/** What lets the plate and its shadow follow a pointer, a finger or a key with a short lag, so that the lean is not a jump. */
export const KEEPSAKE_FOLLOW_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out'

/** What lets the plate and the shadow settle flat over half a second once nobody holds the card. */
export const KEEPSAKE_SETTLE_CLASS =
  'motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]'

/** The card's plate: dark and glossy, with its content in three rows. */
export const KEEPSAKE_PLATE_CLASS =
  'absolute inset-0 flex flex-col gap-3 overflow-hidden rounded-[15px] bg-neutral-900 p-4 text-neutral-100 shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] ring-1 ring-white/20'

/** The top row of the plate: the small round mark at one end and the signal at the other. */
export const KEEPSAKE_TOP_CLASS = 'flex items-center justify-between'

/** The small round mark: a ring and a dot, drawn. */
export const KEEPSAKE_MARK_CLASS =
  'block size-5 rounded-full border-2 border-amber-200 bg-amber-200/20'

/** The picture on the plate: a night sky with a moon and two banks of cloud, all drawn with gradients. */
export const KEEPSAKE_ART_CLASS =
  'relative block flex-1 overflow-hidden rounded-xl bg-linear-to-b from-indigo-950 via-indigo-700 to-sky-300'

/** The moon. */
export const KEEPSAKE_MOON_CLASS =
  'absolute top-6 left-8 block size-9 rounded-full bg-amber-100 shadow-[0_0_24px_6px_rgb(254_243_199/0.45)]'

/** A bank of cloud at the foot of the picture. */
export const KEEPSAKE_CLOUD_CLASS =
  'absolute block rounded-[50%] bg-white/90 blur-[3px]'

/** The foot of the plate: the card's name at one end and its code at the other, in Geist Mono. */
export const KEEPSAKE_FOOT_CLASS =
  'flex items-baseline justify-between gap-2 font-mono text-[13px] leading-5'

/** The glare that lies over the plate and moves with the lean. */
export const KEEPSAKE_GLARE_CLASS =
  'pointer-events-none absolute inset-0 rounded-[15px]'

/** The numbers under the card. */
export const KEEPSAKE_READOUT_CLASS =
  'text-center text-sm text-neutral-100 tabular-nums'

/**
 * One angle of the readout: a box as wide as its longest value (3.5rem holds "−12.0°"), with every digit one width, so
 * that the readout does not shift sideways when a sign comes or goes or a digit changes under the moving pointer.
 */
export const KEEPSAKE_ANGLE_CLASS =
  'inline-block min-w-14 align-top text-right tabular-nums'

/** The reply form's frame: its own panel, which does not move while the card does. */
export const KEEPSAKE_FORM_CLASS =
  'flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-white/10 bg-neutral-900 p-5'

/** The label of a field of the form. */
export const KEEPSAKE_LABEL_CLASS = 'text-sm font-medium text-neutral-100'

/** A field of the form: 44 px tall, with a white outline while the keyboard is in it. */
export const KEEPSAKE_FIELD_CLASS =
  'h-11 w-full rounded-lg border border-white/30 bg-neutral-950 px-3 text-base text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-invalid:border-red-300'

/** The form's one button: it fills the form's width, in the page's one white. */
export const KEEPSAKE_SUBMIT_CLASS = `inline-flex h-11 w-full items-center justify-center rounded-lg bg-neutral-100 px-4 text-sm font-semibold text-neutral-950 hover:bg-white active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The sentence under the form's button: what the last press did. */
export const KEEPSAKE_NOTE_CLASS = 'min-h-6 text-sm text-neutral-100'

/** The frame of a small plate in the key: it gives the plate its perspective. */
export const KEEPSAKE_MINI_STAGE_CLASS = 'relative block h-24 w-20'

/** The small plate of a picture in the key: the card's dark plate at a fifth of its size. */
export const KEEPSAKE_MINI_PLATE_CLASS =
  'absolute inset-1 block rounded-lg bg-neutral-900 ring-1 ring-white/30'

/** The small shadow of a picture in the key. */
export const KEEPSAKE_MINI_SHADOW_CLASS =
  'absolute inset-2 block rounded-lg bg-black blur-sm'

/** The look of the name field while the keyboard is in it, held on for the key. */
export const KEEPSAKE_PINNED_FOCUS_CLASS =
  'outline-2 outline-offset-2 outline-white'

/** The look of the name field after a refused reply, held on for the key. */
export const KEEPSAKE_PINNED_INVALID_CLASS = 'border-red-300'
