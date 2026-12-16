import { countWords } from '../../lib/count-words.ts'

/** A colour as hue, saturation and brightness: the three numbers the field and the slider move. */
export interface Hsv {
  /** The hue in degrees, 0 to 360. 360 is the same hue as 0. */
  readonly hue: number
  /** The saturation in percent, 0 to 100: 0 is grey, 100 is the purest. */
  readonly saturation: number
  /** The brightness in percent, 0 to 100: 0 is black. */
  readonly value: number
}

/** A colour as the screen mixes it: red, green and blue light, each 0 to 255. */
interface Rgb {
  readonly red: number
  readonly green: number
  readonly blue: number
}

/** How well a colour reads as the background of text, in the words the page uses. */
export type ContrastGrade = 'Passes AA' | 'Large text only' | 'Fails'

/** The highest hue in degrees, where the slider ends. */
export const HUE_MAX = 360

/** The highest saturation and brightness in percent. */
export const PERCENT_MAX = 100

/** The largest number of one colour channel. */
const CHANNEL_MAX = 255

/** The degrees one sixth of the hue circle spans: the colour wheel is read in six slices. */
const HUE_SLICE = 60

/** The ratio at which text of a normal size passes WCAG's AA level. */
const AA_NORMAL_RATIO = 4.5

/** The ratio at which large text passes WCAG's AA level. */
const AA_LARGE_RATIO = 3

/** The hex digits of a short colour, which each stand for a pair (`#abc` is `#aabbcc`). */
const SHORT_HEX_LENGTH = 3

/** The hex digits of a whole colour. */
const LONG_HEX_LENGTH = 6

/** The base of a hex digit. */
const HEX_BASE = 16

/** The names of the hue slices, for the words a screen reader hears beside the degrees. */
const HUE_NAMES: readonly { readonly from: number; readonly name: string }[] = [
  { from: 345, name: 'red' },
  { from: 290, name: 'pink' },
  { from: 255, name: 'purple' },
  { from: 195, name: 'blue' },
  { from: 165, name: 'cyan' },
  { from: 70, name: 'green' },
  { from: 45, name: 'yellow' },
  { from: 15, name: 'orange' },
  { from: 0, name: 'red' },
]

/**
 * Holds a number between two ends.
 *
 * @param value - The number.
 * @param minimum - The lowest it may be.
 * @param maximum - The highest it may be.
 * @returns The number, or the end it went past.
 *
 * @example
 * ```ts
 * clamp(120, 0, 100) // => 100
 * ```
 */
export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

/**
 * Turns hue, saturation and brightness into the light the screen mixes.
 *
 * @param hsv - The colour as the field and the slider hold it.
 * @returns The colour as red, green and blue, each rounded to a whole number.
 *
 * @example
 * ```ts
 * hsvToRgb({ hue: 0, saturation: 100, value: 100 }) // => { red: 255, green: 0, blue: 0 }
 * ```
 */
export function hsvToRgb(hsv: Hsv): Rgb {
  const saturation = hsv.saturation / PERCENT_MAX
  const value = hsv.value / PERCENT_MAX
  const chroma = value * saturation
  const slice = (hsv.hue % HUE_MAX) / HUE_SLICE
  const second = chroma * (1 - Math.abs((slice % 2) - 1))
  const floor = value - chroma
  // One recipe for each slice of the wheel
  const recipes: readonly (readonly [number, number, number])[] = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second],
  ]
  const [red = 0, green = 0, blue = 0] = recipes[Math.floor(slice)] ?? []
  return {
    red: Math.round((red + floor) * CHANNEL_MAX),
    green: Math.round((green + floor) * CHANNEL_MAX),
    blue: Math.round((blue + floor) * CHANNEL_MAX),
  }
}

/**
 * Turns the light the screen mixes back into hue, saturation and brightness.
 *
 * A grey has no hue of its own, so the hue the reader had stays: typing a grey must not throw the slider to red. The
 * three numbers are not rounded, so that turning a hex into them and back gives the same hex: a rounded pair would show
 * a reader a hex other than the one they typed.
 *
 * @param rgb - The colour as red, green and blue.
 * @param fallbackHue - The hue to keep when the colour has none (a grey, white or black).
 * @returns The colour as hue, saturation and brightness.
 *
 * @example
 * ```ts
 * rgbToHsv({ red: 0, green: 0, blue: 255 }, 0) // => { hue: 240, saturation: 100, value: 100 }
 * ```
 */
