/**
 * The Tailwind classes of the virtual keyboard specimen. Only that specimen loads this file, so a build that shows none
 * of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real key (through `group-hover:` of the button that holds the face), and once
 * pinned as plain classes on the sample of the state key. A Tailwind class has to appear whole in a source file, so the
 * two cannot be built from one string.
 */

/** The device the fields and the keyboard stand in: a phone-shaped column that keeps the keys at a width a hand can hit. */
export const DEVICE_CLASS =
  'relative mx-auto w-full max-w-lg rounded-2xl border border-white/15 bg-neutral-950'

/** The fields of the card, above the keyboard. */
export const FIELDS_CLASS = 'grid gap-4 p-4'

/** The label of a field. */
export const FIELD_LABEL_CLASS = 'text-sm font-medium text-neutral-100'

/** The box of a field: 44 px tall at least, a ring for the keyboard focus and a brighter edge while the keyboard is raised for it. */
export const FIELD_CLASS =
  'min-h-11 w-full rounded-lg border border-white/20 bg-neutral-900 px-3 py-2 text-base text-neutral-50 placeholder:text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-raised:border-sky-300'

/**
 * The line under a field that shows the two attributes the real field carries. The two chips are the items of a row that
 * wraps, a gap apart in both directions: set in a line of text, a chip is taller than the line (a 13px mono face with its
 * padding) and the second chip of a wrapped line stood 5px over the first (`pr265-dr-101`).
 */
export const ATTRIBUTE_LINE_CLASS =
  'flex flex-wrap gap-x-2 gap-y-1.5 text-xs text-neutral-300'

/** One attribute as code: a quiet chip. */
export const ATTRIBUTE_CODE_CLASS =
  'rounded-[3px] bg-white/10 px-1.5 py-0.5 font-mono text-[13px] text-neutral-100'

/**
 * The place the keyboard is raised in: under the fields, on a darker panel. It keeps its height whether raised or put
 * away. While it is raised it sticks to the foot of the scroller, as a device's keyboard lies over the foot of its screen
 * (`data-raised`), so that a press on a field in view moves nothing: the keys come up where the window ends and the field
 * stays under the pointer (`pr265-wd-105`; a field that the keys would cover is scrolled out from behind them).
 */
export const KEYBOARD_ZONE_CLASS =
  'relative min-h-[17.5rem] rounded-b-[15px] border-t border-white/15 bg-neutral-800 data-raised:sticky data-raised:bottom-0 data-raised:z-10 data-raised:shadow-[0_-12px_24px_rgb(0_0_0/0.45)]'

/** What the zone says while the keyboard is put away. */
export const KEYBOARD_PLACEHOLDER_CLASS =
  'grid min-h-[17.5rem] place-items-center px-6 text-center text-sm text-neutral-300'

/**
 * The strip above the keys: which field the keyboard is for, and the key that puts it away. It wraps: where the hint and
 * the key do not fit one row (a 342 px stage), the key takes a row of its own at the end, and the hint, whose code chip
 * is one word, is never squeezed under it.
 */
export const KEYBOARD_BAR_CLASS =
  'flex flex-wrap items-center justify-between gap-x-2 border-b border-white/10 px-3'

/**
 * What the bar says of the field. It keeps the width of its longest word (`inputmode="numeric"` is one), so that the chip
 * cannot run out of its box under the key; the vertical padding is room above the words when the key wraps under them.
 */
export const KEYBOARD_BAR_TEXT_CLASS = 'py-1 text-xs text-neutral-300'

/** The key that puts the keyboard away: a quiet 44 px button. */
export const HIDE_BUTTON_CLASS =
  'ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The rows of keys. */
export const KEY_ROWS_CLASS = 'grid pt-1 pb-2'

/**
 * The button of one key: it fills its cell to the edge, so that the whole cell takes the press and no gap lies between
 * two keys. The face inside it is what is seen. The ring for the keyboard focus lies inside the cell.
 */
export const KEY_BUTTON_CLASS =
  'group relative h-12 min-w-0 select-none p-0.5 text-neutral-50 focus-visible:outline-2 -outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed'

/** The face every key shares: a rounded block. */
const KEY_FACE_BASE_CLASS =
  'relative flex h-full w-full items-center justify-center rounded-md text-lg leading-none shadow-[0_1px_0_rgb(0_0_0/0.55)]'

/** The face of a character key at rest, and how the pointer changes it. */
export const CHARACTER_FACE_CLASS = `${KEY_FACE_BASE_CLASS} bg-neutral-600 group-hover:bg-neutral-500 group-active:bg-neutral-800 motion-safe:transition-colors motion-safe:duration-100`

/** The face of a function key at rest: darker than a character, so that the two kinds are told apart. */
export const FUNCTION_FACE_CLASS = `${KEY_FACE_BASE_CLASS} bg-neutral-700 text-base group-hover:bg-neutral-600 group-active:bg-neutral-800 group-disabled:bg-neutral-800 group-disabled:text-neutral-500 motion-safe:transition-colors motion-safe:duration-100`

/** The face of a toggle that is on (shift, caps lock): light, so that it reads as on without colour. */
export const TOGGLED_FACE_CLASS = `${KEY_FACE_BASE_CLASS} bg-neutral-100 text-base text-neutral-950 group-hover:bg-white group-active:bg-neutral-300 motion-safe:transition-colors motion-safe:duration-100`

/** The magnified copy of a character key that stands above it while it is pressed, as on a phone keyboard. */
export const PREVIEW_CLASS =
  'pointer-events-none absolute -top-14 left-1/2 z-20 grid h-14 w-12 -translate-x-1/2 place-items-center rounded-lg bg-neutral-100 text-3xl font-medium text-neutral-950 shadow-[0_6px_16px_rgb(0_0_0/0.55)]'

/** The paragraph under the device that says what the smallest honest size of a key is. */
export const SIZE_NOTE_CLASS =
  'rounded-lg border border-dashed border-white/20 px-3 py-2 text-sm text-neutral-300'

/** The readout of the last key. */
export const LAST_KEY_CLASS = 'text-sm text-neutral-300'

/** The pinned looks of a key for the samples of the state key. */
export const PINNED_FACE_CLASS = {
  rest: `${KEY_FACE_BASE_CLASS} bg-neutral-600`,
  hover: `${KEY_FACE_BASE_CLASS} bg-neutral-500`,
  press: `${KEY_FACE_BASE_CLASS} bg-neutral-800`,
  focus: `${KEY_FACE_BASE_CLASS} bg-neutral-600 outline-2 -outline-offset-2 outline-white`,
  function: `${KEY_FACE_BASE_CLASS} bg-neutral-700 text-base`,
  on: `${KEY_FACE_BASE_CLASS} bg-neutral-100 text-base text-neutral-950`,
  disabled: `${KEY_FACE_BASE_CLASS} bg-neutral-800 text-base text-neutral-500`,
} as const
