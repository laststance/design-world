import { OPTIONAL_PURPOSE_IDS } from './consent-model.ts'
import type { OptionalPurposeId, Selection } from './consent-model.ts'

/** The part of the browser's storage the notice uses: reading and writing one key. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Reads one switch of a stored answer.
 *
 * @param stored - The parsed text of the stored answer.
 * @param id - The purpose whose switch to read.
 * @returns The switch, or `undefined` when the text holds no true or false for it.
 */
function switchOf(stored: object, id: OptionalPurposeId): boolean | undefined {
  const value: unknown = Reflect.get(stored, id)
  return typeof value === 'boolean' ? value : undefined
}

/**
 * Turns the text a tab holds into an answer, or into nothing when the text is not an answer. What a page finds in
 * storage is outside its control, so a missing, damaged or foreign value counts as no answer, and the notice asks.
 *
 * {@link readStoredSelection} calls it for the one key of the specimen.
 *
 * @param text - The stored text, or `null` when the key holds none.
 * @returns The answer, or `null` when the text is no answer.
 *
 * @example
 * ```ts
 * parseStoredSelection('{"preferences":false,"analytics":true,"marketing":false}')
 * // => { preferences: false, analytics: true, marketing: false }
 * parseStoredSelection('accepted') // => null
 * ```
 */
export function parseStoredSelection(text: string | null): Selection | null {
  // A key with nothing in it holds no answer
  if (text === null) {
    return null
  }
  let parsed: unknown = null
  try {
    parsed = JSON.parse(text)
  } catch {
    // Text that is no JSON is no answer
    return null
  }
  // Only an object can hold the three switches
  if (typeof parsed !== 'object' || parsed === null) {
    return null
  }
  const [preferences, analytics, marketing] = OPTIONAL_PURPOSE_IDS.map((id) =>
    switchOf(parsed, id),
  )
  // Every purpose needs its own true or false
  if (
    preferences === undefined ||
    analytics === undefined ||
    marketing === undefined
  ) {
    return null
  }
  return { preferences, analytics, marketing }
}

/**
 * Finds the browser's tab storage, or nothing where a browser refuses it (a frame with storage blocked throws on
 * the first touch).
 *
 * The consent hook asks for it once, when the specimen mounts.
 *
 * @returns The tab's storage, or `null` when the browser gives none.
 *
 * @example
 * ```ts
 * sessionStorageOrNull()?.getItem('dw-cookie-consent') // => null before any answer
 * ```
 */
export function sessionStorageOrNull(): StorageLike | null {
  try {
    return window.sessionStorage
  } catch {
    // A browser that blocks storage throws a security error: the notice then keeps its answer for the page only
    return null
  }
}

/**
 * Reads the answer a tab holds under one key.
 *
 * @param storage - The tab's storage, or `null` where there is none.
 * @param key - The key of the variant.
 * @returns The answer, or `null` when the tab holds none.
 *
 * @example
 * ```ts
 * readStoredSelection(null, 'dw-cookie-consent') // => null
 * ```
 */
export function readStoredSelection(
  storage: StorageLike | null,
  key: string,
): Selection | null {
  return parseStoredSelection(storage?.getItem(key) ?? null)
}

/**
 * Keeps an answer in the tab, so that a reload finds it and the notice does not ask twice. A storage that refuses the
 * write leaves the answer for the page only.
 *
 * The consent hook calls it whenever the reader's answer changes.
 *
 * @param storage - The tab's storage, or `null` where there is none.
 * @param key - The key of the variant.
 * @param selection - The answer to keep.
 *
 * @example
 * ```ts
 * writeStoredSelection(window.sessionStorage, 'dw-cookie-consent', { preferences: false, analytics: false, marketing: false })
 * ```
 */
export function writeStoredSelection(
  storage: StorageLike | null,
  key: string,
  selection: Selection,
): void {
  try {
    storage?.setItem(key, JSON.stringify(selection))
  } catch {
    // A full or blocked storage keeps nothing: the answer lasts until the page is closed
  }
}