export function rgbToHsv(rgb: Rgb, fallbackHue: number): Hsv {
  const red = rgb.red / CHANNEL_MAX
  const green = rgb.green / CHANNEL_MAX
  const blue = rgb.blue / CHANNEL_MAX
  const highest = Math.max(red, green, blue)
  const spread = highest - Math.min(red, green, blue)
  // The hue is the slice of the wheel the strongest channel stands in, and how far into it the others lean
  const slices: readonly number[] = [
    ((green - blue) / spread + 6) % 6,
    (blue - red) / spread + 2,
    (red - green) / spread + 4,
  ]
  const strongest = [red, green, blue].indexOf(highest)
  return {
    hue: spread === 0 ? fallbackHue : (slices[strongest] ?? 0) * HUE_SLICE,
    saturation: (highest === 0 ? 0 : spread / highest) * PERCENT_MAX,
    value: highest * PERCENT_MAX,
  }
}

/**
 * Writes a colour as hex: `#`, then red, green and blue as two lowercase digits each.
 *
 * @param rgb - The colour.
 * @returns The hex text.
 *
 * @example
 * ```ts
 * rgbToHex({ red: 47, green: 126, blue: 216 }) // => '#2f7ed8'
 * ```
 */
export function rgbToHex(rgb: Rgb): string {
  const pair = (channel: number): string =>
    channel.toString(HEX_BASE).padStart(2, '0')
  return `#${pair(rgb.red)}${pair(rgb.green)}${pair(rgb.blue)}`
}

/**
 * Reads what a reader typed as a hex colour: three or six hex digits, with or without the `#`, in either case, with
 * spaces round them allowed.
 *
 * The hex field calls it when its text is committed; a text it cannot read is the field's invalid state.
 *
 * @param text - What was typed.
 * @returns The colour, or `null` when the text is not a hex colour.
 *
 * @example
 * ```ts
 * parseHex(' #E69 ') // => { red: 238, green: 102, blue: 153 }
 * parseHex('#12') // => null
 * ```
 */
