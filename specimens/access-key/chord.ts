/** A letter key with the information the editor needs from the press. */
interface KeyChord {
  /** The letter, lower case. */
  readonly letter: string
  /** Whether Alt (Option on a Mac) was held. */
  readonly hasModifier: boolean
}

/** The parts of a keyboard event that {@link chordOfEvent} reads. */
type KeyEventParts = Pick<
  KeyboardEvent,
  'code' | 'key' | 'altKey' | 'ctrlKey' | 'metaKey'
>

/** The form of the `code` of a letter key: `KeyA` to `KeyZ`. */
const LETTER_CODE = /^Key([A-Z])$/u

/** The form of a `key` that is one plain letter. */
const PLAIN_LETTER = /^[a-z]$/iu

/**
 * Reads the letter and the Alt of a key press.
 *
 * It reads the physical key (`code`) first, because on a Mac, Option with a letter makes `key` a different character
 * (Option + F gives a function sign), and the editor wants the letter that is printed on the key. A press with Control
 * or Command is left to the browser and the system, whose shortcuts those are.
 *
 * The specimen's key listener calls it for every `keydown` of the page.
 *
 * @param event - The parts of the keyboard event.
 * @returns The chord, or `null` for a key that is not a plain letter or that holds Control or Command.
 *
 * @example
 * ```ts
 * chordOfEvent({ code: 'KeyF', key: 'ƒ', altKey: true, ctrlKey: false, metaKey: false }) // => { letter: 'f', hasModifier: true }
 * chordOfEvent({ code: 'KeyS', key: 's', altKey: false, ctrlKey: true, metaKey: false }) // => null
 * ```
 */
export function chordOfEvent(event: KeyEventParts): KeyChord | null {
  // Control and Command belong to the browser and the system
  if (event.ctrlKey || event.metaKey) {
    return null
  }
  const fromCode = LETTER_CODE.exec(event.code)?.[1]
  // The printed letter of the physical key wins; a layout without a code falls back to the character
  if (fromCode !== undefined) {
    return { letter: fromCode.toLowerCase(), hasModifier: event.altKey }
  }
  return PLAIN_LETTER.test(event.key)
    ? { letter: event.key.toLowerCase(), hasModifier: event.altKey }
    : null
}
