import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'

/**
 * What the document of a specimen (`specimens/SpecimenDocument.astro`) sets for every specimen (`DESIGN.md`,
 * "Specimens: feedback, motion and states"): how its type is drawn, that a specimen drawn as the stage frames it starts
 * at its sample, and that inline code stands on the baseline of the words beside it. The document is one file, so a test
 * of the type needs few pages; the head and the code of a static specimen are its own markup, so those tests open every
 * specimen page.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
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
    // The words stay on one line while the markers are measured: a marker is a break opportunity, and a code that ends its line would
    // leave the second marker on the next line and read a whole line as an offset
    const parent = code.parentElement ?? document.body
    const whiteSpace = parent.style.whiteSpace
    parent.style.whiteSpace = 'nowrap'
    code.append(inside)
    code.after(beside)
    const offset =
      inside.getBoundingClientRect().top - beside.getBoundingClientRect().top
    inside.remove()
    beside.remove()
    parent.style.whiteSpace = whiteSpace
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
 * The addresses of the specimen pages that still hold a box on the baseline of a line of words ({@link readMachineBoxes},
 * `chip`). Each stands in a line of words in the page's own way and the runner measures it as the Mac does today; the
 * list only shrinks: a page that no longer shows the cause fails the test below until it is taken off.
 */

const BASELINE_BOXES_LEFT: ReadonlySet<string> = new Set([
  '/specimens/alpha-channel--states',
  '/specimens/anti-design--page',
  '/specimens/ascender--lines',
  '/specimens/baseline--alignment',
  '/specimens/bento-grid--mini-ui-tiles',
  '/specimens/blend-mode--states',
  '/specimens/bypassing-pattern--same-opening-lines',
  '/specimens/cap-height--edge',
  '/specimens/color-coding--week',
  '/specimens/color-interpolation--states',
  '/specimens/conic-gradient--sweeps',
  '/specimens/contrast-ratio--states',
  '/specimens/css-box-model--states',
  '/specimens/dark-patterns--states',
  '/specimens/dashboard--morning-delta',
  '/specimens/design-tokens--sets',
  '/specimens/diff-viewer--unified-diff-gutters',
  '/specimens/fixed-positioning--viewport',
  '/specimens/focus-order--states',
  '/specimens/hanging-punctuation--edges',
  '/specimens/hex-color-code--states',
  '/specimens/holy-grail-layout--docs-three-column',
  '/specimens/icon-button--looks-and-states',
  '/specimens/keyboard-accessibility--states',
  '/specimens/line-clamp--lines',
  '/specimens/live-activity--agent-working-pill',
  '/specimens/navigation-bar--states',
  '/specimens/neutral-colors--states',
  '/specimens/opacity--glow-behind-transparent-shell',
  '/specimens/opacity--states',
  '/specimens/pop-up-button--sort-key-direction',
  '/specimens/reading-flow--grid-rows',
  '/specimens/reading-order--states',
  '/specimens/reading-progress--level-up',
  '/specimens/rich-text-editor--trip-note',
  '/specimens/select--states',
  '/specimens/settings--disclosure',
  '/specimens/settings--list-and-detail',
  '/specimens/settings--section-menu',
  '/specimens/settings--sticky-headings',
  '/specimens/settings--tabs',
  '/specimens/text-box-trim--edges',
  '/specimens/three-d-tilt--keepsake-card-tilt',
  '/specimens/timeline--release-notes-by-kind',
  '/specimens/toggletip--tap-term-arrow',
  '/specimens/web-brutalism--page',
  '/specimens/widow--columns',
  '/specimens/word-break--breaking',
  '/specimens/word-spacing--gaps',
])

/**
 * The addresses of the specimen pages that still hold a row aligned on its baseline whose items differ in size, face or
 * line height ({@link readMachineBoxes}, `baselineRow`). Same rule as {@link BASELINE_BOXES_LEFT}: the list only shrinks.
 */

const BASELINE_ROWS_LEFT: ReadonlySet<string> = new Set([
  '/specimens/baseline--alignment',
  '/specimens/card-grid--catalogue-with-category-rail',
  '/specimens/confirmation-page--order-confirmation-with-share',
  '/specimens/drawer--inline',
  '/specimens/drawer--overlay',
  '/specimens/drawer--push',
  '/specimens/elevation--scale-with-uses',
  '/specimens/hex-color-code--states',
  '/specimens/modal--confirm',
  '/specimens/required-field-indicator--required-word-after-label',
  '/specimens/the-three-dots--overflow-menu',
])

/** What {@link readLineSharers} reads of a box that shares a line with words or with another inline box. */
interface LineFact {
  /** The box's tag and its first classes. */
  readonly name: string
  readonly localName: string
  readonly display: string
  readonly verticalAlign: string
  /** The box's own line height and its parent's, in px. */
  readonly lineHeight: number
  readonly parentLineHeight: number
  /** Whether the box stands in a `pre`. */
  readonly isInPre: boolean
  readonly height: number
}

