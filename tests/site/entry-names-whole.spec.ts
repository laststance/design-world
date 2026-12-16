import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * The names an entry page hands a reader stand whole on a phone (#1089): a design system's name in "In design systems"
 * moves to the next line whole and keeps its arrow beside it, and a source's title that is one long name of code
 * breaks only after one of its own marks. "UnderlinePanels" stood "UnderlinePane" over "ls" at 390px on the Tabs entry,
 * and the Ornament entry's API name "conte" over "ntAlignment" (`DESIGN.md`, "Type").
 */

/** The phone widths a name is read at: the stage's window and the phone's own. */
const PHONE_WIDTHS_PX = [342, 390] as const

/** The page whose Read title is one long name of code. */
const ORNAMENT_ENTRY = '/atlas/components/ornament'

/** That title, with the arrow the page joins to its last word. */
const ORNAMENT_TITLE =
  'ornament(visibility:attachmentAnchor:contentAlignment:ornament:) ↗'

/** How many pages one test reads: few enough that a loaded runner reads a part well inside a test's 30 s. */
const PAGES_PER_PART = 7

/** How far below a letter the next one stands to start a new line: less than a line, more than a letter's rounding. */
const NEW_LINE_PX = 4

/** A mark of a name of code, which may end a line of it. */
const ENDS_IN_A_MARK = /[(:.,]$/u

/** The line boxes of a word of a name: one top for a word on one line. */
interface WordTops {
  /** The word. */
  readonly word: string
  /** The rounded tops of its boxes. */
  readonly tops: readonly number[]
}

/** A name of "In design systems", read in the page. */
interface SystemNameTops {
  /** The name as the system writes it. */
  readonly name: string
  /** Each word of the name, with its line boxes. */
  readonly words: readonly WordTops[]
  /** The tops of the arrow after the name. */
  readonly arrowTops: readonly number[]
}

/** A letter of a title and the top of its line. */
interface Letter {
  /** The rounded top of the letter's box. */
  readonly top: number
  /** The letter. */
  readonly letter: string
}

/**
 * Lists the entry pages of the build that show "In design systems", read from their HTML.
 *
 * @returns The pages' addresses, in the build's order.
 */
function pagesWithSystemNames(): string[] {
  return builtAddresses('.html').filter(
    (address) =>
      address.startsWith('/atlas/') &&
      readFileSync(
        new URL(`../../dist${address}/index.html`, import.meta.url),
        'utf8',
      ).includes('data-entry-system-names'),
  )
}

/**
 * Reads, in the page, the line boxes of every word of each name of "In design systems" and of its arrow.
 *
 * @returns The names, with their words' and their arrows' tops.
 */
function topsOfSystemNames(): SystemNameTops[] {
  const topsOf = (range: Range): number[] =>
    Array.from(range.getClientRects())
      .filter((box) => box.width > 0)
      .map((box) => Math.round(box.top))
  return Array.from(
    document.querySelectorAll('[data-entry-system-names] a'),
    (link) => {
      const name =
        link.firstChild instanceof Text
          ? link.firstChild
          : document.createTextNode('')
      const arrow = document.createRange()
      arrow.selectNodeContents(link.lastElementChild ?? link)
      return {
        name: name.data.trim(),
        words: Array.from(name.data.matchAll(/\S+/gu), (word) => {
          const range = document.createRange()
          range.setStart(name, word.index)
          range.setEnd(name, word.index + word[0].length)
          return { word: word[0], tops: topsOf(range) }
        }),
        arrowTops: topsOf(arrow),
      }
    },
  )
}

/**
 * Names the faults of the names of "In design systems": a word that stands on two lines, and an arrow that stands on a
 * line its name's last word does not.
 *
 * @param names - The names, read by {@link topsOfSystemNames}.
 * @returns One line for each fault.
 */
function systemNameFaults(names: readonly SystemNameTops[]): string[] {
  return names.flatMap(({ name, words, arrowTops }) => [
    ...words
      .filter(({ tops }) => !isOneLine(tops))
      .map(({ word }) => `${name}: "${word}" is cut inside`),
    ...(isOneLine([...arrowTops, ...(words.at(-1)?.tops ?? [])])
      ? []
      : [`${name}: its arrow stands apart from its last word`]),
  ])
}

/**
 * Tells whether boxes stand on one line: their tops lie closer than a line's step, which the rounding of a box that
 * the page's arrival is still moving never reaches.
 *
 * @param tops - The boxes' rounded tops.
 * @returns Whether they stand on one line.
 */
function isOneLine(tops: readonly number[]): boolean {
  return Math.max(...tops) - Math.min(...tops) < NEW_LINE_PX
}

/**
 * Reads, in the page, each letter of the source's title that starts with the given words, with the top of its box.
 *
 * @param start - The start of the title.
 * @returns The title's letters in order, the arrow's last.
 */
function lettersOfTitle(start: string): Letter[] {
  const title =
    Array.from(document.querySelectorAll('.entry-source-title')).find((link) =>
      String(link.textContent).startsWith(start),
    ) ?? document.body
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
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
 * @param letters - The letters, read by {@link lettersOfTitle}.
 * @returns The lines' words, in order.
 */
function linesOf(letters: readonly Letter[]): string[] {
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

/**
 * Opens a page and waits for its faces and for its arrival to end, so that its lines are the lines a reader sees and no
 * block still rises while they are read.
 *
 * @param page - The browser's page.
 * @param address - The page's address.
 */
async function openWithItsFaces(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  await waitForArrivalToEnd(page)
}

/**
 * Reads the lines of the Ornament entry's Read title at each of the given widths of the window.
 *
 * @param page - The browser's page, on the Ornament entry.
 * @param widths - The widths of the window.
 * @returns The title's lines at each width.
 */
async function ornamentLinesAt(
  page: Page,
  widths: readonly number[],
): Promise<string[][]> {
  const linesAtEachWidth: string[][] = []
  // Each width: the window narrows under the page, which lays out again
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    linesAtEachWidth.push(
      linesOf(await page.evaluate(lettersOfTitle, 'ornament(')),
    )
  }
  return linesAtEachWidth
}

test.describe('on a phone', () => {
  // The lines of a name are read in their final place: under reduced motion no block of the page rises on arrival
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })

  // The pages that show the list, a few to a test, so that a slow runner reads each part well inside a test's time
  for (const part of pagesInParts(pagesWithSystemNames(), PAGES_PER_PART)) {
    test(`every name of In design systems stands whole, with its arrow beside its last word, at 342 and 390 px (${part.name})`, async ({
      page,
    }) => {
      // Arrange
      const faults: string[] = []

      // Act
      // Each page, at each phone width
      for (const address of part.addresses) {
        await openWithItsFaces(page, address)
        // The window narrows under the page, which lays out again
        for (const width of PHONE_WIDTHS_PX) {
          await page.setViewportSize({ width, height: 844 })
          faults.push(
            ...systemNameFaults(await page.evaluate(topsOfSystemNames)).map(
              (fault) => `${address} at ${String(width)}px: ${fault}`,
            ),
          )
        }
      }

      // Assert
      expect(faults).toEqual([])
    })
  }

  test('the Tabs entry stands "UnderlinePanels" whole with its arrow at 342 and 390 px, where a phone cut it inside the word', async ({
    page,
  }) => {
    // Arrange
    await openWithItsFaces(page, '/atlas/components/tabs')
    const faults: string[] = []

    // Act
    // Each phone width
    for (const width of PHONE_WIDTHS_PX) {
      await page.setViewportSize({ width, height: 844 })
      faults.push(...systemNameFaults(await page.evaluate(topsOfSystemNames)))
    }

    // Assert
    await expect(
      page.locator('[data-entry-system-names] a', {
        hasText: 'UnderlinePanels',
      }),
    ).toBeVisible()
    expect(faults).toEqual([])
  })

  test("the Ornament entry's API name breaks only after one of its own marks at 342 and 390 px, every word of it whole", async ({
    page,
  }) => {
    // Arrange
    await openWithItsFaces(page, ORNAMENT_ENTRY)

    // Act
    const linesAtEachWidth = await ornamentLinesAt(page, PHONE_WIDTHS_PX)

    // Assert
    // Each width breaks the name, every line but the last ending in a mark of the name
    for (const lines of linesAtEachWidth) {
      expect(lines.length).toBeGreaterThan(1)
      expect(
        lines.slice(0, -1).every((line) => ENDS_IN_A_MARK.test(line)),
      ).toBe(true)
      expect(lines.join('')).toBe(ORNAMENT_TITLE)
    }
  })
})

test("the Ornament entry's API name breaks only after one of its own marks, if at all, at 768 and 1280 px", async ({
  page,
}) => {
  // Arrange
  await openWithItsFaces(page, ORNAMENT_ENTRY)

  // Act
  const linesAtEachWidth = await ornamentLinesAt(page, [768, 1280])

  // Assert
  // Every line but the last ends in a mark of the name, and the lines hold the whole name
  for (const lines of linesAtEachWidth) {
    expect(lines.slice(0, -1).every((line) => ENDS_IN_A_MARK.test(line))).toBe(
      true,
    )
    expect(lines.join('')).toBe(ORNAMENT_TITLE)
  }
})
