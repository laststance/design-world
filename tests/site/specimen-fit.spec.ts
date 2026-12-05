import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { narrowWindowOf } from '../../lib/specimen-window.ts'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * How a specimen fits its window and its cards (`DESIGN.md`, "Specimens: feedback, motion and states"): nothing
 * passes its card's edge in the window a phone gives the stage, a row of choices does not wrap inside a round track,
 * a card is as tall as its words, and a line does not break where a reader would not. Each test opens every specimen
 * page of a part and reads what the browser lays out.
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load and its measures. */
const MS_PER_PAGE = 30_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/**
 * The windows a specimen is read in: the stage's narrowest (the window a 390px phone gives it), a phone's, a tablet's
 * and a laptop's.
 */
const WIDTHS_PX = [narrowWindowOf('web')?.widthPx ?? 342, 390, 768, 1280]

/** What the page reads of its layout, and what each reading is held to. */
const FIT_LIMITS = {
  /** How far an element may reach past its card's edge, in px: the browser rounds a box to the pixel. */
  roundingPx: 1,
  /** The most empty room a card may keep under its last child, in px. */
  emptyRoomPx: 80,
  /** The radius, in px, from which a track is a capsule. */
  capsulePx: 500,
  /** The narrowest the words of a state of a key may be, in px: a short line of 14px words. */
  shortestWordsPx: 220,
  /** The window width, in px, from which the grid has two columns, and the card's stretch shows. */
  wideFromPx: 700,
} as const

/** The units a number is read with, which a line must not leave behind at its end. */
const UNITS = 'px|em|rem|ms|s|percent|%|ch|vw|vh|fr|deg'

/**
 * Lists the elements of a static specimen that pass the right edge of the card they stand in, and whether the
 * document scrolls sideways. An element that stands in a box that scrolls or clips (an `overflow` other than visible)
 * is left alone: the box says where its content ends.
 *
 * It runs in the page.
 *
 * @param limits - {@link FIT_LIMITS}, which the page cannot read from the test.
 * @returns One line for each fault: the element, where it ends and where its card does.
 *
 * @example
 * ```ts
 * await page.evaluate(spillingElements, FIT_LIMITS) // => ['div.stage.trap ends at 345, its card section.cell at 317']
 * ```
 */
function spillingElements(limits: typeof FIT_LIMITS): string[] {
  const found: string[] = []
  const root = document.querySelector('.static-specimen') ?? document.body
  // The document itself scrolls sideways
  if (document.documentElement.scrollWidth > innerWidth + limits.roundingPx) {
    found.push(
      `the page is ${String(document.documentElement.scrollWidth)}px wide in a window of ${String(innerWidth)}px`,
    )
  }
  /**
   * Says whether an element is a card: a border or a background to show where its edge is.
   *
   * @param element - The element.
   * @returns Whether it is.
   */
  const isCard = (element: Element): boolean => {
    const style = getComputedStyle(element)
    return (
      element !== document.body &&
      element !== document.documentElement &&
      (Number.parseFloat(style.borderTopWidth) > 0 ||
        style.backgroundColor !== 'rgba(0, 0, 0, 0)')
    )
  }
  /**
   * Says whether an element scrolls or clips what stands in it.
   *
   * @param element - The element.
   * @returns Whether it does, sideways.
   */
  const keepsItsContent = (element: Element): boolean =>
    /auto|scroll|hidden|clip/u.test(getComputedStyle(element).overflowX)
  const nameOf = (element: Element): string =>
    `${element.localName}.${[...element.classList].slice(0, 3).join('.')}`
  // Each element of the specimen that is drawn
  for (const element of root.querySelectorAll('*')) {
    const box = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    // An element with no box, one that is not drawn, and one fixed to the window have no card to spill from
    if (
      box.width === 0 ||
      box.height === 0 ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.position === 'fixed'
    ) {
      continue
    }
    let card = element.parentElement
    let isKept = false
    // Up to the nearest card, noting a box on the way that scrolls or clips
    while (card !== null && !isCard(card)) {
      isKept = isKept || keepsItsContent(card)
      card = card.parentElement
    }
    // An element in no card, or in a box that holds its content, passes nothing
    if (card === null || isKept || keepsItsContent(card)) {
      continue
    }
    const edge =
      card.getBoundingClientRect().right -
      Number.parseFloat(getComputedStyle(card).borderRightWidth)
    // An element that ends past its card's inner edge spills
    if (box.right > edge + limits.roundingPx) {
      found.push(
        `${nameOf(element)} ends at ${box.right.toFixed(0)}, its card ${nameOf(card)} at ${edge.toFixed(0)}`,
      )
    }
  }
  return found.slice(0, 6)
}

