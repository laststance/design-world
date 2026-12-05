import {
  clamp,
  contrastRatio,
  gradeOf,
  HUE_MAX,
  hsvToRgb,
  parseHex,
  PERCENT_MAX,
  readableTextOn,
  rgbToHex,
  rgbToHsv,
} from './color-model.ts'
import type { ContrastGrade, Hsv } from './color-model.ts'

/** One colour of the row of swatches: a name a reader can say and the hex it stands for. */
interface Swatch {
  /** The swatch's id, unique in the row. */
  readonly id: string
  /** The made-up name of the colour, which the swatch's button is named after. */
  readonly name: string
  /** The colour as hex text. */
  readonly hex: string
}

/**
 * What the hex field holds. It follows the colour (`synced`) until the reader types, then holds their text (`draft`)
 * until Enter or a click elsewhere commits it, and holds it as `invalid` when the text is not a colour.
 */
export type HexField =
  | { readonly kind: 'synced' }
  | { readonly kind: 'draft'; readonly text: string }
  | { readonly kind: 'invalid'; readonly text: string }

/** What the specimen remembers. */
interface PickerState {
  /** The colour, as the field and the slider hold it. */
  readonly hsv: Hsv
  /** What the hex field holds. */
  readonly hexField: HexField
  /** The sentence the live region says: what the last discrete action did. A drag says nothing. */
  readonly message: string
}

/** What a reader can do. */
export type PickerAction =
  | {
      readonly type: 'set-field'
      readonly saturation: number
      readonly value: number
    }
  | { readonly type: 'set-hue'; readonly hue: number }
  | { readonly type: 'type-hex'; readonly text: string }
  | { readonly type: 'commit-hex' }
  | { readonly type: 'revert-hex' }
  | { readonly type: 'pick-swatch'; readonly id: string }
  | { readonly type: 'copied' }
  | { readonly type: 'copy-failed' }

/** The eight made-up swatches, from a colour-vision-safe set so that no two of them are told apart by hue alone. */
export const SWATCHES: readonly Swatch[] = [
  { id: 'amber', name: 'Amber', hex: '#e69f00' },
  { id: 'sky', name: 'Sky', hex: '#56b4e9' },
  { id: 'teal', name: 'Teal', hex: '#009e73' },
  { id: 'sun', name: 'Sun', hex: '#f0e442' },
  { id: 'blue', name: 'Blue', hex: '#0072b2' },
  { id: 'rust', name: 'Rust', hex: '#d55e00' },
  { id: 'orchid', name: 'Orchid', hex: '#cc79a7' },
  { id: 'slate', name: 'Slate', hex: '#475569' },
]

/** The colour the specimen starts with. */
const FIRST_HEX = '#2f7ed8'

/** The sentence the live region starts with, before anything is done. */
const FIRST_MESSAGE = 'Nothing changed yet.'

/** How far an arrow key moves a thumb: one percent, or one degree on the hue slider. */
const SMALL_STEP = 1

/** How far Shift with an arrow, or Page Up and Page Down, move a thumb. */
const LARGE_STEP = 10

/** The two text colours the contrast note measures the colour against. */
const CONTRAST_INKS = [
  {
    label: 'White text',
    ink: '#ffffff',
    rgb: { red: 255, green: 255, blue: 255 },
  },
  { label: 'Black text', ink: '#000000', rgb: { red: 0, green: 0, blue: 0 } },
] as const

/** The colour the specimen starts with, as red, green and blue. */
const FIRST_RGB = parseHex(FIRST_HEX) ?? { red: 0, green: 0, blue: 0 }

/**
 * Gives the state the specimen starts in.
 *
 * @returns A mid blue, a hex field that follows it and the first sentence.
 *
 * @example
 * ```ts
 * hexOf(initialPickerState().hsv) // => '#2f7ed8'
 * ```
 */
export function initialPickerState(): PickerState {
  return {
    hsv: rgbToHsv(FIRST_RGB, 0),
    hexField: { kind: 'synced' },
    message: FIRST_MESSAGE,
  }
}

/**
 * Writes a colour as hex, as the hex field and the copy button show it.
 *
 * @param hsv - The colour.
 * @returns The hex text, lowercase.
 *
 * @example
 * ```ts
 * hexOf({ hue: 0, saturation: 100, value: 100 }) // => '#ff0000'
 * ```
 */
export function hexOf(hsv: Hsv): string {
  return rgbToHex(hsvToRgb(hsv))
}

