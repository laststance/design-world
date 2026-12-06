import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * What the document of a specimen (`specimens/SpecimenDocument.astro`) sets for every specimen (`DESIGN.md`,
 * "Specimens: feedback, motion and states"): how its type is drawn, and that a specimen drawn as the stage frames it
 * starts at its sample. The document is one file, so a test of the type needs few pages; the head of a static specimen
 * is its own markup, so that test opens every specimen page.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** A static and a React specimen: the document sets the type of both. */
const TYPE_PAGES = [
  '/specimens/abbreviation--first-use',
  '/specimens/button--states',
] as const

/**
 * Reads how the document sets its type: the smoothing of the letters, and how the lines of a heading and of a block of
 * words break. A specimen's document is no part of the site's frame, so it sets them itself.
 *
 * It runs in the page.
 *
 * @returns One line for each part of the type that is not set as the rule says.
 *
 * @example
 * ```ts
 * await page.evaluate(typeRendering) // => ['h2 breaks its lines by wrap, not balance']
 * ```
 */
function typeRendering(): string[] {
  const found: string[] = []
  const smoothing = getComputedStyle(document.body).getPropertyValue(
    '-webkit-font-smoothing',
  )
  // The letters are drawn in grey, as on the site
  if (smoothing !== 'antialiased') {
    found.push(`the letters are smoothed by ${smoothing || 'nothing'}`)
  }
  const wraps: readonly [string, string][] = [
    ['h1, h2, h3', 'balance'],
    ['p, li, dd, figcaption, blockquote, td', 'pretty'],
  ]
  // Each kind of element: the first one of the page that is drawn tells how the document breaks its lines
  for (const [selector, wanted] of wraps) {
    const element = [...document.body.querySelectorAll(selector)].find((each) =>
      each.checkVisibility(),
    )
    // A page with none of the kind has nothing to judge
    if (element === undefined) {
      continue
    }
    const wrap = getComputedStyle(element).getPropertyValue('text-wrap-style')
    // A heading is balanced, a block of words is set with pretty
    if (wrap !== wanted) {
      found.push(
        `${element.localName} breaks its lines by ${wrap}, not ${wanted}`,
      )
    }
  }
  return found
}

/**
 * Lists the parts of a static specimen's head that are drawn: its title and the paragraph under it. A page drawn as
 * the stage frames it has none; the page opened on its own has both.
 *
 * It runs in the page.
 *
 * @returns The head's parts that are drawn: `h1`, `lead`.
 *
 * @example
 * ```ts
 * await page.evaluate(headParts) // => ['h1', 'lead']
 * ```
 */
function headParts(): string[] {
  const root = document.querySelector('.static-specimen .sp')
  // A React specimen has no head of this kind
  if (root === null) {
    return []
  }
  const parts: [string, string][] = [
    ['h1', ':scope > h1'],
    ['lead', ':scope > .lead'],
  ]
  return parts
    .filter(([, selector]) => {
      const part = root.querySelector(selector)
      return part !== null && part.checkVisibility()
    })
    .map(([name]) => name)
}

/**
 * Opens a specimen page and waits until its specimen runs: a rule read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 *
 * @example
 * ```ts
 * await openSpecimen(page, '/specimens/button--states')
 * ```
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
}

test(
  'the document draws the letters in grey and breaks a heading in balance and a block of words with pretty, on a static and on a React specimen',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const found: string[] = []

    // Act
    for (const address of TYPE_PAGES) {
      await openSpecimen(page, address)
      found.push(
        ...(await page.evaluate(typeRendering)).map(
          (line) => `${address}: ${line}`,
        ),
      )
    }

    // Assert
    expect(found).toEqual([])
  },
)

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `a static specimen drawn as the stage frames it starts at its sample, and the page opened on its own keeps its title (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        const alone = await page.evaluate(headParts)
        await openSpecimen(page, `${address}?framed=1`)
        const framed = await page.evaluate(headParts)
        // A page of its own that has a head has the whole of it
        if (alone.length > 0 && alone.length !== 2) {
          found.push(`${address} alone draws only ${alone.join(' and ')}`)
        }
        // The framed page has none of it
        if (framed.length > 0) {
          found.push(`${address} framed still draws ${framed.join(' and ')}`)
        }
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      expect(found).toEqual([])
    },
  )
}

test(
  'the type scan names letters with no smoothing and a heading and a paragraph that break their lines by wrap, and passes a page that sets them as the document does',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
      <style>
        body { -webkit-font-smoothing: antialiased; }
        :where(h1, h2, h3) { text-wrap: balance; }
        :where(p) { text-wrap: pretty; }
      </style>
      <h2>Right</h2><p>Right too</p>
    `)
    const right = await page.evaluate(typeRendering)
    await page.setContent('<h2>Wrong</h2><p>Wrong too</p>')

    // Act
    const wrong = await page.evaluate(typeRendering)

    // Assert
    expect(right).toEqual([])
    expect(wrong).toEqual([
      'the letters are smoothed by auto',
      'h2 breaks its lines by wrap, not balance',
      'p breaks its lines by wrap, not pretty',
    ])
  },
)

test(
  'the head scan names a title and a lead that are drawn and passes a page whose head the framed rule hides',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const markup = `
      <div class="static-specimen"><main class="sp"><h1>Title</h1><p class="lead">Lead</p><p>Sample</p></main></div>`
    await page.setContent(markup)
    const shown = await page.evaluate(headParts)
    await page.setContent(
      `<style>.static-specimen .sp > :is(h1, .lead) { display: none; }</style>${markup}`,
    )

    // Act
    const hidden = await page.evaluate(headParts)

    // Assert
    expect(shown).toEqual(['h1', 'lead'])
    expect(hidden).toEqual([])
  },
)
