import type { Page } from '@playwright/test'

import { runInPage } from './run-in-page.ts'

/**
 * The read of the numbers that change in place and are set in proportional figures (`DESIGN.md`, "Specimens", the rule
 * "A number that changes in place is set in tabular figures"). A count, an angle, "Page 1 of 2" or "Trash (3)" that a
 * press changes moves the words beside it when its digits are of different widths: the tilt's angle line was 148.6px for
 * 1.1 degrees and 168.1px for 4.4, a jump of 19.5px of a centred line.
 *
 * Two reads run in the browser's page. {@link watchNumbers} starts watching the text of the page, and
 * {@link readProportionalNumbers} names each element whose digits changed while the template of its words stayed (a
 * number changing in place, not a sentence swapped for another) and that is not set in tabular figures.
 * {@link watchNumbersIn} and {@link proportionalNumbersIn} send the source of every function to the page and call the read
 * there. A read is a set of small function declarations that use nothing outside themselves but one another.
 */

/** What one element's words were before and after a change of its number. */
interface NumberChange {
  readonly before: string
  readonly after: string
}

/**
 * Gives the table where the page's watch keeps what changed, making it on the first call.
 *
 * @returns The table: an element and the words it had before and after its number changed.
 */
function changesOfPage(): Map<Element, NumberChange> {
  const known: unknown = Reflect.get(window, '__numeralChanges')
  // The table that the watch made earlier
  if (known instanceof Map) {
    return known
  }
  const fresh = new Map<Element, NumberChange>()
  Reflect.set(window, '__numeralChanges', fresh)
  return fresh
}

/**
 * Notes a change of an element's words when it is a number changing in place: its digits differ and nothing else does.
 *
 * @param holder - The element whose words changed.
 * @param before - The words it had.
 * @param after - The words it has.
 * @returns Nothing; the page's table holds the change.
 */
function noteChange(
  holder: Element | null,
  before: string,
  after: string,
): void {
  const digitsOf = (words: string): string =>
    (words.match(/\d+/gu) ?? []).join('|')
  const templateOf = (words: string): string =>
    words.replace(/\d+/gu, '#').trim()
  // Only a number that stands in an element, with digits before and after and the same words around them
  if (
    holder !== null &&
    digitsOf(before) !== '' &&
    digitsOf(after) !== '' &&
    digitsOf(before) !== digitsOf(after) &&
    templateOf(before) === templateOf(after)
  ) {
    changesOfPage().set(holder, { before, after })
  }
}

/**
 * Starts watching the page's text: every change of a text node, and every swap of the text of an element, is noted when it
 * is a number changing in place.
 *
 * @returns Nothing; the watch lives as long as the page.
 *
 * @example
 * ```ts
 * await watchNumbersIn(page) // runs this in the page, before the presses
 * ```
 */
export function watchNumbers(): void {
  const watch = new MutationObserver((records) => {
    // Each change the browser reports
    for (const record of records) {
      // A text node that took other digits
      if (record.type === 'characterData') {
        noteChange(
          record.target.parentElement,
          record.oldValue ?? '',
          record.target.textContent ?? '',
        )
        continue
      }
      const removed = Array.from(record.removedNodes)
        .map((node) => node.textContent ?? '')
        .join('')
      const added = Array.from(record.addedNodes)
        .map((node) => node.textContent ?? '')
        .join('')
      // A text that was swapped for another in one element
      if (record.target instanceof Element) {
        noteChange(record.target, removed, added)
      }
    }
  })
  watch.observe(document.body, {
    characterData: true,
    characterDataOldValue: true,
    childList: true,
    subtree: true,
  })
}

/**
 * Tells whether a reader sees an element's words: it is drawn, takes room, and is no line kept for a screen reader.
 *
 * @param element - An element of the page.
 * @returns Whether its words are on the screen.
 */
function isSeen(element: Element): boolean {
  const box = element.getBoundingClientRect()
  return (
    element.isConnected &&
    box.width > 1 &&
    box.height > 1 &&
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  )
}

/**
 * Tells whether an element's digits all have one width: it asks for tabular figures, or it is set in the monospace face.
 *
 * @param element - An element of the page.
 * @returns Whether a change of its digits leaves its width as it was.
 */
function hasOneWidthDigits(element: Element): boolean {
  const style = getComputedStyle(element)
  const firstFace = style.fontFamily.split(',')[0] ?? ''
  return (
    style.fontVariantNumeric.includes('tabular-nums') ||
    /geist mono|monospace/iu.test(firstFace)
  )
}

/**
 * Names an element for a line to read: its tag and its first classes.
 *
 * @param element - The element.
 * @returns For example `p.mt-1.text-sm`.
 */
function nameOfElement(element: Element): string {
  return [element.localName, ...Array.from(element.classList).slice(0, 3)].join(
    '.',
  )
}

/**
 * Names each number that changed in place while the page was watched and is set in proportional figures.
 *
 * @returns One line for each element, none for a page whose changing numbers keep their width.
 *
 * @example
 * ```ts
 * await proportionalNumbersIn(page) // => ['p.mt-1.text-sm "Turned to rotateX 0.0" to "Turned to rotateX 4.4"']
 * ```
 */
export function readProportionalNumbers(): string[] {
  return Array.from(changesOfPage())
    .filter(([element]) => isSeen(element) && !hasOneWidthDigits(element))
    .map(
      ([element, { before, after }]) =>
        `${nameOfElement(element)} "${before.trim().slice(0, 30)}" to "${after.trim().slice(0, 30)}"`,
    )
}

/** Every function that the reads need in the page: {@link watchNumbersIn} and {@link proportionalNumbersIn} send each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  changesOfPage,
  noteChange,
  watchNumbers,
  isSeen,
  hasOneWidthDigits,
  nameOfElement,
  readProportionalNumbers,
]

/**
 * Starts the page's watch of its numbers: call it before the presses.
 *
 * Called by `tests/site/specimen-numerals.spec.ts` once for each specimen page.
 *
 * @param page - The browser's page, with a specimen that has just arrived.
 * @returns Once the watch is on.
 *
 * @example
 * ```ts
 * await watchNumbersIn(page)
 * ```
 */
export async function watchNumbersIn(page: Page): Promise<void> {
  await runInPage<undefined>(page, PAGE_FUNCTIONS, 'watchNumbers')
}

/**
 * Reads the numbers that changed in place since {@link watchNumbersIn} and are set in proportional figures.
 *
 * Called by `tests/site/specimen-numerals.spec.ts` after the presses.
 *
 * @param page - The browser's page, whose controls have been pressed.
 * @returns One line for each element that holds such a number.
 *
 * @example
 * ```ts
 * await proportionalNumbersIn(page) // => []
 * ```
 */
export async function proportionalNumbersIn(page: Page): Promise<string[]> {
  return runInPage<string[]>(page, PAGE_FUNCTIONS, 'readProportionalNumbers')
}