/** What {@link readBaselineRows} reads of a row aligned on its baseline. */
interface RowFact {
  readonly name: string
  /** How many kinds of item the row has, by size, face and line height. */
  readonly kinds: number
  readonly items: number
}

/** What {@link machineBoxesOf} judges one page to hold, one line for each element. */
interface MachineBoxes {
  /** An inline `code` in a line of words whose line height is its line's or more. */
  readonly code: string[]
  /** An inline-block, inline-flex or inline-grid box in a line of words that stands on the words' baseline. */
  readonly chip: string[]
  /** A row aligned on its baseline whose items differ in size, face or line height. */
  readonly baselineRow: string[]
}

/**
 * Reads every drawn box that shares a line with words or with another inline box, with what the judgement of
 * {@link machineBoxesOf} needs: its display, vertical alignment, line height and its parent's.
 *
 * It runs in the page.
 *
 * @returns One fact for each such box.
 *
 * @example
 * ```ts
 * await page.evaluate(readLineSharers) // => [{ name: 'code', display: 'inline', lineHeight: 16.9, parentLineHeight: 16.9, … }]
 * ```
 */
function readLineSharers(): LineFact[] {
  const inlineDisplays = [
    'inline',
    'inline-block',
    'inline-flex',
    'inline-grid',
  ]
  const lineHeightOf = (element: Element): number => {
    const style = getComputedStyle(element)
    const lineHeight = Number.parseFloat(style.lineHeight)
    return Number.isNaN(lineHeight)
      ? Number.parseFloat(style.fontSize) * 1.2
      : lineHeight
  }
  // Whether a neighbour of the box stands in the same line: words, or another inline box
  const isInLineWith = (neighbour: Node, element: Element): boolean =>
    neighbour !== element &&
    ((neighbour instanceof Text && neighbour.textContent.trim() !== '') ||
      (neighbour instanceof Element &&
        neighbour.checkVisibility() &&
        inlineDisplays.includes(getComputedStyle(neighbour).display)))
  const sharesLine = (element: Element, parent: Element): boolean =>
    ['block', 'list-item', 'table-cell', 'flow-root'].includes(
      getComputedStyle(parent).display,
    ) &&
    Array.from(parent.childNodes).some((node) => isInLineWith(node, element))
  const nameOf = (element: Element): string =>
    `${element.localName}${(element.getAttribute('class') ?? '').trim() === '' ? '' : `.${(element.getAttribute('class') ?? '').trim().split(/\s+/u).slice(0, 3).join('.')}`}`
  return Array.from(document.body.querySelectorAll('*')).flatMap((element) => {
    const parent = element.parentElement
    // A box that is not drawn, or has no parent, has no place to measure
    if (
      parent === null ||
      !element.checkVisibility() ||
      !sharesLine(element, parent)
    ) {
      return []
    }
    const style = getComputedStyle(element)
    return [
      {
        name: nameOf(element),
        localName: element.localName,
        display: style.display,
        verticalAlign: style.verticalAlign,
        lineHeight: lineHeightOf(element),
        parentLineHeight: lineHeightOf(parent),
        isInPre: element.closest('pre') !== null,
        height: element.getBoundingClientRect().height,
      },
    ]
  })
}

/**
 * Reads every row aligned on its baseline that has more than one drawn item, with how many kinds of item it holds by
 * size, face and line height.
 *
 * It runs in the page.
 *
 * @returns One fact for each such row.
 *
 * @example
 * ```ts
 * await page.evaluate(readBaselineRows) // => [{ name: 'div.flex', kinds: 2, items: 2 }]
 * ```
 */
function readBaselineRows(): RowFact[] {
  return Array.from(document.body.querySelectorAll('*')).flatMap((row) => {
    const style = getComputedStyle(row)
    const items = Array.from(row.children).filter((child) =>
      child.checkVisibility(),
    )
    // A row is a flex or grid box that aligns its items on their baseline
    if (
      !(style.display.includes('flex') || style.display.includes('grid')) ||
      !style.alignItems.includes('baseline') ||
      items.length < 2
    ) {
      return []
    }
    const kinds = new Set(
      items.map((item) => {
        const itemStyle = getComputedStyle(item)
        return `${itemStyle.fontSize}|${itemStyle.fontFamily}|${itemStyle.lineHeight}`
      }),
    )
    return [{ name: row.localName, kinds: kinds.size, items: items.length }]
  })
}

/**
 * Judges the boxes of a page: the three kinds whose place or height the runner measures its own way (the Mac and the
 * runner round a face's ascent and descent differently, so a box set by the words' baseline, or a box as tall as its line
 * next to another face, differs by a pixel between them; `DESIGN.md`, "Specimens"). It needs no runner: the facts are the
 * computed styles of any machine.
 *
 * @param lines - The facts of {@link readLineSharers}.
 * @param rows - The facts of {@link readBaselineRows}.
 * @returns The elements of each kind, by their tag and class.
 *
 * @example
 * ```ts
 * machineBoxesOf(await page.evaluate(readLineSharers), await page.evaluate(readBaselineRows)) // => { code: [], chip: ['span.tag'], baselineRow: [] }
 * ```
 */
