/**
 * The looks of the notices' buttons. Only the cookie notices load this file, so a build that shows none of them holds
 * no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 */

/** The kinds of button the notices use: on a dark surface `sky`, `ghost` and `line`; on a light one the others. */
export type ToneName =
  | 'sky'
  | 'ghost'
  | 'line'
  | 'ink'
  | 'inkLine'
  | 'indigo'
  | 'indigoLine'
  | 'bare'

/** The looks of a button that the pointer and the keyboard make, which a sample of the state key can hold. */
export type ButtonLook = 'rest' | 'hover' | 'focus' | 'press'

/** One kind of button: its real classes and its pinned look in each state. */
interface Tone {
  /** The classes of the real button: its colours and what hover, press and focus change. */
  readonly real: string
  /** The classes of a sample held in each state, with no selector that waits for the pointer or the keyboard. */
  readonly pinned: Readonly<Record<ButtonLook, string>>
}

/**
 * The shape every button of the notices shares: 40px high with a mouse and 44px on a touch screen, room for a label of
 * two lines, and the shade of a press that eases back over 150ms where motion is welcome.
 */
export const BUTTON_SHAPE_CLASS =
  'group relative inline-flex min-h-10 any-pointer-coarse:min-h-11 items-center justify-center rounded-md border px-4 py-2 text-center text-sm leading-tight font-semibold select-none motion-safe:transition-[filter,background-color,border-color] motion-safe:duration-150'

/** What a press does to the words on a button: they give to 0.96, where motion is welcome. */
export const BUTTON_LABEL_CLASS =
  'motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[0.96]'

/**
 * The look of a real button that has nothing to do now: a fainter edge and words, and no hover or press. "Cookie
 * settings" takes it while a layer of the notice shows, since the notice it brings back is already there.
 */
export const BUTTON_IDLE_CLASS =
  'disabled:cursor-not-allowed disabled:border-white/25 disabled:text-neutral-400 disabled:hover:bg-transparent disabled:active:brightness-100'

/** The words on a sample held in the press: they give as the real ones do. */
export const PINNED_LABEL_PRESS_CLASS = 'scale-[0.96]'

/** The ring the keyboard draws and the shade a press makes, which every real button shares. */
const REAL_FEEDBACK =
  'active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2'

/** The ring of a sample held in focus, as the real one draws it. */
const PINNED_RING = 'outline-2 outline-offset-2'

/** The shade of a sample held in the press, as the real one makes it. */
const PINNED_SHADE = 'brightness-[0.82]'

/**
 * The kinds of button, by name. A filled kind darkens in the press; an outlined or bare one also takes a tint, since a
 * shade alone would hardly show on a button with no fill.
 */
export const TONES: Readonly<Record<ToneName, Tone>> = {
  sky: {
    real: `${REAL_FEEDBACK} border-sky-300 bg-sky-300 text-neutral-950 hover:border-sky-200 hover:bg-sky-200 focus-visible:outline-white`,
    pinned: {
      rest: 'border-sky-300 bg-sky-300 text-neutral-950',
      hover: 'border-sky-200 bg-sky-200 text-neutral-950',
      focus: `${PINNED_RING} outline-white border-sky-300 bg-sky-300 text-neutral-950`,
      press: `${PINNED_SHADE} border-sky-300 bg-sky-300 text-neutral-950`,
    },
  },
  ghost: {
    real: `${REAL_FEEDBACK} border-white/25 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-white`,
    pinned: {
      rest: 'border-white/25 bg-white/10 text-white',
      hover: 'border-white/25 bg-white/20 text-white',
      focus: `${PINNED_RING} outline-white border-white/25 bg-white/10 text-white`,
      press: `${PINNED_SHADE} border-white/25 bg-white/10 text-white`,
    },
  },
  line: {
    real: `${REAL_FEEDBACK} border-white/60 bg-transparent text-white hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-white`,
    pinned: {
      rest: 'border-white/60 bg-transparent text-white',
      hover: 'border-white/60 bg-white/10 text-white',
      focus: `${PINNED_RING} outline-white border-white/60 bg-transparent text-white`,
      press: `${PINNED_SHADE} border-white/60 bg-white/20 text-white`,
    },
  },
  ink: {
    real: `${REAL_FEEDBACK} border-neutral-900 bg-neutral-900 text-white hover:border-neutral-700 hover:bg-neutral-700 focus-visible:outline-neutral-900`,
    pinned: {
      rest: 'border-neutral-900 bg-neutral-900 text-white',
      hover: 'border-neutral-700 bg-neutral-700 text-white',
      focus: `${PINNED_RING} outline-neutral-900 border-neutral-900 bg-neutral-900 text-white`,
      press: `${PINNED_SHADE} border-neutral-900 bg-neutral-900 text-white`,
    },
  },
  inkLine: {
    real: `${REAL_FEEDBACK} border-neutral-900 bg-transparent text-neutral-900 hover:bg-black/5 active:bg-black/15 focus-visible:outline-neutral-900`,
    pinned: {
      rest: 'border-neutral-900 bg-transparent text-neutral-900',
      hover: 'border-neutral-900 bg-black/5 text-neutral-900',
      focus: `${PINNED_RING} outline-neutral-900 border-neutral-900 bg-transparent text-neutral-900`,
      press: `${PINNED_SHADE} border-neutral-900 bg-black/15 text-neutral-900`,
    },
  },
  indigo: {
    real: `${REAL_FEEDBACK} border-indigo-700 bg-indigo-700 text-white hover:border-indigo-600 hover:bg-indigo-600 focus-visible:outline-indigo-700`,
    pinned: {
      rest: 'border-indigo-700 bg-indigo-700 text-white',
      hover: 'border-indigo-600 bg-indigo-600 text-white',
      focus: `${PINNED_RING} outline-indigo-700 border-indigo-700 bg-indigo-700 text-white`,
      press: `${PINNED_SHADE} border-indigo-700 bg-indigo-700 text-white`,
    },
  },
  indigoLine: {
    real: `${REAL_FEEDBACK} border-indigo-700 bg-transparent text-indigo-800 hover:bg-indigo-50 active:bg-indigo-100 focus-visible:outline-indigo-700`,
    pinned: {
      rest: 'border-indigo-700 bg-transparent text-indigo-800',
      hover: 'border-indigo-700 bg-indigo-50 text-indigo-800',
      focus: `${PINNED_RING} outline-indigo-700 border-indigo-700 bg-transparent text-indigo-800`,
      press: `${PINNED_SHADE} border-indigo-700 bg-indigo-100 text-indigo-800`,
    },
  },
  bare: {
    real: `${REAL_FEEDBACK} border-transparent bg-transparent text-neutral-900 underline underline-offset-4 hover:bg-black/5 active:bg-black/15 focus-visible:outline-neutral-900`,
    pinned: {
      rest: 'border-transparent bg-transparent text-neutral-900 underline underline-offset-4',
      hover:
        'border-transparent bg-black/5 text-neutral-900 underline underline-offset-4',
      focus: `${PINNED_RING} outline-neutral-900 border-transparent bg-transparent text-neutral-900 underline underline-offset-4`,
      press: `${PINNED_SHADE} border-transparent bg-black/15 text-neutral-900 underline underline-offset-4`,
    },
  },
}