/**
 * Lists the capsules (a track with a fully round edge) whose children stand on more than one row: a row of choices
 * that wrapped inside a round track draws an oval and not a track.
 *
 * It runs in the page.
 *
 * @param limits - {@link FIT_LIMITS}, which the page cannot read from the test.
 * @returns One line for each such track.
 *
 * @example
 * ```ts
 * await page.evaluate(wrappedCapsules, FIT_LIMITS) // => ['div.inline-flex.flex-wrap.gap-1 wraps 3 choices on 2 rows']
 * ```
 */
function wrappedCapsules(limits: typeof FIT_LIMITS): string[] {
  const found: string[] = []
  // Each element that is a capsule and holds several children
  for (const track of document.body.querySelectorAll('*')) {
    const radius = Number.parseFloat(
      getComputedStyle(track).borderTopLeftRadius,
    )
    // Only a drawn capsule with more than one child can wrap its choices
    if (
      radius < limits.capsulePx ||
      track.children.length < 2 ||
      !track.checkVisibility()
    ) {
      continue
    }
    const tops = new Set(
      [...track.children].map((child) =>
        Math.round(child.getBoundingClientRect().top),
      ),
    )
    // Children whose tops differ stand on more than one row
    if (tops.size > 1) {
      found.push(
        `${track.localName}.${[...track.classList].slice(0, 3).join('.')} wraps ${String(track.children.length)} choices on ${String(tops.size)} rows`,
      )
    }
  }
  return found
}

/**
 * Lists the cells of a grid that keep more than a few lines of empty room under their last child: the grid stretched
 * the cell to its neighbour's height. Only where the grid has two columns or more.
 *
 * It runs in the page.
 *
 * @param limits - {@link FIT_LIMITS}, which the page cannot read from the test.
 * @returns One line for each such cell.
 *
 * @example
 * ```ts
 * await page.evaluate(stretchedCells, FIT_LIMITS) // => ['section.cell keeps 259px empty under its last child']
 * ```
 */
function stretchedCells(limits: typeof FIT_LIMITS): string[] {
  const found: string[] = []
  // Each element that is a child of a grid with more than one column
  for (const cell of document.body.querySelectorAll('*')) {
    const parent = cell.parentElement
    const last = cell.lastElementChild
    // A cell is a drawn child of a grid, with a child of its own
    if (
      parent === null ||
      last === null ||
      getComputedStyle(parent).display !== 'grid' ||
      getComputedStyle(parent).gridTemplateColumns.split(' ').length < 2 ||
      !cell.checkVisibility()
    ) {
      continue
    }
    const style = getComputedStyle(cell)
    const box = cell.getBoundingClientRect()
    const empty =
      box.bottom -
      Number.parseFloat(style.paddingBottom) -
      Number.parseFloat(style.borderBottomWidth) -
      last.getBoundingClientRect().bottom
    // A cell that is stretched keeps room under what it holds
    if (
      empty > limits.emptyRoomPx &&
      style.position !== 'absolute' &&
      !last.matches('[aria-hidden="true"]')
    ) {
      found.push(
        `${cell.localName}.${[...cell.classList].slice(0, 3).join('.')} keeps ${empty.toFixed(0)}px empty under its last child`,
      )
    }
  }
  return found
}