export function parseHex(text: string): Rgb | null {
  const digits = text.trim().replace(/^#/u, '')
  // Only three or six digits make a colour, and only hex digits count
  if (
    ![SHORT_HEX_LENGTH, LONG_HEX_LENGTH].includes(digits.length) ||
    !/^[0-9a-f]+$/iu.test(digits)
  ) {
    return null
  }
  // A short colour doubles each digit
  const whole =
    digits.length === SHORT_HEX_LENGTH
      ? [...digits].map((digit) => digit + digit).join('')
      : digits
  return {
    red: parseInt(whole.slice(0, 2), HEX_BASE),
    green: parseInt(whole.slice(2, 4), HEX_BASE),
    blue: parseInt(whole.slice(4, 6), HEX_BASE),
  }
}

/**
 * Works out how bright a colour looks to the eye, as WCAG defines relative luminance.
 *
 * @param rgb - The colour.
 * @returns 0 for black up to 1 for white.
 *
 * @example
 * ```ts
 * luminanceOf({ red: 255, green: 255, blue: 255 }) // => 1
 * ```
 */
function luminanceOf(rgb: Rgb): number {
  const [red = 0, green = 0, blue = 0] = [rgb.red, rgb.green, rgb.blue].map(
    (channel) => {
      const unit = channel / CHANNEL_MAX
      return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
    },
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/**
 * Works out the contrast ratio of two colours, as WCAG defines it: from 1 (the same) to 21 (black on white).
 *
 * @param first - One colour.
 * @param second - The other; the order makes no difference.
 * @returns The ratio, as it comes, not yet rounded.
 *
 * @example
 * ```ts
 * contrastRatio({ red: 0, green: 0, blue: 0 }, { red: 255, green: 255, blue: 255 }) // => 21
 * ```
 */
export function contrastRatio(first: Rgb, second: Rgb): number {
  const [lighter = 0, darker = 0] = [
    luminanceOf(first),
    luminanceOf(second),
  ].sort((left, right) => right - left)
  return (lighter + 0.05) / (darker + 0.05)
}

/** The colour of white text. */
const WHITE: Rgb = { red: CHANNEL_MAX, green: CHANNEL_MAX, blue: CHANNEL_MAX }

/** The colour of black text. */
const BLACK: Rgb = { red: 0, green: 0, blue: 0 }

/**
 * Picks white or black text for a coloured background: the one that reads better on it. The picker's preview and its
 * swatches write their words and marks with it, so that no colour of the field makes a label unreadable.
 *
 * @param background - The colour the text is drawn on.
 * @returns `#ffffff` or `#000000`, whichever has the higher contrast with the background.
 *
 * @example
 * ```ts
 * readableTextOn({ red: 240, green: 228, blue: 66 }) // => '#000000'
 * ```
 */
export function readableTextOn(background: Rgb): '#ffffff' | '#000000' {
  return contrastRatio(background, WHITE) >= contrastRatio(background, BLACK)
    ? '#ffffff'
    : '#000000'
}

/**
 * Grades a contrast ratio for text on a coloured background, in the words the note under the picker uses.
 *
 * @param ratio - The ratio of the colour and the text colour.
 * @returns `Passes AA` from 4.5, `Large text only` from 3, and `Fails` below.
 *
 * @example
 * ```ts
 * gradeOf(3.4) // => 'Large text only'
 * ```
 */
export function gradeOf(ratio: number): ContrastGrade {
  // Rounded as the note shows it, so that the words never disagree with the number beside them
  const shown = Math.round(ratio * 10) / 10
  // Normal text needs the higher ratio
  if (shown >= AA_NORMAL_RATIO) {
    return 'Passes AA'
  }
  return shown >= AA_LARGE_RATIO ? 'Large text only' : 'Fails'
}

/**
 * Names the hue in a word, so that a screen reader hears more than degrees.
 *
 * @param hue - The hue in degrees.
 * @returns The name of the slice of the wheel the hue stands in.
 *
 * @example
 * ```ts
 * hueName(210) // => 'blue'
 * ```
 */
export function hueName(hue: number): string {
  const turned = ((hue % HUE_MAX) + HUE_MAX) % HUE_MAX
  return HUE_NAMES.find((slice) => turned >= slice.from)?.name ?? 'red'
}

/**
 * Writes what the field's thumb is on, for `aria-valuetext`: the two numbers it holds, each with its name.
 *
 * @param hsv - The colour.
 * @returns The words for assistive technology.
 *
 * @example
 * ```ts
 * fieldValueText({ hue: 210, saturation: 45, value: 80 }) // => 'Saturation 45 percent, brightness 80 percent'
 * ```
 */
export function fieldValueText(hsv: Hsv): string {
  return `Saturation ${Math.round(hsv.saturation)} percent, brightness ${Math.round(hsv.value)} percent`
}

/**
 * Writes what the hue slider's thumb is on, for `aria-valuetext`: the degrees and the name of the hue.
 *
 * @param hue - The hue in degrees.
 * @returns The words for assistive technology.
 *
 * @example
 * ```ts
 * hueValueText(210) // => '210 degrees, blue'
 * ```
 */
export function hueValueText(hue: number): string {
  return `${countWords(Math.round(hue), 'degree', 'degrees')}, ${hueName(hue)}`
}

/**
 * Finds how far along a box a pointer is, as shares from 0 to 1, held inside the box so that a drag that leaves it
 * stays on its edge.
 *
 * The field and the hue slider call it on every pointer event of a drag.
 *
 * @param box - The box's left, top, width and height on the screen.
 * @param clientX - The pointer's horizontal place.
 * @param clientY - The pointer's vertical place.
 * @returns How far across and how far down the pointer is.
 *
 * @example
 * ```ts
 * shareOfBox({ left: 10, top: 10, width: 100, height: 50 }, 60, 35) // => { across: 0.5, down: 0.5 }
 * ```
 */
export function shareOfBox(
  box: {
    readonly left: number
    readonly top: number
    readonly width: number
    readonly height: number
  },
  clientX: number,
  clientY: number,
): { readonly across: number; readonly down: number } {
  return {
    across: clamp((clientX - box.left) / box.width, 0, 1),
    down: clamp((clientY - box.top) / box.height, 0, 1),
  }
}
