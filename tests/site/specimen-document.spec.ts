import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * What the document of a specimen (`specimens/SpecimenDocument.astro`) sets for every specimen (`DESIGN.md`,
 * "Specimens: feedback, motion and states"): how its type is drawn, that a specimen drawn as the stage frames it starts
 * at its sample, and that inline code stands on the baseline of the words beside it. The document is one file, so a test
 * of the type needs few pages; the head and the code of a static specimen are its own markup, so those tests open every
 * specimen page.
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
 * await page.evaluate(typeRendering) // => ['h2 breaks its lines by auto, not balance']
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
 * Reads a static specimen's head: its title and the lead that follows it, the two that restate what the entry page above
 * the stage says. A title with no lead after it (a chat's name, a file's name) is part of the sample, no head.
 *
 * It runs in the page.
 *
 * @returns `hasHead`: whether the page has a title with a lead directly after it; `drawn`: the parts of it that are
 * drawn (`h1`, `lead`). A page drawn as the stage frames it has none drawn; the page opened on its own has both.
 *
 * @example
 * ```ts
 * await page.evaluate(readHead) // => { hasHead: true, drawn: ['h1', 'lead'] }
 * ```
 */
function readHead(): { hasHead: boolean; drawn: string[] } {
  const title = document.querySelector('.static-specimen .sp > h1')
  const lead = title?.nextElementSibling
  // A React specimen, or a title that no lead follows, has no head of this kind
  if (!title || !lead?.matches('.lead')) {
    return { hasHead: false, drawn: [] }
  }
  const parts: [string, Element][] = [
    ['h1', title],
    ['lead', lead],
  ]
  return {
    hasHead: true,
    drawn: parts
      .filter(([, part]) => part.checkVisibility())
      .map(([name]) => name),
  }
}

/**
 * Finds the inline code, keys and samples of a static specimen that do not stand on the baseline of the words beside
 * them, or that lift their line. A marker with no size is put on the baseline inside the code, at its end, and another
 * right after it: the two stand on one line when the code is on the baseline. A block of code (a sample of lines, a flex
 * item) has no words beside it and is left out.
 *
 * It runs in the page.
 *
 * @returns One line for each code that stands off the baseline by half a pixel or more.
 *
 * @example
 * ```ts
 * await page.evaluate(readCodeOffsets) // => ['code "oklch" stands 3px above the words beside it']
 * ```
 */
function readCodeOffsets(): string[] {
  // Whether the code runs inside a line of words: block code and a code sample of lines have none beside them
  const runsInLine = (code: Element): boolean =>
    ['inline', 'inline-block'].includes(getComputedStyle(code).display) &&
    code.closest('pre') === null &&
    code.checkVisibility()
  // How far the code's baseline stands below the baseline of the words beside it, in px (negative: above)
  const offsetOf = (code: Element): number => {
    const inside = document.createElement('span')
    const beside = document.createElement('span')
    // A box with no size, on the baseline of whatever it stands in
    for (const marker of [inside, beside]) {
      marker.style.cssText =
        'display: inline-block; width: 0; height: 0; vertical-align: baseline'
    }
    code.append(inside)
    code.after(beside)
    const offset =
      inside.getBoundingClientRect().top - beside.getBoundingClientRect().top
    inside.remove()
    beside.remove()
    return offset
  }
  // One line of words for a code that stands off, saying which way
  const lineOf = (code: Element, offset: number): string => {
    const words = (code.textContent ?? '').slice(0, 24)
    const px = String(Math.abs(Math.round(offset * 10) / 10))
    return `${code.localName} "${words}" stands ${px}px ${offset < 0 ? 'above' : 'below'} the words beside it`
  }
  return [...document.querySelectorAll('.static-specimen :is(code, kbd, samp)')]
    .filter(runsInLine)
    .map((code) => ({ code, offset: offsetOf(code) }))
    .filter(({ offset }) => Math.abs(offset) >= 0.5)
    .map(({ code, offset }) => lineOf(code, offset))
}

/**
 * Finds the elements that say they stay on one line (`truncate`, `whitespace-nowrap`, `text-nowrap`) and are not drawn
 * so. A utility of Tailwind is in a layer, and a rule of no layer beats it whatever the rule's specificity: the
 * document's `text-wrap: pretty` on `p`, `li`, `dd`, `figcaption`, `blockquote` and `td` also set the mode of wrapping
 * to `wrap`, and a status line made to end in an ellipsis wrapped to three lines (`DESIGN.md`, "The document sets the
 * style of wrapping and never the mode").
 *
 * It runs in the page.
 *
 * @returns One line for each element whose computed `white-space` is not `nowrap` although its classes say it is.
 *
 * @example
 * ```ts
 * await page.evaluate(readNoWrapIgnored) // => ['p.truncate draws white-space: normal ("Step 3 of 8 · Which fol")']
 * ```
 */
