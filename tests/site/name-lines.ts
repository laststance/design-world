/**
 * The lines a name of an entry page stands on (#1089): the reads that run in the page, and what the tests make of what
 * they read. A design system's name in "In design systems", the system's own and "No equivalent" stand whole, the
 * name's arrow beside its last word; a source's title that is one long name of code breaks after one of its marks.
 * `phone-overflow.spec.ts` reads the list on every page that shows it, and `frame-fit.spec.ts` the Ornament entry's
 * title.
 */

/** How far below a letter the next one stands to start a new line: less than a line, more than a letter's rounding. */
const NEW_LINE_PX = 4

/** The line boxes of a word: one top for a word on one line. */
interface WordTops {
  /** The word. */
  readonly word: string
  /** The rounded tops of its boxes. */
  readonly tops: readonly number[]
}

/** A text of "In design systems" as the page draws it: a system, a name with its arrow, or "No equivalent". */
export interface ListedName {
  /** The text. */
  readonly name: string
  /** Each word of it, with its line boxes. */
  readonly words: readonly WordTops[]
  /** The tops of the arrow after a name; none for a text with no arrow. */
  readonly arrowTops: readonly number[]
}

/** A letter of a title and the top of its line. */
export interface Letter {
  /** The rounded top of the letter's box. */
  readonly top: number
  /** The letter. */
  readonly letter: string
}

/**
 * Reads, in the page, every text of "In design systems": each word's line boxes, and the boxes of a name's arrow. It
 * runs in the page, so it uses nothing outside itself.
 *
 * @returns The texts of the list, in order.
 *
 * @example
 * ```ts
 * await page.evaluate(readSystemList) // => [{ name: 'Primer', words: [{ word: 'Primer', tops: [2261] }], arrowTops: [] }, …]
 * ```
 */
export function readSystemList(): ListedName[] {
  const topsOf = (range: Range): number[] =>
    Array.from(range.getClientRects())
      .filter((box) => box.width > 0)
      .map((box) => Math.round(box.top))
  const wordsOf = (text: Text): WordTops[] =>
    Array.from(text.data.matchAll(/\S+/gu), (word) => {
      const range = document.createRange()
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      return { word: word[0], tops: topsOf(range) }
    })
  const arrowTopsOf = (element: Element): number[] => {
    const arrow = element.querySelector('[aria-hidden="true"]')
    const range = document.createRange()
    range.selectNodeContents(arrow ?? document.createElement('span'))
    return topsOf(range)
  }
  return Array.from(
    document.querySelectorAll('[data-entry-system-names] li > *'),
    (element) => {
      const text =
        element.firstChild instanceof Text
          ? element.firstChild
          : document.createTextNode('')
      return {
        name: text.data.trim(),
        words: wordsOf(text),
        arrowTops: arrowTopsOf(element),
      }
    },
  )
}

/**
 * Tells whether boxes stand on one line: their tops lie closer than a line's step, which no rounding of a box reaches.
 *
 * @param tops - The boxes' rounded tops.
 * @returns Whether they stand on one line.
 *
 * @example
 * ```ts
 * isOneLine([2261, 2262]) // => true
 * isOneLine([2261, 2285]) // => false
 * ```
 */
function isOneLine(tops: readonly number[]): boolean {
  return Math.max(...tops) - Math.min(...tops) < NEW_LINE_PX
}

/**
 * Names the faults of the texts of "In design systems": a word that stands on two lines, and an arrow that stands on
 * another line than the end of its name's last word.
 *
 * @param listed - The texts, read by {@link readSystemList}.
 * @returns One line for each fault.
 *
 * @example
 * ```ts
 * systemListFaults([{ name: 'UnderlinePanels', words: [{ word: 'UnderlinePanels', tops: [10, 34] }], arrowTops: [34] }])
 * // => ['UnderlinePanels: "UnderlinePanels" is cut inside']
 * ```
 */
export function systemListFaults(listed: readonly ListedName[]): string[] {
  return listed.flatMap(({ name, words, arrowTops }) => [
    ...(words.length === 0 ? [`"${name}" holds no word to read`] : []),
    ...words
      .filter(({ tops }) => !isOneLine(tops))
      .map(({ word }) => `${name}: "${word}" is cut inside`),
    ...arrowFaultsOf(name, words, arrowTops),
  ])
}

/**
 * Names an arrow that stands on another line than the end of its name's last word.
 *
 * @param name - The name, which the fault names.
 * @param words - The name's words with their line boxes.
 * @param arrowTops - The arrow's line boxes; none for a text with no arrow.
 * @returns One fault, or none.
 */
function arrowFaultsOf(
  name: string,
  words: readonly WordTops[],
  arrowTops: readonly number[],
): string[] {
  return isOneLine([...arrowTops, ...(words.at(-1)?.tops.slice(-1) ?? [])])
    ? []
    : [`${name}: its arrow stands apart from its last word`]
}

/**
 * Reads, in the page, each letter of the source's title that starts with the given words, with the top of its box. It
 * runs in the page, so it uses nothing outside itself.
 *
 * @param start - The start of the title.
 * @returns The title's letters in order, the arrow's last; none when no title starts so.
 *
 * @example
 * ```ts
 * await page.evaluate(readTitleLetters, 'ornament(') // => [{ top: 3120, letter: 'o' }, …]
 * ```
 */
export function readTitleLetters(start: string): Letter[] {
  const title = Array.from(
    document.querySelectorAll('.entry-source-title'),
  ).find((link) => String(link.textContent).startsWith(start))
  const walker = document.createTreeWalker(
    title ?? document.createElement('a'),
    NodeFilter.SHOW_TEXT,
  )
  const letters: Letter[] = []
  // Each text of the title
  for (
    let node = walker.nextNode();
    node instanceof Text;
    node = walker.nextNode()
  ) {
    // Each letter of it, measured alone
    for (let index = 0; index < node.data.length; index += 1) {
      const range = document.createRange()
      range.setStart(node, index)
      range.setEnd(node, index + 1)
      letters.push({
        top: Math.round(range.getBoundingClientRect().top),
        letter: node.data.charAt(index),
      })
    }
  }
  return letters
}

/**
 * Gathers a title's letters into the lines they stand on.
 *
 * @param letters - The letters, read by {@link readTitleLetters}.
 * @returns The lines' words, in order.
 *
 * @example
 * ```ts
 * linesOf([{ top: 0, letter: 'a' }, { top: 0, letter: ':' }, { top: 24, letter: 'b' }]) // => ['a:', 'b']
 * ```
 */
export function linesOf(letters: readonly Letter[]): string[] {
  const lines: { top: number; text: string }[] = []
  // Each letter joins its line, or starts the next line when it stands a line lower
  for (const { top, letter } of letters) {
    const line = lines.at(-1)
    // A letter on the line of the one before
    if (line !== undefined && top - line.top < NEW_LINE_PX) {
      line.text += letter
    } else {
      lines.push({ top, text: letter })
    }
  }
  return lines.map(({ text }) => text)
}
