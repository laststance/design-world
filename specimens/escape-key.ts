/** The key that closes what is open in a specimen, and leaves a specimen in which nothing is open. */
const ESCAPE_KEY = 'Escape'

/**
 * The code every browser gives a key press that went to an input method. Safari ends the composition before it reports
 * the press that ended it, so `isComposing` is already false there and the code alone tells.
 */
const INPUT_METHOD_KEY_CODE = 229

/** What of a key press tells whose it is. */
interface KeyPress extends Pick<KeyboardEvent, 'key' | 'isComposing'> {
  /** The press's old numeric code, which nothing else replaces for this one question. */
  readonly keyCode: number
}

/**
 * Tells whether a key press is an Escape meant for the page. An Escape that puts away what an input method is
 * composing (Japanese, Chinese, Korean) is the input method's: the reader still writes, and nothing must close.
 *
 * Inline's and Push's panel and the specimen's side of the frame protocol ask it on every key press.
 *
 * @param press - The key press.
 * @returns Whether the page acts on it.
 *
 * @example
 * ```ts
 * isEscapeOfPage(new KeyboardEvent('keydown', { key: 'Escape' })) // => true
 * isEscapeOfPage(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true })) // => false
 * ```
 */
export function isEscapeOfPage(press: KeyPress): boolean {
  return (
    press.key === ESCAPE_KEY &&
    !press.isComposing &&
    press.keyCode !== INPUT_METHOD_KEY_CODE
  )
}