/**
 * Finds how an arrow, Page or Home key moves the thumb of the saturation and brightness field. Right and Left change
 * the saturation, Up and Down the brightness, Shift makes an arrow ten times as large, Page Up and Page Down move the
 * brightness by ten, and Home and End go to the least and most saturation.
 *
 * The field's key handler calls it for every key down.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param hasShift - Whether Shift is held.
 * @returns The change of saturation and of brightness, or `null` for a key that is not the field's.
 *
 * @example
 * ```ts
 * fieldNudgeForKey('ArrowUp', true) // => { saturation: 0, value: 10 }
 * ```
 */
export function fieldNudgeForKey(
  key: string,
  hasShift: boolean,
): { readonly saturation: number; readonly value: number } | null {
  const arrow = hasShift ? LARGE_STEP : SMALL_STEP
  // One change for each key the field takes
  const nudges: Readonly<
    Record<string, { readonly saturation: number; readonly value: number }>
  > = {
    ArrowRight: { saturation: arrow, value: 0 },
    ArrowLeft: { saturation: -arrow, value: 0 },
    ArrowUp: { saturation: 0, value: arrow },
    ArrowDown: { saturation: 0, value: -arrow },
    PageUp: { saturation: 0, value: LARGE_STEP },
    PageDown: { saturation: 0, value: -LARGE_STEP },
    Home: { saturation: -PERCENT_MAX, value: 0 },
    End: { saturation: PERCENT_MAX, value: 0 },
  }
  return nudges[key] ?? null
}

/**
 * Finds how a key moves the thumb of the hue slider, as the ARIA slider pattern asks: the arrows step by one degree
 * (ten with Shift), Page Up and Page Down by ten, Home and End go to the ends.
 *
 * The slider's key handler calls it for every key down.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param hasShift - Whether Shift is held.
 * @returns The change of hue in degrees, or `null` for a key that is not the slider's.
 *
 * @example
 * ```ts
 * hueNudgeForKey('ArrowLeft', false) // => -1
 * ```
 */
export function hueNudgeForKey(key: string, hasShift: boolean): number | null {
  const arrow = hasShift ? LARGE_STEP : SMALL_STEP
  // One change for each key the slider takes
  const nudges: Readonly<Record<string, number>> = {
    ArrowRight: arrow,
    ArrowUp: arrow,
    ArrowLeft: -arrow,
    ArrowDown: -arrow,
    PageUp: LARGE_STEP,
    PageDown: -LARGE_STEP,
    Home: -HUE_MAX,
    End: HUE_MAX,
  }
  return nudges[key] ?? null
}

/**
 * Writes the sentence for a hex text that is no colour: it names the text, or says the field is empty.
 *
 * @param text - What the reader committed.
 * @returns The sentence for the live region.
 *
 * @example
 * ```ts
 * invalidHexMessage('zzz') // => 'zzz is not a hex colour. Use 3 or 6 hex digits.'
 * ```
 */
function invalidHexMessage(text: string): string {
  const shown = text.trim()
  return shown === ''
    ? 'The hex field is empty. Type 3 or 6 hex digits.'
    : `${shown} is not a hex colour. Use 3 or 6 hex digits.`
}

/**
 * Applies a typed text to the hex field's colour: a text that is a colour becomes the colour, and one that is not
 * leaves the colour as it was and marks the field invalid with the text kept, so that a reader can mend it.
 *
 * @param state - The state before.
 * @returns The state after the commit.
 *
 * @example
 * ```ts
 * commitHex({ ...initialPickerState(), hexField: { kind: 'draft', text: 'zzz' } }).hexField.kind // => 'invalid'
 * ```
 */
function commitHex(state: PickerState): PickerState {
  const { hexField } = state
  // A field that follows the colour has nothing to commit
  if (hexField.kind === 'synced') {
    return state
  }
  const rgb = parseHex(hexField.text)
  // A text that is no colour stays in the field, marked, and the colour does not move
  if (rgb === null) {
    return {
      ...state,
      hexField: { kind: 'invalid', text: hexField.text },
      message: invalidHexMessage(hexField.text),
    }
  }
  const hsv = rgbToHsv(rgb, state.hsv.hue)
  return {
    hsv,
    hexField: { kind: 'synced' },
    message: `Colour set to ${hexOf(hsv)}.`,
  }
}