/**
 * Lists the lines that break where a reader would not: between a number and its unit, and inside an inline `code` that
 * would fit a line of its own.
 *
 * It runs in the page.
 *
 * @param units - {@link UNITS}, which the page cannot read from the test.
 * @returns One line for each break: what is split, in a few words.
 *
 * @example
 * ```ts
 * await page.evaluate(brokenWhereItShouldNot, UNITS) // => ['16 / px split at "sits 16 px"']
 * ```
 */
function brokenWhereItShouldNot(units: string): string[] {
  const found: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const numberAndUnit = new RegExp(
    String.raw`\d(?:\.\d+)? (?:${units})\b`,
    'gu',
  )
  // Each text node that is drawn
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    // Text that is not drawn has no lines
    if (
      holder === null ||
      ['SCRIPT', 'STYLE'].includes(holder.tagName) ||
      !holder.checkVisibility()
    ) {
      continue
    }
    const text = node.textContent ?? ''
    // Each number followed by a space and its unit: the space and the letter after it must stand on one line
    for (const match of text.matchAll(numberAndUnit)) {
      const space = match.index + match[0].indexOf(' ')
      range.setStart(node, space)
      range.setEnd(node, space + 1)
      const before = range.getBoundingClientRect()
      range.setStart(node, space + 1)
      range.setEnd(node, space + 2)
      const after = range.getBoundingClientRect()
      // The unit's first letter lower than the space is a new line
      if (after.top > before.bottom - 2) {
        found.push(
          `a number and its unit are split in "${text.slice(Math.max(0, space - 10), space + 12).replaceAll(/\s+/gu, ' ')}"`,
        )
      }
    }
  }
  // Each inline code that is drawn: a name that is no longer than a line holds on one
  for (const code of document.body.querySelectorAll('code, kbd')) {
    const words = (code.textContent ?? '').trim()
    // A name of a few words that stands on more than one line is split
    if (
      code.checkVisibility() &&
      getComputedStyle(code).display === 'inline' &&
      words.length < 40 &&
      !/\s/u.test(words) &&
      code.getClientRects().length > 1
    ) {
      found.push(`the name "${words}" is split over two lines`)
    }
  }
  return found.slice(0, 6)
}

/**
 * Lists the printed code samples that carry the eight spaces of the file they were written in: an element whose
 * `white-space` keeps the lines of its text, that is no `pre`, with a line that begins with spaces.
 *
 * It runs in the page.
 *
 * @returns One line for each such element.
 *
 * @example
 * ```ts
 * await page.evaluate(sourceIndentsPrinted) // => ['code.markup prints a line that begins with 8 spaces']
 * ```
 */
function sourceIndentsPrinted(): string[] {
  const found: string[] = []
  // Each element that keeps the lines of its text
  for (const element of document.body.querySelectorAll('*')) {
    // A `pre` is written line by line on purpose, and an element that is not drawn prints nothing
    if (
      element.localName === 'pre' ||
      !/^pre/u.test(getComputedStyle(element).whiteSpace) ||
      !element.checkVisibility()
    ) {
      continue
    }
    const indent = /\n( {2,})\S/u.exec(element.textContent ?? '')
    // A line that starts with the spaces of the template, not of the sample
    if (indent !== null) {
      found.push(
        `${element.localName}.${[...element.classList].slice(0, 3).join('.')} prints a line that begins with ${String(indent[1]?.length ?? 0)} spaces`,
      )
    }
  }
  return found.slice(0, 4)
}

/**
 * Lists the states of a "States" key whose sample or words do not have the room they need: the sample over its words
 * is as wide as its column, so it holds in it, and the words are at least as wide as a short line.
 *
 * It runs in the page.
 *
 * @param limits - {@link FIT_LIMITS}, which the page cannot read from the test.
 * @returns One line for each state that is squeezed: its name and what is short.
 *
 * @example
 * ```ts
 * await page.evaluate(squeezedStates, FIT_LIMITS) // => ['"Hover" sample 152px holds 190px of content']
 * ```
 */
