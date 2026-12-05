/** The faces the specimen document serves, as a font shorthand that `document.fonts.load` takes. */
const SERVED_FACES: readonly string[] = [
  '400 1em "Albert Sans"',
  '500 1em "Albert Sans"',
  '600 1em "Albert Sans"',
  '400 1em "Geist Mono"',
  '500 1em "Geist Mono"',
]

/**
 * Waits until the faces that the specimen document serves are in, so that a box measured after it is measured in the
 * page's own letters and not in the machine's. A face is fetched when text first needs it, which is after the page's
 * first layout, and `document.fonts.ready` answers at once while nothing has asked yet: asking for the faces by name is
 * the one wait that holds.
 *
 * The keyboard specimen calls it before it measures how far to scroll, since the height of the card above the keys
 * changes by a pixel or more when the faces arrive, and a scroll worked out before that left the keys a pixel off
 * on one machine and not on another.
 *
 * @param doc - The document the specimen runs in.
 * @returns A promise that settles once every face has loaded or failed to; it never rejects, and settles at once where
 * the document has no font set to ask (a test's).
 *
 * @example
 * ```ts
 * await whenFacesAreIn(document)
 * ```
 */
export async function whenFacesAreIn(doc: Document): Promise<void> {
  // A document without a font set has no face to wait for
  if (!('fonts' in doc)) {
    return
  }
  await Promise.allSettled(
    SERVED_FACES.map(async (face) => doc.fonts.load(face)),
  )
}
