/**
 * The Tailwind classes of the action button specimens. Only those specimens load this file, so a build that shows none
 * of them holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`) is written once on the real key. The meter and
 * the chips take their looks from `data-` attributes that the components set from the state, so that the key's pinned
 * samples carry the same attributes.
 */

/** The page of a specimen: a column with the intro, the settings, the device and the key. */
export const PAGE_CLASS = 'flex flex-col gap-5 px-4 py-5 md:px-6'

/** The row of a device: its hardware key stands against its body. */
export const DEVICE_ROW_CLASS = 'flex items-center'

/** The body of the made-up phone: a tall rounded box, drawn from scratch. */
export const PHONE_BODY_CLASS =
  'flex h-[22rem] w-56 shrink-0 rounded-[2rem] border-2 border-white/25 bg-neutral-950 p-2.5'

/** The body of the made-up watch: a rounded square, drawn from scratch. */
export const WATCH_BODY_CLASS =
  'flex size-52 shrink-0 rounded-[2.4rem] border-2 border-white/25 bg-neutral-950 p-2.5'

/**
 * The screen of a device. Its text follows the screen's colour, and the screen turns pale when the light is on, so that
 * what is written on it stays readable in both.
 */
export const SCREEN_CLASS =
  'flex h-full w-full min-w-0 flex-col gap-2 overflow-hidden rounded-[1.25rem] bg-neutral-900 p-3 text-neutral-100 data-[light=true]:bg-amber-100 data-[light=true]:text-neutral-900'

/** The key of the phone: on the left edge, 44 px wide at least and held down, with a ring for the keyboard. */
export const PHONE_KEY_CLASS =
  'relative -mr-px flex h-16 w-12 shrink-0 touch-none items-center justify-center rounded-l-lg border-2 border-r-0 border-orange-300/60 bg-orange-500 text-[13px] font-semibold text-neutral-950 select-none hover:bg-orange-400 active:bg-orange-300 data-[hold=holding]:bg-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The Action button of the watch: on the right edge, 44 px tall, pressed once. */
export const WATCH_KEY_CLASS =
  'relative -ml-px flex h-11 w-14 shrink-0 items-center justify-center rounded-r-lg border-2 border-l-0 border-orange-300/60 bg-orange-500 text-[13px] font-semibold text-neutral-950 select-none hover:bg-orange-400 active:bg-orange-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The side key of the watch: a picture of a second key, which the Both keys button presses with the Action button. */
export const SIDE_KEY_CLASS =
  'grid h-11 w-14 shrink-0 place-items-center rounded-r-lg border-2 border-l-0 border-white/25 bg-neutral-700 text-[13px] font-semibold text-neutral-100 select-none'

/** The column of the watch's two keys. */
export const WATCH_KEYS_CLASS = 'flex flex-col gap-4'

/** A button of the specimen: 44 px tall, with a hover and a press look and the ring of the site's controls. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/40 hover:bg-white/10 active:border-white/70 active:bg-white/5 disabled:cursor-not-allowed disabled:border-dashed disabled:border-white/15 disabled:text-neutral-400 disabled:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A button on a device's screen, which can be pale: it follows the screen's text colour. */
export const SCREEN_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-current/50 px-3 text-sm font-medium hover:bg-current/10 active:bg-current/20 disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-60 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-safe:transition-colors motion-safe:duration-150'

/** The row of chips on the phone's screen. */
export const CHIPS_CLASS = 'flex flex-wrap gap-1'

/** One chip: a state of the phone, filled while it is on. */
export const CHIP_CLASS =
  'rounded-full border border-current/40 px-2 py-0.5 text-[13px] font-medium data-[on=true]:border-transparent data-[on=true]:bg-orange-400 data-[on=true]:text-neutral-950'

/** The message on a screen: what just happened, in words. It keeps room for two lines. */
export const MESSAGE_CLASS = 'min-h-12 text-base leading-snug font-semibold'

/** The track of the hold meter. */
export const METER_TRACK_CLASS =
  'mt-auto h-2 w-full overflow-hidden rounded-full bg-current/20'

/**
 * The fill of the hold meter: a pill as wide as its groove that waits out of sight on the left and slides in over the
 * hold's time while the key is held, and goes back at once (`translate`, so that its round end stays round and the page
 * is never laid out again). With less motion it does not slide, since a bar that jumps to full would say the hold is
 * over; the message says it instead.
 */
export const METER_FILL_CLASS =
  'block h-full w-full -translate-x-full rounded-full bg-orange-500 data-[hold=holding]:translate-x-0 motion-safe:transition-[translate] motion-safe:ease-linear motion-reduce:data-[hold=holding]:-translate-x-full'

/** The little screen of one state in the key. */
export const MINI_SCREEN_CLASS =
  'flex h-20 w-full max-w-40 flex-col justify-between rounded-xl border border-white/20 bg-neutral-900 p-2 text-[13px] leading-tight text-neutral-100'

/** The fill of a sample's meter: the shape of the real fill without its width, which a state gives whole. */
export const MINI_FILL_CLASS = 'block h-full rounded-full bg-orange-500'

/** The fill of a sample's meter, at the width each state holds it. */
export const MINI_METER_CLASS = {
  empty: 'w-0',
  half: 'w-3/5',
  full: 'w-full',
} as const

/** The hint under a device. */
export const HINT_CLASS = 'max-w-md text-sm text-neutral-300'
