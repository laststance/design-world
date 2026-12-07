import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'

/** The time a test that opens a part of the specimens' pages allows for each page: its load, its island and its measure. */
const MS_PER_PAGE = 5_000

/** The specimens' pages: bare documents of a fake application, without the site's top bar. */
const SPECIMEN_PAGE = /^\/specimens\//u

/**
 * A family that stands for the machine's own monospace face (the same words as `MACHINE_MONOSPACE` of
 * `specimens/machine-measures.test.ts`, which reads the files' text where this spec reads what a browser draws).
 */
const MACHINE_MONOSPACE =
  /^(?:ui-monospace|monospace|sf ?mono(?:-regular)?|menlo|monaco|consolas|cascadia (?:code|mono)|source code pro|liberation mono|dejavu sans mono|courier(?: new)?)$/iu

/** What the page reports of its text. */
interface FacesOfThePage {
  /** The text drawn in the machine's monospace face: the first words of each element, with the family it computes. */
  readonly machineMonospace: string[]
  /** The text that asks for tabular figures in Albert Sans and gets digits of two widths, with both widths. */
  readonly unevenDigits: string[]
}

/**
 * Reads what a specimen's page draws: for each element that holds text of its own, the first family its text computes;
 * and, for each look of Albert Sans that asks for `tabular-nums`, the width of ten 1s against the width of ten 0s.
 *
 * Runs in the page (`page.evaluate`), so it uses nothing outside itself: its small parts are inside it.
 *
 * @param machineMonospaceSource - The source of {@link MACHINE_MONOSPACE}, which a function in the page cannot import.
 * @returns The lines of the two lists.
 */
function readFacesOfThePage(machineMonospaceSource: string): FacesOfThePage {
  const machineMonospace = new RegExp(machineMonospaceSource, 'iu')
  const found: FacesOfThePage = { machineMonospace: [], unevenDigits: [] }
  const probedLooks = new Set<string>()

  /** The first family a style computes, without quotes. */
  const firstFamilyOf = (style: CSSStyleDeclaration): string =>
    (style.fontFamily.split(',')[0] ?? '')
      .replaceAll('"', '')
      .replaceAll("'", '')
      .trim()

  /** Says whether an element shows its words: it is no script or style, and it is neither removed nor hidden. */
  const isShown = (element: Element): boolean => {
    // An element that holds code and no words
    if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(element.tagName)) {
      return false
    }
    const style = getComputedStyle(element)
    return style.display !== 'none' && style.visibility !== 'hidden'
  }

  /** Every text node of the page, in the order of the document. */
  const textNodes = (): Node[] => {
    const nodes: Node[] = []
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    )
    let node = walker.nextNode()
    // Each text node of the page
    while (node !== null) {
      nodes.push(node)
      node = walker.nextNode()
    }
    return nodes
  }

  /** The text nodes that a reader could see: a word, in an element that is drawn. */
  const drawnTexts = (): { element: Element; text: string }[] =>
    textNodes().flatMap((node) => {
      const element = node.parentElement
      const text = (node.textContent ?? '').trim()
      // A node with no words, or one whose element is not shown, is no text of the reader's
      if (element === null || text === '' || !isShown(element)) {
        return []
      }
      return [{ element, text }]
    })

  /** The width of ten of a digit, set inside an element so that it takes the element's face, weight and features. */
  const widthOfTenInside = (element: Element, digit: string): number => {
    const probe = document.createElement('span')
    probe.style.cssText =
      'position:absolute;visibility:hidden;white-space:nowrap'
    probe.textContent = digit.repeat(10)
    element.append(probe)
    const width = probe.getBoundingClientRect().width
    probe.remove()
    return width
  }

  // Each drawn text: its face, and where it asks for tabular figures its digits
  for (const { element, text } of drawnTexts()) {
    const style = getComputedStyle(element)
    const first = firstFamilyOf(style)
    // A text whose first family is a machine's monospace face
    if (machineMonospace.test(first)) {
      found.machineMonospace.push(
        `"${text.slice(0, 24)}" in <${element.localName}> computes ${style.fontFamily.slice(0, 40)}`,
      )
    }
    const look = `${first}|${style.fontWeight}|${style.fontStyle}`
    const asksForTabularFigures =
      first === 'Albert Sans' &&
      /\d/u.test(text) &&
      style.fontVariantNumeric.includes('tabular-nums')
    // One probe for each look of the face that asks for tabular figures
    if (asksForTabularFigures && !probedLooks.has(look)) {
      probedLooks.add(look)
      const ones = widthOfTenInside(element, '1')
      const zeros = widthOfTenInside(element, '0')
      // Ten digits of one width are as wide as each other, to a hundredth of a pixel
      if (Math.abs(ones - zeros) > 0.05) {
        found.unevenDigits.push(
          `${look}: ten 1s are ${String(ones)}px, ten 0s ${String(zeros)}px ("${text.slice(0, 24)}")`,
        )
      }
    }
  }
  return found
}