function machineBoxesOf(
  lines: readonly LineFact[],
  rows: readonly RowFact[],
): MachineBoxes {
  const atomicDisplays = ['inline-block', 'inline-flex', 'inline-grid']
  const isAtTheTop = (fact: LineFact): boolean =>
    ['top', 'bottom', 'text-top', 'text-bottom'].includes(fact.verticalAlign)
  return {
    // A code whose line height is its line's: the document gives every code one under it
    code: lines
      .filter(
        (fact) =>
          fact.localName === 'code' &&
          !fact.isInPre &&
          fact.display === 'inline' &&
          fact.lineHeight >= fact.parentLineHeight - 0.01,
      )
      .map((fact) => fact.name),
    // A box on the words' baseline
    chip: lines
      .filter(
        (fact) =>
          atomicDisplays.includes(fact.display) &&
          !isAtTheTop(fact) &&
          fact.height > 0,
      )
      .map((fact) => fact.name),
    // A row on its baseline whose items differ
    baselineRow: rows.filter((row) => row.kinds > 1).map((row) => row.name),
  }
}

/**
 * Reads a page for the three kinds of box of {@link machineBoxesOf}.
 *
 * @param page - The page, with a specimen open.
 * @returns What the page holds.
 */
async function readMachineBoxes(page: Page): Promise<MachineBoxes> {
  return machineBoxesOf(
    await page.evaluate(readLineSharers),
    await page.evaluate(readBaselineRows),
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

  test(
    `no code in a line of words has its line's height, and no box stands on the baseline of a line of words or of a row of different sizes, except on the pages listed (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        const boxes = await readMachineBoxes(page)
        // A code whose line height is its line's: the document gives every code one under it
        if (boxes.code.length > 0) {
          found.push(`${address}: code in a line of words: ${boxes.code[0]}`)
        }
        // A box on the baseline: only the pages that are listed may hold one, and each listed page must
        if (boxes.chip.length > 0 !== BASELINE_BOXES_LEFT.has(address)) {
          found.push(
            `${address}: ${boxes.chip.length > 0 ? `a box on the baseline (${boxes.chip[0] ?? ''}) and not listed` : 'listed in BASELINE_BOXES_LEFT and no longer holds one'}`,
          )
        }
        // A row on its baseline: the same
        if (boxes.baselineRow.length > 0 !== BASELINE_ROWS_LEFT.has(address)) {
          found.push(
            `${address}: ${boxes.baselineRow.length > 0 ? `a row on the baseline (${boxes.baselineRow[0] ?? ''}) and not listed` : 'listed in BASELINE_ROWS_LEFT and no longer holds one'}`,
          )
        }
      }

      // Assert
      expect(found).toEqual([])
    },
  )
}

test(
  "the machine-box scan names a code with its line's height, a chip on the baseline and a row on its baseline of different sizes, and passes a code under its line, a chip at the top and a row in the middle",
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const markup = (code: string, chip: string, row: string): string => `
      <style>
        p { font: 16px/24px sans-serif; }
        code { font: 13px/${code} monospace; }
        .chip { display: inline-block; vertical-align: ${chip}; padding: 0 8px; }
        .row { display: flex; align-items: ${row}; }
      </style>
      <p>Words <code>mono</code> <span class="chip">chip</span></p>
      <div class="row"><h2 style="font-size: 20px">Title</h2><span style="font-size: 13px">3 cards</span></div>`
    await page.setContent(markup('24px', 'baseline', 'baseline'))
    const wrong = await readMachineBoxes(page)
    await page.setContent(markup('1', 'top', 'center'))

    // Act
    const right = await readMachineBoxes(page)

    // Assert
    expect(wrong).toEqual({
      code: ['code'],
      chip: ['span.chip'],
      baselineRow: ['div'],
    })
    expect(right).toEqual({ code: [], chip: [], baselineRow: [] })
  },
)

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
    // A code that does not fit its line (a paragraph of 11 characters, a code of 12 that does not wrap): a plain marker after it
    // would wrap to the next line and read a whole line as an offset
    await page.setContent(`
      <style>
        .static-specimen { font: 16px/1.5 monospace; }
        .static-specimen p { width: 11ch; margin: 0; }
        .static-specimen code { font: 16px/1.5 monospace; white-space: nowrap; }
      </style>
      <div class="static-specimen"><p>Set <code>reading-flow</code> for readers.</p></div>`)
    const tooWide = await page.evaluate(readCodeOffsets)
    await page.setContent(markup('top'))

    // Act
    const raised = await page.evaluate(readCodeOffsets)

    // Assert
    expect(onBaseline).toEqual([])
    expect(tooWide).toEqual([])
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