function readNoWrapIgnored(): string[] {
  const classesOfNoWrap = ['truncate', 'whitespace-nowrap', 'text-nowrap']
  return [...document.body.querySelectorAll('*')]
    .filter((element) =>
      classesOfNoWrap.some((name) => element.classList.contains(name)),
    )
    .map((element) => ({
      element,
      whiteSpace: getComputedStyle(element).whiteSpace,
    }))
    .filter(({ whiteSpace }) => whiteSpace !== 'nowrap')
    .map(
      ({ element, whiteSpace }) =>
        `${element.localName}.${[...element.classList].join('.')} draws white-space: ${whiteSpace} ("${(element.textContent ?? '').trim().slice(0, 24)}")`,
    )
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
    `a static specimen drawn as the stage frames it starts at its sample, and the page opened on its own keeps its title and lead (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        const alone = await page.evaluate(readHead)
        await openSpecimen(page, `${address}?framed=1`)
        const framed = await page.evaluate(readHead)
        // A page of its own that has a head draws the whole of it
        if (alone.hasHead && alone.drawn.length !== 2) {
          found.push(`${address} alone draws only ${alone.drawn.join(' and ')}`)
        }
        // The framed page draws none of it
        if (framed.drawn.length > 0) {
          found.push(
            `${address} framed still draws ${framed.drawn.join(' and ')}`,
          )
        }
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      expect(found).toEqual([])
    },
  )

  test(
    `inline code in a static specimen stands on the baseline of the words beside it (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        found.push(
          ...(await page.evaluate(readCodeOffsets)).map(
            (line) => `${address}: ${line}`,
          ),
        )
      }

      // Assert
      expect(found).toEqual([])
    },
  )

  test(
    `an element that says truncate, whitespace-nowrap or text-nowrap is drawn on one line in the document of every specimen (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        found.push(
          ...(await page.evaluate(readNoWrapIgnored)).map(
            (line) => `${address}: ${line}`,
          ),
        )
      }

      // Assert
      expect(found).toEqual([])
    },
  )
}

test(
  'a title that stands alone is part of the sample and stays when the stage frames the page, while a title with a lead is left to the entry page',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    // A file's name that no lead follows, and an entry's title with the lead that restates it
    await openSpecimen(
      page,
      '/specimens/diff-viewer--unified-diff-gutters?framed=1',
    )
    const lone = await page.evaluate(() =>
      document.querySelector('.static-specimen .sp > h1')?.checkVisibility(),
    )
    await openSpecimen(page, '/specimens/abbreviation--first-use')

    // Act
    const alone = await page.evaluate(readHead)
    await openSpecimen(page, '/specimens/abbreviation--first-use?framed=1')
    const framed = await page.evaluate(readHead)

    // Assert
    expect(lone).toBe(true)
    expect(alone).toEqual({ hasHead: true, drawn: ['h1', 'lead'] })
    expect(framed).toEqual({ hasHead: true, drawn: [] })
  },
)

test(
  "the type scan names letters with no smoothing and a heading and a paragraph that break their lines by the browser's default, and passes a page that sets them as the document does",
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
      'h2 breaks its lines by auto, not balance',
      'p breaks its lines by auto, not pretty',
    ])
  },
)

test(
  'the head scan names a title and a lead that are drawn, ignores a title with no lead, and passes a page whose head the framed rule hides',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const markup = `
      <div class="static-specimen"><main class="sp"><h1>Title</h1><p class="lead">Lead</p><p>Sample</p></main></div>`
    await page.setContent(markup)
    const shown = await page.evaluate(readHead)
    await page.setContent(
      `<style>.static-specimen .sp > h1:has(+ .lead), .static-specimen .sp > h1 + .lead { display: none; }</style>${markup}`,
    )
    const hidden = await page.evaluate(readHead)
    await page.setContent(
      '<div class="static-specimen"><main class="sp"><h1>retry-delay.ts</h1><p>Sample</p></main></div>',
    )

    // Act
    const lone = await page.evaluate(readHead)

    // Assert
    expect(shown).toEqual({ hasHead: true, drawn: ['h1', 'lead'] })
    expect(hidden).toEqual({ hasHead: true, drawn: [] })
    expect(lone).toEqual({ hasHead: false, drawn: [] })
  },
)

test(
  'the code scan names code that stands above the words beside it and passes code on the baseline',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const markup = (verticalAlign: string): string => `
      <style>
        .static-specimen { font: 16px/1.5 sans-serif; }
        .static-specimen code { font: 13px/1.5 monospace; vertical-align: ${verticalAlign}; }
      </style>
      <div class="static-specimen"><p>The property <code>reading-flow</code> sets the order.</p></div>`
    await page.setContent(markup('baseline'))
    const onBaseline = await page.evaluate(readCodeOffsets)
    await page.setContent(markup('top'))

    // Act
    const raised = await page.evaluate(readCodeOffsets)

    // Assert
    expect(onBaseline).toEqual([])
    expect(raised).toHaveLength(1)
    expect(raised[0]).toContain('code "reading-flow" stands')
    expect(raised[0]).toContain('above the words beside it')
  },
)

test(
  'the no-wrap scan names a truncate and a whitespace-nowrap that a rule of no layer beats, and passes the same page when the rule writes the style of wrapping alone',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    // Tailwind's utilities stand in a layer; the document's rule for text stands in none
    const markup = (rule: string): string => `
      <style>
        @layer utilities {
          .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .whitespace-nowrap { white-space: nowrap; }
        }
        :where(p, li, dd, figcaption, blockquote, td) { ${rule} }
      </style>
      <p class="truncate">Step 3 of 8</p>
      <ul><li class="whitespace-nowrap">16.90 to 1</li></ul>
      <p>Plain words</p>`
    await page.setContent(markup('text-wrap-style: pretty;'))
    const right = await page.evaluate(readNoWrapIgnored)
    await page.setContent(markup('text-wrap: pretty;'))

    // Act
    const wrong = await page.evaluate(readNoWrapIgnored)

    // Assert
    expect(right).toEqual([])
    expect(wrong).toEqual([
      'p.truncate draws white-space: normal ("Step 3 of 8")',
      'li.whitespace-nowrap draws white-space: normal ("16.90 to 1")',
    ])
  },
)