/**
 * Opens a specimen's page and waits until it is whole: its island runs, the page says so, and the faces it asks for
 * have loaded (a digit measured in a fallback face would pass for the wrong reason).
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// Every specimen's page, in parts of ten, each a test of its own so that the part that fails names itself. The pages
// come from the build's own files, so a specimen is under the rule from the build that first writes it.
const SPECIMEN_ADDRESSES = withOpenStates(
  builtAddresses('.html').filter((address) => SPECIMEN_PAGE.test(address)),
)

// Each part of ten pages gets a test of its own
for (const part of pagesInParts(SPECIMEN_ADDRESSES)) {
  test(`no text of the specimens ${part.name} is drawn in the machine's monospace face, and the digits of a text that asks for tabular figures in Albert Sans are all one width`, async ({
    page,
  }) => {
    // Arrange
    // The test opens each page of its part once, so the time it has grows with the part
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const machineMonospace: string[] = []
    const unevenDigits: string[] = []

    // Act
    // Each page: the face of its text, and the width of its digits where it asks for tabular figures
    for (const address of part.addresses) {
      await openWhole(page, address)
      const found = await page.evaluate(
        readFacesOfThePage,
        MACHINE_MONOSPACE.source,
      )
      machineMonospace.push(
        ...found.machineMonospace.map((line) => `${address}: ${line}`),
      )
      unevenDigits.push(
        ...found.unevenDigits.map((line) => `${address}: ${line}`),
      )
    }

    // Assert
    expect(machineMonospace).toEqual([])
    expect(unevenDigits).toEqual([])
  })
}

test('a specimen that sets tabular-nums on Albert Sans draws a 1 and a 0 as wide as each other, and the same digits without it keep their own widths', async ({
  page,
  browserName,
}) => {
  // Arrange
  await openWhole(page, '/specimens/code-block--job-log-with-digest')

  // Act
  const widths = await page.evaluate(() => {
    const host = document.querySelector('.st')
    const measure = (digit: string, tabular: boolean): number => {
      // A probe inside the step's status takes its face and its weight
      const probe = document.createElement('span')
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-size:20px;font-variant-numeric:${tabular ? 'tabular-nums' : 'normal'}`
      probe.textContent = digit.repeat(10)
      host?.append(probe)
      const width = probe.getBoundingClientRect().width
      probe.remove()
      return Math.round(width * 100) / 100
    }
    return {
      tabularOnes: measure('1', true),
      tabularZeros: measure('0', true),
      proportionalOnes: measure('1', false),
      proportionalZeros: measure('0', false),
    }
  })

  // Assert
  // Ten digits of the widest digit's advance of the 400 face (655 units of 1000, 13.1px at 20px) are 131 in every engine
  expect({
    tabularOnes: widths.tabularOnes,
    tabularZeros: widths.tabularZeros,
  }).toEqual({ tabularOnes: 131, tabularZeros: 131 })
  // Ten of the face's own advances: a 1 of 306 units (6.12px) and a 0 of 629 (12.58px). Firefox lays each glyph out in
  // whole sixtieths of a pixel (its app unit), so its digit is 367 sixtieths (6.1167px, ten of them 61.17) where the
  // others keep 6.12, and a 0 is 755 sixtieths (12.5833px, ten of them 125.83) where they keep 12.581: one value for each
  // engine, no tolerance in between
  const isFirefox = browserName === 'firefox'
  expect({
    proportionalOnes: widths.proportionalOnes,
    proportionalZeros: widths.proportionalZeros,
  }).toEqual({
    proportionalOnes: isFirefox ? 61.17 : 61.2,
    proportionalZeros: isFirefox ? 125.83 : 125.81,
  })
})