function squeezedStates(limits: typeof FIT_LIMITS): string[] {
  const found: string[] = []
  // Each state of the key: a list item with a sample and its words
  for (const item of document.querySelectorAll('#states-heading ~ ul > li')) {
    const [sample, words] = [...item.children]
    // An item that is not a sample and words is no state of the key
    if (
      sample === undefined ||
      words === undefined ||
      !item.checkVisibility()
    ) {
      continue
    }
    const name = (words.querySelector('h3')?.textContent ?? '').trim()
    // A sample whose content is wider than its box wraps or spills
    if (sample.scrollWidth > sample.clientWidth + limits.roundingPx) {
      found.push(
        `"${name}" sample ${String(sample.clientWidth)}px holds ${String(sample.scrollWidth)}px of content`,
      )
    }
    // Words squeezed to a few words a line run to many lines
    if (words.getBoundingClientRect().width < limits.shortestWordsPx) {
      found.push(
        `"${name}" words are ${String(Math.round(words.getBoundingClientRect().width))}px wide`,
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

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `a specimen fits its card in the stage's narrowest window, keeps a row of choices in its track, is as tall as its words and breaks no line between a number and its unit or inside a name (${part.name})`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openSpecimen(page, address)
        // Each window in turn
        for (const width of WIDTHS_PX) {
          await page.setViewportSize({ width, height: 800 })
          await page.waitForTimeout(80)
          const lines = [
            ...(await page.evaluate(spillingElements, FIT_LIMITS)),
            ...(await page.evaluate(wrappedCapsules, FIT_LIMITS)),
            ...(await page.evaluate(squeezedStates, FIT_LIMITS)),
            ...(width >= FIT_LIMITS.wideFromPx
              ? await page.evaluate(stretchedCells, FIT_LIMITS)
              : []),
            ...(await page.evaluate(brokenWhereItShouldNot, UNITS)),
            ...(await page.evaluate(sourceIndentsPrinted)),
          ]
          found.push(
            ...lines.map((line) => `${address} at ${String(width)}: ${line}`),
          )
        }
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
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
      expect(found).toEqual([])
    },
  )
}

test(
  'the fit scan names an element past its card, a wrapped capsule, a stretched cell, a unit left behind, a split name and printed indentation, and passes what fits',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 342, height: 800 })
    await page.setContent(`
      <style>
        body { margin: 0; font: 16px/1.4 sans-serif; }
        .card { border: 1px solid #555; padding: 8px; width: 200px; }
        .wide { width: 300px; height: 10px; background: #888; }
        .capsule { display: flex; flex-wrap: wrap; width: 120px; border-radius: 999px; background: #222; }
        .capsule span { width: 100px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; align-items: stretch; width: 300px; }
        .cell { border: 1px solid #555; }
        .tall { height: 300px; }
        .narrow { width: 140px; }
        .printed { white-space: pre-wrap; }
      </style>
      <div class="card"><div class="wide"></div></div>
      <div class="capsule"><span>One</span><span>Two</span></div>
      <div class="grid"><div class="cell"><p>Short</p></div><div class="cell tall"><p>Tall</p></div></div>
      <p class="narrow">It sits 16 px from the edge of the card</p>
      <p class="narrow">The name <code>requestPictureInPicture()</code> is long</p>
      <code class="printed">a {
        color: red;
      }</code>
    `)

    // Act
    const spills = await page.evaluate(spillingElements, FIT_LIMITS)
    const capsules = await page.evaluate(wrappedCapsules, FIT_LIMITS)
    const stretched = await page.evaluate(stretchedCells, FIT_LIMITS)
    const broken = await page.evaluate(brokenWhereItShouldNot, UNITS)
    const printed = await page.evaluate(sourceIndentsPrinted)

    // Assert
    expect(spills).toEqual(['div.wide ends at 309, its card div.card at 209'])
    expect(capsules).toEqual(['div.capsule wraps 2 choices on 2 rows'])
    expect(stretched).toEqual([
      expect.stringMatching(
        /^div\.cell keeps \d+px empty under its last child$/u,
      ),
    ])
    expect(broken).toEqual([
      expect.stringContaining('a number and its unit are split'),
      'the name "requestPictureInPicture()" is split over two lines',
    ])
    expect(printed).toEqual([
      'code.printed prints a line that begins with 8 spaces',
    ])
  },
)