/**
 * The picker's reducer: every move of the field and the slider, every hex typed and every press of a swatch or the
 * copy button goes through it.
 *
 * A move of the field or the slider says nothing in the live region: a drag would make a stream of sentences, and the
 * thumbs already say their values.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * pickerReducer(initialPickerState(), { type: 'set-hue', hue: 0 }).hsv.hue // => 0
 * ```
 */
export function pickerReducer(
  state: PickerState,
  action: PickerAction,
): PickerState {
  // One answer for each thing a reader can do
  switch (action.type) {
    case 'set-field':
      return {
        ...state,
        hsv: {
          ...state.hsv,
          saturation: clamp(action.saturation, 0, PERCENT_MAX),
          value: clamp(action.value, 0, PERCENT_MAX),
        },
        hexField: { kind: 'synced' },
      }
    case 'set-hue':
      return {
        ...state,
        hsv: { ...state.hsv, hue: clamp(action.hue, 0, HUE_MAX) },
        hexField: { kind: 'synced' },
      }
    case 'type-hex':
      return { ...state, hexField: { kind: 'draft', text: action.text } }
    case 'commit-hex':
      return commitHex(state)
    case 'revert-hex':
      return {
        ...state,
        hexField: { kind: 'synced' },
        message: `Hex value put back to ${hexOf(state.hsv)}.`,
      }
    case 'pick-swatch':
      return pickSwatch(state, action.id)
    case 'copied':
      return {
        ...state,
        message: `Copied ${hexOf(state.hsv)} to the clipboard.`,
      }
    case 'copy-failed':
      return {
        ...state,
        message:
          'Copy is not available here. Select the hex value and copy it by hand.',
      }
  }
}

/**
 * Picks white or black ink for words and marks drawn on a hex colour: the one that reads better.
 *
 * @param hex - The background, as hex text.
 * @returns `#ffffff` or `#000000`; white for a text that is no colour, which never reaches a screen.
 *
 * @example
 * ```ts
 * inkOn('#f0e442') // => '#000000'
 * ```
 */
export function inkOn(hex: string): '#ffffff' | '#000000' {
  const rgb = parseHex(hex)
  return rgb === null ? '#ffffff' : readableTextOn(rgb)
}

/** One line of the contrast note: white or black text on the colour, the ratio as the note writes it, and the grade. */
interface ContrastRow {
  /** Which text colour the line is about. */
  readonly label: 'White text' | 'Black text'
  /** The text colour, as hex. */
  readonly ink: '#ffffff' | '#000000'
  /** The ratio rounded to one decimal, as a number of the text (`4.1`). */
  readonly ratio: string
  /** What the ratio is good for. */
  readonly grade: ContrastGrade
}

/**
 * Works out the two lines of the contrast note for a colour: how white text and how black text read on it.
 *
 * The note under the picker calls it on every render, so that it follows every move of the thumbs.
 *
 * @param hex - The colour the text is on, as hex text.
 * @returns The line for white text and the line for black text.
 *
 * @example
 * ```ts
 * contrastRows('#2f7ed8').map((row) => `${row.label} ${row.ratio} ${row.grade}`) // => ['White text 4.1 Large text only', 'Black text 5.1 Passes AA']
 * ```
 */
export function contrastRows(hex: string): ContrastRow[] {
  const background = parseHex(hex) ?? FIRST_RGB
  return CONTRAST_INKS.map((line) => {
    const ratio = contrastRatio(background, line.rgb)
    return {
      label: line.label,
      ink: line.ink,
      ratio: ratio.toFixed(1),
      grade: gradeOf(ratio),
    }
  })
}

/**
 * Applies a press on a swatch: the colour becomes the swatch's, and the sentence names it.
 *
 * @param state - The state before.
 * @param id - The id of the swatch pressed.
 * @returns The state after; the same state for an id that is no swatch.
 *
 * @example
 * ```ts
 * hexOf(pickSwatch(initialPickerState(), 'amber').hsv) // => '#e69f00'
 * ```
 */
function pickSwatch(state: PickerState, id: string): PickerState {
  const swatch = SWATCHES.find((candidate) => candidate.id === id)
  const rgb = swatch === undefined ? null : parseHex(swatch.hex)
  // An id the row does not hold changes nothing
  if (swatch === undefined || rgb === null) {
    return state
  }
  return {
    hsv: rgbToHsv(rgb, state.hsv.hue),
    hexField: { kind: 'synced' },
    message: `Picked ${swatch.name}, ${swatch.hex}.`,
  }
}
