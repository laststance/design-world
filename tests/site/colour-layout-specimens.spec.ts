import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTabToControl } from './tab-key.ts'

/**
 * The windows a specimen holds in: the stage's own window on a phone (342), a phone (390), a tablet (768) and a
 * laptop (1280).
 */
const WINDOWS = [342, 390, 768, 1280]

/** One specimen of this file: its variant, and how its choice is drawn. */
interface ColourPage {
  /** The variant, and the address of its specimen page. */
  readonly id: string
  /** How a reader names the page in a test title. */
  readonly name: string
  /** `opt` is a pill that lies on a hidden radio button, `chip` a face inside a label that holds the button. */
  readonly kind: 'opt' | 'chip'
  /** The words of each option, in the order of the page. */
  readonly options: readonly string[]
}

/** The nine colour specimens whose layout this file holds. */
const PAGES: readonly ColourPage[] = [
  {
    id: 'color-role--schemes',
    name: 'color role',
    kind: 'opt',
    options: ['Light', 'Dark', 'High contrast'],
  },
  {
    id: 'cmyk--ink-and-light',
    name: 'CMYK',
    kind: 'chip',
    options: ['Teal', 'Plum', 'Gold'],
  },
  {
    id: 'color-token--accent',
    name: 'color token',
    kind: 'opt',
    options: ['blue.600', 'orange.600', 'green.600'],
  },
  {
    id: 'color-harmonization--seeds',
    name: 'color harmonization',
    kind: 'opt',
    options: ['Blue, 260', 'Green, 145', 'Purple, 305', 'Orange, 60'],
  },
  {
    id: 'color-harmony--rules',
    name: 'color harmony',
    kind: 'opt',
    options: [
      'Complementary',
      'Analogous',
      'Triad',
      'Split complementary',
      'Tetrad',
      'Monochromatic',
    ],
  },
  {
    id: 'color-wheel--relationships',
    name: 'color wheel',
    kind: 'opt',
    options: [
      'Neighbour, 30 degrees',
      'Triad, 120 degrees',
      'Opposite, 180 degrees',
    ],
  },
  {
    id: 'complementary-colors--pairs',
    name: 'complementary colors',
    kind: 'opt',
    options: ['Blue, 250', 'Red, 25', 'Green, 145', 'Purple, 300'],
  },
  {
    id: 'color-ramp--steps',
    name: 'color ramp',
    kind: 'opt',
    options: ['Slate', 'Indigo', 'Amber'],
  },
  {
    id: 'color-alias--amber',
    name: 'color alias',
    kind: 'opt',
    options: ['Light', 'Dark'],
  },
]

/** What a press gives under each preference for motion: the shade stands for both, the give only where motion is welcome. */
const GIVE_OF_A_PRESS = { 'no-preference': '0.96', reduce: 'none' } as const

// ---------------------------------------------------------------------------------------------------------------
// Small helpers every test of the file uses
// ---------------------------------------------------------------------------------------------------------------

/**
 * Unwraps a value that a test knows is there, so that a read of nothing fails and never passes.
 *
 * @param value - The value, or `undefined` when an index or a lookup found none.
 * @returns The value.
 * @throws When the value is `undefined`.
 */
function must<Value>(value: Value | undefined): Value {
  // A missing value is a fault of the page or of the test, and a test that went on with it would pass on nothing
  if (value === undefined) {
    throw new Error('A value the test needs is not there.')
  }
  return value
}

/**
 * Says that the same reading is expected in every window.
 *
 * @param reading - What each window must read.
 * @returns The reading by window, as {@link inEachWindow} returns it.
 */
function inEveryWindow<Reading>(reading: Reading): Record<number, Reading> {
  return Object.fromEntries(WINDOWS.map((width) => [width, reading]))
}

/**
 * Finds the two first words of a list of options.
 *
 * @param options - The page's options.
 * @returns The first and the second.
 * @throws When the page has fewer than two options.
 */
function firstTwo(options: readonly string[]): [string, string] {
  const [first, second] = options
  // A page with fewer than two options has no choice to move
  if (first === undefined || second === undefined) {
    throw new Error('A page of this file has two options at least.')
  }
  return [first, second]
}

/**
 * Opens a specimen page and waits until it runs and its faces are there: a box that the text sizes, read before that,
 * is read at the machine's own face.
 *
 * @param page - The browser's page.
 * @param id - The variant whose specimen page to open.
 * @param width - The window's width in CSS px.
 */
async function openSpecimen(
  page: Page,
  id: string,
  width = 1280,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${id}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads the same thing of a page in each of the windows, so that a failure names the window.
 *
 * @param page - The page that has the specimen open.
 * @param read - What to read once the window is set.
 * @param widths - The windows to read, the four of {@link WINDOWS} unless the test asks for fewer.
 * @returns What each window read, by the window's width.
 */
async function inEachWindow<Reading>(
  page: Page,
  read: () => Promise<Reading>,
  widths: readonly number[] = WINDOWS,
): Promise<Record<number, Reading>> {
  const readings: Record<number, Reading> = {}
  // One window after the other, since each read sets the one window of the page
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    readings[width] = await read()
  }
  return readings
}

/**
 * Finds the label of a choice by the words a reader sees.
 *
 * @param page - The page that has the specimen open.
 * @param words - The option's words, exactly.
 * @returns The label that holds the option's radio button.
 */
function optionOf(page: Page, words: string): Locator {
  return page
    .locator('label')
    .filter({ has: page.getByText(words, { exact: true }) })
}

/**
 * Finds the radio button of a choice by the words a reader sees on its label.
 *
 * @param page - The page that has the specimen open.
 * @param words - The option's words, exactly.
 * @returns The radio button, which the page draws visually hidden.
 */
function radioOf(page: Page, words: string): Locator {
  return page.getByLabel(words, { exact: true })
}

/**
 * Finds the part of a choice that wears the focus ring and the shade of a press.
 *
 * @param kind - How the page draws its choice.
 * @param option - The option's label.
 * @returns The element the keyboard's ring and the press's shade stand on.
 */
function faceOf(kind: ColourPage['kind'], option: Locator): Locator {
  return kind === 'chip' ? option.locator('span') : option
}

/**
 * Chooses each option in turn and reads the page after each.
 *
 * @param page - The page that has the specimen open.
 * @param options - The words of the options to choose.
 * @param read - What to read once an option is chosen.
 * @returns What each option read, by the option's words.
 */
async function eachOption<Reading>(
  page: Page,
  options: readonly string[],
  read: () => Promise<Reading>,
): Promise<Record<string, Reading>> {
  const readings: Record<string, Reading> = {}
  // One option after the other: a click moves the page to the option's state
  for (const words of options) {
    await optionOf(page, words).click()
    readings[words] = await read()
  }
  return readings
}

/**
 * Builds what a reading must be in every window for every option.
 *
 * @param options - The words of the options.
 * @param reading - What each option must read.
 * @returns The expected reading by window and option.
 */
function inEveryOption<Reading>(
  options: readonly string[],
  reading: Reading,
): Record<number, Record<string, Reading>> {
  return inEveryWindow(
    Object.fromEntries(options.map((words) => [words, reading])),
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Readers of the page: what is drawn, in raw numbers, and small judges of them
// ---------------------------------------------------------------------------------------------------------------

/** The edges of a box, in the window's px. */
interface Edges {
  readonly left: number
  readonly right: number
  readonly top: number
}

/** Two tokens of one row, each with the lines it is drawn on, and the row's words. */
interface TokenPair {
  readonly first: Edges[]
  readonly second: Edges[]
  readonly words: string
}

/**
 * Reads the two tokens of each row of a list, so that a token drawn on two lines, or a value that is not where it
 * should be, shows.
 *
 * @param page - The page that has the specimen open.
 * @param rows - The selector of the rows that are drawn.
 * @param tokens - The selectors, inside a row, of its first and its second token.
 * @returns One pair for each row, from the top.
 */
async function tokenPairsOf(
  page: Page,
  rows: string,
  tokens: readonly [string, string],
): Promise<TokenPair[]> {
  return page.locator(rows).evaluateAll((elements, [first, second]) => {
    const part = (row: Element, selector: string): Element => {
      const found = row.querySelector(selector)
      // A row without its token is a fault of the page
      if (found === null) {
        throw new Error(`A row has no ${selector}.`)
      }
      return found
    }
    const linesOf = (element: Element): Edges[] => {
      const run = document.createRange()
      run.selectNodeContents(element)
      return Array.from(run.getClientRects(), ({ left, right, top }) => ({
        left,
        right,
        top,
      }))
    }
    return elements.map((row) => ({
      first: linesOf(part(row, first)),
      second: linesOf(part(row, second)),
      words: row.textContent.replace(/\s+/gu, ' ').trim(),
    }))
  }, tokens)
}

/**
 * Lists the words of the rows whose tokens are drawn on more than one line.
 *
 * @param pairs - The rows' tokens.
 * @returns The words of each row that has a broken token.
 */
function brokenRows(pairs: readonly TokenPair[]): string[] {
  return pairs
    .filter((pair) => pair.first.length !== 1 || pair.second.length !== 1)
    .map((pair) => pair.words)
}

/**
 * Reads the text of the page: the words that are drawn on two lines, and the least size of any text.
 *
 * @param page - The page that has the specimen open.
 * @returns The broken words, and the least font size in px.
 */
async function readTextOf(
  page: Page,
): Promise<{ broken: string[]; least: number }> {
  return page.evaluate(() => {
    const runsOfText = (): Node[] => {
      const found: Node[] = []
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      )
      // Each run of text of the document
      for (
        let node = walker.nextNode();
        node !== null;
        node = walker.nextNode()
      ) {
        found.push(node)
      }
      return found
    }
    const linesOfWord = (node: Node, word: RegExpExecArray): number => {
      const place = document.createRange()
      place.setStart(node, word.index)
      place.setEnd(node, word.index + word[0].length)
      const heights = Array.from(place.getClientRects(), (box) =>
        Math.round(box.top / 4),
      )
      return new Set(heights).size
    }
    const brokenWordsOf = (node: Node): string[] =>
      Array.from((node.textContent ?? '').matchAll(/\S+/gu))
        .filter((word) => linesOfWord(node, word) > 1)
        .map((word) => word[0])
    const drawnHolderOf = (node: Node): Element | null => {
      const holder = node.parentElement
      return holder !== null && holder.getClientRects().length > 0
        ? holder
        : null
    }
    const sizeOf = (node: Node): number[] => {
      const holder = drawnHolderOf(node)
      const hasLetter = /\S/u.test(node.textContent ?? '')
      return holder === null || !hasLetter
        ? []
        : [parseFloat(getComputedStyle(holder).fontSize)]
    }
    return {
      broken: runsOfText().flatMap(brokenWordsOf),
      least: Math.min(...runsOfText().flatMap(sizeOf)),
    }
  })
}

/**
 * Says whether the page is wider than its window.
 *
 * @param page - The page.
 * @returns Whether the document scrolls sideways.
 */
async function scrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
}

/**
 * Reads the edges of the page's grid and of each card that stands in it.
 *
 * @param page - The page that has the specimen open.
 * @returns The grid's edges and the edges of its cards, in the page's order.
 * @throws When the page has no grid.
 */
async function cardsOf(page: Page): Promise<{ grid: Edges; cards: Edges[] }> {
  return page.evaluate(() => {
    const grid = document.querySelector('.grid')
    // A page with no grid is a fault of the page, and a read of nothing would pass
    if (grid === null) {
      throw new Error('The page has no grid of cards.')
    }
    const edgesOf = (element: Element): Edges => {
      const { left, right, top } = element.getBoundingClientRect()
      return { left, right, top }
    }
    return {
      grid: edgesOf(grid),
      cards: Array.from(grid.querySelectorAll(':scope > .cell'), edgesOf),
    }
  })
}

/**
 * Sets cards in the rows they stand in, each row from the left.
 *
 * @param cards - The edges of the cards.
 * @returns The rows from the top.
 */
function rowsOfCards(cards: readonly Edges[]): Edges[][] {
  const tops = [...new Set(cards.map((card) => Math.round(card.top)))].sort(
    (one, other) => one - other,
  )
  return tops.map((top) =>
    cards
      .filter((card) => Math.round(card.top) === top)
      .sort((one, other) => one.left - other.left),
  )
}

/**
 * Says whether the cards of a row reach from the grid's left edge to its right edge, with its gap between them.
 *
 * @param row - The cards of one row, from the left.
 * @param grid - The grid's edges.
 * @returns Whether no half of the row stands empty.
 */
function rowFillsGrid(row: readonly Edges[], grid: Edges): boolean {
  const gaps = row.slice(1).map((card, at) => card.left - must(row[at]).right)
  return (
    Math.abs(must(row[0]).left - grid.left) < 1 &&
    Math.abs(must(row.at(-1)).right - grid.right) < 1 &&
    gaps.every((gap) => Math.abs(gap - 16) < 1)
  )
}

/**
 * Reads whether the cards of the page's grid fill their rows.
 *
 * @param page - The page that has the specimen open.
 * @returns Whether every row of cards reaches from edge to edge.
 */
async function cardsFillTheirRows(page: Page): Promise<boolean> {
  const { grid, cards } = await cardsOf(page)
  return rowsOfCards(cards).every((row) => rowFillsGrid(row, grid))
}

/** What one style rule of the specimen says of itself. */
interface RuleReading {
  /** The rule's selector. */
  readonly selector: string
  /** The conditions of the at-rules the rule stands in. */
  readonly under: string
  /** Whether the rule sets a transition, an animation or a give (`scale`). */
  readonly moves: boolean
}

/**
 * Reads every style rule of the page's sheets, with the conditions of the media and container rules it stands in.
 *
 * @param page - The page that has the specimen open.
 * @returns One reading for each style rule.
 */
async function readRulesOf(page: Page): Promise<RuleReading[]> {
  return page.evaluate(() => {
    const conditionOf = (rule: CSSRule): string =>
      'conditionText' in rule ? String(rule.conditionText) : ''
    const readStyleRule = (rule: CSSStyleRule, under: string): RuleReading => ({
      selector: rule.selectorText,
      under,
      moves: ['transition-property', 'animation-name', 'scale'].some(
        (name) => rule.style.getPropertyValue(name) !== '',
      ),
    })
    const readOne = (rule: CSSRule, under: string): RuleReading[] => {
      // A style rule is read as it stands
      if (rule instanceof CSSStyleRule) {
        return [readStyleRule(rule, under)]
      }
      return 'cssRules' in rule && rule.cssRules instanceof CSSRuleList
        ? readRules(rule.cssRules, `${under} ${conditionOf(rule)}`)
        : []
    }
    const readRules = (rules: CSSRuleList, under: string): RuleReading[] =>
      Array.from(rules).flatMap((rule) => readOne(rule, under))
    return Array.from(document.styleSheets).flatMap((sheet) =>
      readRules(sheet.cssRules, ''),
    )
  })
}

/**
 * Names the way a rule breaks the site's rule of the pointer: a `:hover` that is not inside `(hover: hover)`.
 *
 * @param rule - A rule of the specimen.
 * @returns One line, or none.
 */
function hoverBreak(rule: RuleReading): string[] {
  return rule.selector.includes(':hover') &&
    !rule.under.includes('hover: hover')
    ? [`hover outside (hover: hover): ${rule.selector}`]
    : []
}

/**
 * Names the way a rule breaks the site's rule of motion: a transition, an animation or a give outside
 * `(prefers-reduced-motion: no-preference)`.
 *
 * @param rule - A rule of the specimen.
 * @returns One line, or none.
 */
function motionBreak(rule: RuleReading): string[] {
  return rule.moves && !rule.under.includes('no-preference')
    ? [`motion outside no-preference: ${rule.selector}`]
    : []
}

/**
 * Lists the rules of the specimen's own style that break the site's rules of the pointer and of motion.
 *
 * @param page - The page that has the specimen open.
 * @returns One line for each rule that breaks one, empty when none does.
 */
async function unguardedRules(page: Page): Promise<string[]> {
  const own = /(^|[\s,])\.sp\b/u
  return (await readRulesOf(page))
    .filter((rule) => own.test(rule.selector))
    .flatMap((rule) => [...hoverBreak(rule), ...motionBreak(rule)])
}

/**
 * Reads the colour a hex value stands for, as the browser writes a computed colour.
 *
 * @param hex - Six hex digits after a `#`.
 * @returns The colour as `rgb(r, g, b)`.
 *
 * @example
 * ```ts
 * rgbOfHex('#1f5fd1') // 'rgb(31, 95, 209)'
 * ```
 */
function rgbOfHex(hex: string): string {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
  return `rgb(${channels.join(', ')})`
}

/**
 * Computes the relative luminance of a colour written as a hex value.
 *
 * @param hex - `#rrggbb`.
 * @returns Its luminance, 0 to 1.
 */
function luminanceOf(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/**
 * Computes the WCAG contrast ratio of two colours written as hex values.
 *
 * @param first - One colour, `#rrggbb`.
 * @param second - The other.
 * @returns The ratio, 1 to 21, unrounded.
 */
function contrastOf(first: string, second: string): number {
  const lighter = Math.max(luminanceOf(first), luminanceOf(second))
  const darker = Math.min(luminanceOf(first), luminanceOf(second))
  return (lighter + 0.05) / (darker + 0.05)
}

// ---------------------------------------------------------------------------------------------------------------
// What every one of the nine pages holds
// ---------------------------------------------------------------------------------------------------------------

for (const { id, name } of PAGES) {
  // protects=no sentence, token or number of a colour specimen breaks inside a word, nothing sideways-scrolls and no text is under 12 px, in the stage's window, a phone, a tablet and a laptop; fails_when=a hex value, a role name, a degree or a number of a ramp is drawn on two lines, or the page is wider than its window, or a label is set smaller than 12 px; no_claim=the stage that frames the specimen
  test(`${name}: no word breaks inside, nothing scrolls sideways and no text is under 12 px in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)

    // Act
    const readings = await inEachWindow(page, async () => {
      const text = await readTextOf(page)
      return {
        broken: text.broken,
        sideways: await scrollsSideways(page),
        small: text.least < 12,
      }
    })

    // Assert
    expect(readings).toEqual(
      inEveryWindow({ broken: [], sideways: false, small: false }),
    )
  })

  // protects=the cards of the grid stand in whole rows: the cards of a row reach from the grid's left edge to its right edge with the grid's gap between them, so that no half of a row stands empty; fails_when=one card stands alone in a half row with room beside it; no_claim=the height of a card, which a card beside a taller one may leave to its words
  test(`${name}: the cards of each row reach from edge to edge of the grid in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)

    // Act
    const readings = await inEachWindow(page, async () =>
      cardsFillTheirRows(page),
    )

    // Assert
    expect(readings).toEqual(inEveryWindow(true))
  })

  // protects=the specimen's hover stands under (hover: hover), its motion under no-preference, and its code is set in Geist Mono and never in the machine's face; fails_when=a :hover rule stands outside its media query, a transition, an animation or a give runs for a reader who asked for none, or any text is set in ui-monospace; no_claim=the stage that frames the specimen
  test(`${name}: hover stands under (hover: hover), motion under no-preference and no text is set in ui-monospace`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)

    // Act
    const breaks = await unguardedRules(page)
    const families = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll('.sp *'),
        (element) => getComputedStyle(element).fontFamily,
      ).filter((family) => family.includes('ui-monospace')),
    )

    // Assert
    expect(breaks).toEqual([])
    expect(families).toEqual([])
  })
}

// ---------------------------------------------------------------------------------------------------------------
// The choice of every page: mouse, keyboard, touch, axe, press
// ---------------------------------------------------------------------------------------------------------------

/**
 * Chooses each option in turn, takes a picture of the specimen and runs axe on the page in that state.
 *
 * @param page - The page that has the specimen open.
 * @param options - The words of the options.
 * @returns The picture of each option, and the ids of axe's violations in each state.
 */
async function chooseAndScan(
  page: Page,
  options: readonly string[],
): Promise<{ pictures: Buffer[]; violations: Record<string, string[]> }> {
  const pictures: Buffer[] = []
  const violations: Record<string, string[]> = {}
  // Each option in turn: chosen, checked, drawn and scanned
  for (const words of options) {
    await optionOf(page, words).click()
    await expect(radioOf(page, words)).toBeChecked()
    pictures.push(await page.locator('.sp').screenshot())
    violations[words] = (await axeResultsOf(page)).violations.map(
      (violation) => violation.id,
    )
  }
  return { pictures, violations }
}

/**
 * Names the options whose picture is the same as another option's.
 *
 * @param options - The words of the options.
 * @param pictures - The picture of each option, in the same order.
 * @returns The words of each option that paints a page another option paints.
 */
function repeatedOptions(
  options: readonly string[],
  pictures: readonly Buffer[],
): string[] {
  return options.filter((_words, at) =>
    pictures.some(
      (other, otherAt) => otherAt !== at && other.equals(must(pictures[at])),
    ),
  )
}

/**
 * Reads the outline of the part of a choice that wears the focus ring.
 *
 * @param face - The part.
 * @returns The outline's style and width, as `solid 3px`.
 */
async function ringOf(face: Locator): Promise<string> {
  return face.evaluate((element) => {
    const style = getComputedStyle(element)
    return `${style.outlineStyle} ${style.outlineWidth}`
  })
}

/**
 * How many times a press is tried before it is said to show nothing: see {@link pressedLookOf}.
 */
const PRESS_TRIES = 5

/**
 * Reads what a press shows of an option: the shade of its face, and the give of its words.
 *
 * WebKit on the Linux runner lets go of `:active` a few tens of milliseconds after the mouse went down, on a label that holds
 * a hidden radio button (a probe of run 47614976214: pressed at the first read, not pressed at the read 50 ms later, and
 * sometimes not pressed at the first read, since the round trip of the read is as long as the press): a read that comes after
 * the let-go says nothing about the page. So a press that shows nothing is tried again, up to {@link PRESS_TRIES} times; a
 * page whose press shows nothing shows nothing every time, and fails.
 *
 * @param page - The page that has the specimen open.
 * @param option - The option's label.
 * @param face - The part that takes the shade.
 * @returns The face's `filter`, and the `scale` of the span inside the face, of the first press that showed a shade, or of
 *   the last press when none did.
 */
async function pressedLookOf(
  page: Page,
  option: Locator,
  face: Locator,
): Promise<{ shade: string; give: string }> {
  let look = { shade: 'none', give: 'none' }
  // One press after another, until one is seen while it is held
  for (
    let attempt = 0;
    attempt < PRESS_TRIES && look.shade === 'none';
    attempt += 1
  ) {
    await option.hover()
    await page.mouse.down()
    look = await face.evaluate((element) => ({
      shade: getComputedStyle(element).filter,
      give: getComputedStyle(element.querySelector('span') ?? element).scale,
    }))
    await page.mouse.up()
  }
  return look
}

// Each page in turn: its choice is chosen, reached by the keyboard and pressed
for (const { id, name, kind, options } of PAGES) {
  // protects=each option of the page is chosen by a click and redraws the page, and axe finds no violation in the page for any option; fails_when=a click leaves the option unchosen, two options paint the same page, or an option's state has a violation of axe; no_claim=the words of each state, which the specs of the findings read
  test(`${name}: a click on each option chooses it, paints a page of its own and leaves axe nothing to report`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, id)

    // Act
    const { pictures, violations } = await chooseAndScan(page, options)

    // Assert
    expect(violations).toEqual(
      Object.fromEntries(options.map((words) => [words, []])),
    )
    expect(repeatedOptions(options, pictures)).toEqual([])
  })

  // protects=the keyboard reaches the choice with a 3 px ring on it, and an arrow key moves the choice to the next option, which is checked, focused and lit; fails_when=Tab skips the choice, the first option shows no ring, or an arrow key leaves the choice where it was; no_claim=the ring on an option reached by an arrow key, which WebKit does not draw for any radio button, and the ring's colour against the page, which axe reads
  test(`${name}: Tab reaches the choice with a 3 px ring and an arrow key moves it to the next option`, async ({
    page,
  }) => {
    // Arrange
    // The lit border is read at its end, not half way through its fade
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, id)
    const [first, second] = firstTwo(options)

    // Act
    await pressTabToControl(page)
    const focusedType = await page.evaluate(() =>
      document.activeElement?.getAttribute('type'),
    )
    const ringOnFirst = await ringOf(faceOf(kind, optionOf(page, first)))
    await page.keyboard.press('ArrowDown')

    // Assert
    expect(focusedType).toBe('radio')
    expect(ringOnFirst).toBe('solid 3px')
    await expect(radioOf(page, second)).toBeChecked()
    await expect(radioOf(page, second)).toBeFocused()
    // WebKit moves the focus between the buttons of a group by an arrow key without :focus-visible, so the chosen option
    // is read by its lit border, which every engine draws
    await expect(faceOf(kind, optionOf(page, second))).toHaveCSS(
      'border-top-color',
      'rgb(124, 183, 255)',
    )
  })

  // protects=a press on an option darkens it for every reader, and gives under it by 4 percent only where motion is welcome; fails_when=a press shows nothing, or the give runs under reduced motion; no_claim=the fade to the pressed values, which the transitions' own rule holds
  for (const motion of ['no-preference', 'reduce'] as const) {
    test(`${name}: pressing an option darkens it, and gives under it only where motion is welcome (${motion})`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: motion })
      await openSpecimen(page, id)
      // The values each rule gives, not the fade to them, which has its own rule
      await page.addStyleTag({
        content: '.sp * { transition: none !important; }',
      })
      const [, second] = firstTwo(options)
      const option = optionOf(page, second)

      // Act
      const pressed = await pressedLookOf(page, option, faceOf(kind, option))

      // Assert
      expect(pressed).toEqual({
        shade: 'brightness(0.82)',
        give: GIVE_OF_A_PRESS[motion],
      })
    })
  }
}

/**
 * Taps each option in turn and lists the ones that were chosen by the tap.
 *
 * @param page - The page that has the specimen open, on a touch screen.
 * @param options - The words of the options.
 * @returns The words of each option that the tap chose.
 */
async function tapEach(
  page: Page,
  options: readonly string[],
): Promise<string[]> {
  const taken: string[] = []
  // One option after the other
  for (const words of options) {
    await optionOf(page, words).tap()
    // A tap that chose the option is counted
    if (await radioOf(page, words).isChecked()) {
      taken.push(words)
    }
  }
  return taken
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // Each page in turn, on a touch screen
  for (const { id, name, options } of PAGES) {
    // protects=a tap on each option chooses it and every control of the page is at least 44 by 44 px where a finger lands; fails_when=a tap leaves the option unchosen, or a control is smaller than a finger; no_claim=a mouse's 40 px, which pointer-targets.spec.ts holds
    test(`${name}: a tap on each option chooses it and every control is at least 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, id, 390)

      // Act
      const taken = await tapEach(page, options)
      const small = (await measureHitAreas(page.locator('html'))).filter(
        (area) => !area.isEnough,
      )

      // Assert
      expect(taken).toEqual(options)
      expect(small).toEqual([])
      expect(await scrollsSideways(page)).toBe(false)
    })
  }
})

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-2 (T2-1): the roles of a scheme
// ---------------------------------------------------------------------------------------------------------------

/**
 * What each scheme of the page prints for its six roles, in the page's order: the role, its value and its contrast. The
 * ratio keeps its number with its unit, so "to" has a no-break space on each side (`DESIGN.md`, "A number stays with its
 * unit").
 */
const SCHEMES: Record<string, string[][]> = {
  Light: [
    ['surface', '#f7f5ef', 'background'],
    ['on-surface', '#1d1b16', '15.78\u00a0to\u00a01 on surface'],
    ['outline', '#6b6a64', '4.98\u00a0to\u00a01 on surface'],
    ['error', '#b42318', '6.03\u00a0to\u00a01 on surface'],
    ['primary', '#1f5fd1', '5.33\u00a0to\u00a01 on surface'],
    ['on-primary', '#ffffff', '5.81\u00a0to\u00a01 on primary'],
  ],
  Dark: [
    ['surface', '#16181d', 'background'],
    ['on-surface', '#e8e9ee', '14.65\u00a0to\u00a01 on surface'],
    ['outline', '#8b8f9a', '5.49\u00a0to\u00a01 on surface'],
    ['error', '#ff8a80', '7.78\u00a0to\u00a01 on surface'],
    ['primary', '#8fb4ff', '8.58\u00a0to\u00a01 on surface'],
    ['on-primary', '#0b2a63', '6.65\u00a0to\u00a01 on primary'],
  ],
  'High contrast': [
    ['surface', '#000000', 'background'],
    ['on-surface', '#ffffff', '21.00\u00a0to\u00a01 on surface'],
    ['outline', '#ffffff', '21.00\u00a0to\u00a01 on surface'],
    ['error', '#ffb4ab', '12.37\u00a0to\u00a01 on surface'],
    ['primary', '#9ec1ff', '11.53\u00a0to\u00a01 on surface'],
    ['on-primary', '#000000', '11.53\u00a0to\u00a01 on primary'],
  ],
}

/**
 * Judges the roles of the scheme on show: whether each name and value keeps its line, and whether each value stands at
 * least 16 px from its role's name.
 *
 * @param page - The page that has the specimen open, with a scheme chosen.
 * @returns The words of each role with a broken token, and whether the least gap is 16 px or more.
 */
async function judgeRoles(
  page: Page,
): Promise<{ broken: string[]; farEnough: boolean }> {
  const pairs = await tokenPairsOf(page, '.roles:visible > div', ['dt', '.val'])
  const gaps = pairs.map(
    (pair) => must(pair.second[0]).left - must(pair.first[0]).right,
  )
  return { broken: brokenRows(pairs), farEnough: Math.min(...gaps) >= 16 }
}

// protects=every role name and every hex value of the three schemes is drawn on one line in the stage's window, a phone, a tablet and a laptop, and each value stands at least 16 px from its role's name; fails_when=a hex value breaks mid-token (#f7f5e / f), on-surface breaks after its hyphen, or a name ends 6 to 8 px from its value; no_claim=the contrast column, which the next tests read
test('color role: each role name and hex value stands on one line, 16 px or more apart, in every scheme and every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-role--schemes')
  const schemes = Object.keys(SCHEMES)

  // Act
  const readings = await inEachWindow(page, async () =>
    eachOption(page, schemes, async () => judgeRoles(page)),
  )

  // Assert
  expect(readings).toEqual(
    inEveryOption(schemes, { broken: [], farEnough: true }),
  )
})

/**
 * Lists the roles whose printed ratio is not the WCAG ratio of their printed value against the colour they stand on.
 *
 * @param rows - The printed rows: the role, its value and its contrast.
 * @returns The names of the roles whose ratio is off by more than the rounding of the page's two places.
 */
function wrongRatios(rows: readonly string[][]): string[] {
  const values = new Map(rows.map((row) => [must(row[0]), must(row[1])]))
  const standsOn = (role: string): string =>
    must(values.get(role === 'on-primary' ? 'primary' : 'surface'))
  return rows
    .filter((row) => must(row[0]) !== 'surface')
    .filter((row) => {
      const stated = Number(/^([\d.]+)\u00a0to\u00a01/u.exec(must(row[2]))?.[1])
      const found = contrastOf(must(row[1]), standsOn(must(row[0])))
      return Math.abs(found - stated) >= 0.006
    })
    .map((row) => must(row[0]))
}

/**
 * Reads the colours the card of the page is painted with.
 *
 * @param page - The page that has the specimen open.
 * @returns The card's panel, its title, its border, its error line, its button and the button's words.
 */
async function paintedCardOf(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const colour = (
      selector: string,
      property: 'backgroundColor' | 'color' | 'borderTopColor',
    ): string => {
      const element = document.querySelector(selector)
      return element === null ? '' : getComputedStyle(element)[property]
    }
    return {
      surface: colour('.card', 'backgroundColor'),
      onSurface: colour('.card-title', 'color'),
      outline: colour('.card', 'borderTopColor'),
      error: colour('.card-error', 'color'),
      primary: colour('.card-button', 'backgroundColor'),
      onPrimary: colour('.card-button', 'color'),
    }
  })
}

/**
 * Says what colours the card must be painted with when a scheme's roles resolve to the printed values.
 *
 * @param rows - The scheme's printed rows.
 * @returns The same record that {@link paintedCardOf} reads.
 */
function cardColoursOf(rows: readonly string[][]): Record<string, string> {
  const valueOf = (role: string): string =>
    rgbOfHex(must(rows.find((row) => row[0] === role)?.[1]))
  return {
    surface: valueOf('surface'),
    onSurface: valueOf('on-surface'),
    outline: valueOf('outline'),
    error: valueOf('error'),
    primary: valueOf('primary'),
    onPrimary: valueOf('on-primary'),
  }
}

// protects=what the page prints for each role is what a role resolves to: the printed ratios are the WCAG ratios of the printed values, and the card is painted with the printed values; fails_when=a printed value or ratio is wrong, or the card paints a colour other than the table's; no_claim=the contrast of the card's words against its panels beyond the six pairs the table prints
for (const [scheme, rows] of Object.entries(SCHEMES)) {
  test(`color role, ${scheme}: the printed ratios follow from the printed values, and the card is painted with them`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'color-role--schemes')
    await optionOf(page, scheme).click()

    // Act
    const printed = await page
      .locator('.roles:visible > div')
      .evaluateAll((elements) =>
        elements.map((row) =>
          ['dt', '.val', '.ratio'].map(
            (selector) => row.querySelector(selector)?.textContent ?? '',
          ),
        ),
      )
    const painted = await paintedCardOf(page)

    // Assert
    expect(printed).toEqual(rows)
    expect(wrongRatios(printed)).toEqual([])
    expect(painted).toEqual(cardColoursOf(rows))
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-8 (T2-2 a): the CMYK cards and bars
// ---------------------------------------------------------------------------------------------------------------

/** The four percentages each sample of the CMYK page prints, in the order C, M, Y, K. */
const INKS: Record<string, number[]> = {
  Teal: [80, 10, 30, 0],
  Plum: [40, 85, 10, 20],
  Gold: [5, 30, 90, 0],
}

/**
 * Reads where the picture and the words of the key plate stand, so that a plate with room beside its picture shows its
 * words there.
 *
 * @param page - The page that has the specimen open.
 * @returns Whether the plate's words begin to the right of its picture.
 */
async function keyPlateSideBySide(page: Page): Promise<boolean> {
  return page
    .locator('.cell', { hasText: 'The key plate (K)' })
    .evaluate((card) => {
      const edgeOf = (selector: string): DOMRect => {
        const found = card.querySelector(selector)
        // A plate without its picture or its words is a fault of the page
        if (found === null) {
          throw new Error(`The key plate has no ${selector}.`)
        }
        return found.getBoundingClientRect()
      }
      return edgeOf('.note').left > edgeOf('.pair').right
    })
}

// protects=the key plate has a row of its own that reaches from edge to edge of the grid, with its picture and its words side by side where the grid holds two columns; fails_when=the key plate stands alone in half a row beside blank space; no_claim=the other cards' heights
test('cmyk: the key plate takes the whole of its row and stands under the two paired cards in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'cmyk--ink-and-light')

  // Act
  const readings = await inEachWindow(page, async () => {
    const { grid, cards } = await cardsOf(page)
    const rows = rowsOfCards(cards)
    return {
      rowSizes: rows.map((row) => row.length),
      fillsGrid: rows.every((row) => rowFillsGrid(row, grid)),
      sideBySide: await keyPlateSideBySide(page),
    }
  })

  // Assert
  expect(readings).toEqual(
    Object.fromEntries(
      WINDOWS.map((width) => [
        width,
        {
          rowSizes: width >= 768 ? [2, 1, 1, 1] : [1, 1, 1, 1, 1],
          fillsGrid: true,
          sideBySide: width >= 768,
        },
      ]),
    ),
  )
})

/** What the CMYK page shows of one swatch of a pair: the words under it, and where they and the swatch stand. */
interface SwatchReading {
  readonly words: string
  readonly size: number
  readonly paint: string
  readonly swatchLeft: number
  readonly swatchBottom: number
  readonly labelLeft: number
  readonly labelTop: number
  readonly labelHidden: boolean
}

/**
 * Reads the two pairs of swatches of the CMYK page: the key plate's pair and the pair of the out of print gamut.
 *
 * @param page - The page that has the specimen open.
 * @returns For each pair, the reading of its swatches from the left.
 */
async function swatchPairsOf(
  page: Page,
): Promise<{ plate: SwatchReading[]; gamut: SwatchReading[] }> {
  return page.evaluate(() => {
    const readHalf = (half: Element): SwatchReading => {
      const swatch = half.querySelector('[aria-hidden="true"]')
      const label = half.querySelector('.label')
      // A swatch with no picture or no label is a fault of the page, and a read of nothing would pass
      if (swatch === null || label === null) {
        throw new Error('A swatch of a pair has no picture or no label.')
      }
      const picture = swatch.getBoundingClientRect()
      const words = label.getBoundingClientRect()
      return {
        words: label.textContent,
        size: parseFloat(getComputedStyle(label).fontSize),
        // The key plate's swatch is a sheet of paper with the ink laid on it (`::before`); the others are the colour itself
        paint:
          getComputedStyle(swatch, '::before').backgroundColor !==
          'rgba(0, 0, 0, 0)'
            ? getComputedStyle(swatch, '::before').backgroundColor
            : getComputedStyle(swatch).backgroundColor,
        swatchLeft: picture.left,
        swatchBottom: picture.bottom,
        labelLeft: words.left,
        labelTop: words.top,
        labelHidden: label.closest('[aria-hidden="true"]') !== null,
      }
    }
    const pairOf = (selector: string): SwatchReading[] =>
      Array.from(document.querySelectorAll(`${selector} .half`), readHalf)
    return { plate: pairOf('.pair'), gamut: pairOf('.gamut') }
  })
}

/**
 * Says whether a swatch has its label under its own left edge, at 12 px or more, readable to a screen reader.
 *
 * @param swatch - The swatch's reading.
 * @returns Whether the words stand under the picture they name.
 */
function labelledUnderItself(swatch: SwatchReading): boolean {
  return (
    Math.abs(swatch.labelLeft - swatch.swatchLeft) < 1 &&
    swatch.labelTop >= swatch.swatchBottom &&
    swatch.size >= 12 &&
    !swatch.labelHidden
  )
}

// protects=the clean black of the key plate stands out from the dark card on its sheet of paper, beside the muddy brown; fails_when=the black swatch is drawn on the card's own near-black, where only its hairline shows; no_claim=the swatches' size and labels
test('cmyk: each ink of the key plate lies on white paper, so that the clean black shows against it, in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'cmyk--ink-and-light')

  // Act
  const readings = await inEachWindow(page, async () =>
    page.locator('.chip-swatch').evaluateAll((swatches) =>
      swatches.map((swatch) => ({
        paper: getComputedStyle(swatch).backgroundColor,
        ink: getComputedStyle(swatch, '::before').backgroundColor,
      })),
    ),
  )

  // Assert
  for (const reading of Object.values(readings)) {
    expect(reading).toEqual([
      { paper: 'rgb(255, 255, 255)', ink: 'rgb(59, 45, 39)' },
      { paper: 'rgb(255, 255, 255)', ink: 'rgb(11, 11, 11)' },
    ])
  }
})

// protects=each swatch of the two pairs (three inks and three inks with the key, on screen and in print) carries its own words under it, at 12 px or more and readable to a screen reader, so that the picture says which is which without the sentence beside it; fails_when=a swatch of a pair has no label, a label stands under the other swatch, a label is under 12 px or is hidden from a screen reader; no_claim=the colours the swatches paint, which the mixer's tests do not read
test('cmyk: each swatch of the key plate and of the out of print gamut says what it is in words under it, in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'cmyk--ink-and-light')

  // Act
  const readings = await inEachWindow(page, async () => {
    const { plate, gamut } = await swatchPairsOf(page)
    const summarise = (swatches: SwatchReading[]) =>
      swatches.map((swatch) => ({
        words: swatch.words,
        paint: swatch.paint,
        underItself: labelledUnderItself(swatch),
      }))
    return { plate: summarise(plate), gamut: summarise(gamut) }
  })

  // Assert
  expect(readings).toEqual(
    inEveryWindow({
      plate: [
        {
          words: 'Three inks',
          paint: 'rgb(59, 45, 39)',
          underItself: true,
        },
        {
          words: 'Three inks and the key',
          paint: 'rgb(11, 11, 11)',
          underItself: true,
        },
      ],
      gamut: [
        { words: 'On screen', paint: 'rgb(0, 255, 102)', underItself: true },
        { words: 'In print', paint: 'rgb(79, 191, 123)', underItself: true },
      ],
    }),
  )
})

/** What the page shows of one ink's bar: the number its label counts to, and where its track and its fill stand. */
interface BarReading {
  readonly counter: string
  readonly track: Edges & { width: number }
  readonly fill: Edges
}

/**
 * Reads the four bars of the mixer.
 *
 * @param page - The page that has the specimen open.
 * @returns One reading for each bar, from cyan to key.
 */
async function barsOf(page: Page): Promise<BarReading[]> {
  return page.locator('.bar').evaluateAll((bars) => {
    const part = (bar: Element, selector: string): Element => {
      const found = bar.querySelector(selector)
      // A bar without its track, fill or number is a fault of the page
      if (found === null) {
        throw new Error(`A bar has no ${selector}.`)
      }
      return found
    }
    return bars.map((bar) => {
      const track = part(bar, '.track').getBoundingClientRect()
      const fill = part(bar, 'i').getBoundingClientRect()
      return {
        counter: getComputedStyle(part(bar, 'b')).counterReset,
        track: {
          left: track.left,
          right: track.right,
          top: track.top,
          width: track.width,
        },
        fill: { left: fill.left, right: fill.right, top: fill.top },
      }
    })
  })
}

/**
 * Reads the number a bar's label counts to.
 *
 * @param bar - The bar's reading.
 * @returns The percentage the label prints.
 */
function printedPercent(bar: BarReading): number {
  return Number(/\d+/u.exec(bar.counter)?.[0])
}

/**
 * Reads how much of its track a bar's fill covers.
 *
 * @param bar - The bar's reading.
 * @returns The covered part of the track, in whole percent.
 */
function filledPercent(bar: BarReading): number {
  const covered = Math.min(
    Math.max(bar.fill.right - bar.track.left, 0),
    bar.track.width,
  )
  return Math.round((covered / bar.track.width) * 100)
}

// protects=each ink's bar is filled to the percentage printed beside it in every sample, and the bars move by a transform, never by their width; fails_when=a bar is filled to another share than its number, or the specimen animates width; no_claim=the bar's easing
for (const [sample, percents] of Object.entries(INKS)) {
  test(`cmyk, ${sample}: each bar is filled to its printed percentage`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'cmyk--ink-and-light')

    // Act
    await optionOf(page, sample).click()
    const bars = await barsOf(page)

    // Assert
    expect(bars.map(printedPercent)).toEqual(percents)
    expect(bars.map(filledPercent)).toEqual(percents)
  })
}

/**
 * Reads the width of a bar's fill as the layout has it, which a transform does not change.
 *
 * @param page - The page that has the specimen open.
 * @returns The fill's layout width in px.
 */
async function fillWidthOf(page: Page): Promise<number> {
  return page
    .locator('.bar.m i')
    .evaluate((element) =>
      element instanceof HTMLElement ? element.offsetWidth : 0,
    )
}

// protects=a bar that changes with the sample moves by transform alone and keeps its box, and does not move at all for a reader who asked for reduced motion; fails_when=a bar animates width, or moves under reduced motion; no_claim=the length of the slide
for (const motion of ['no-preference', 'reduce'] as const) {
  test(`cmyk: choosing a sample moves a bar by transform alone, never its width (${motion})`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: motion })
    await openSpecimen(page, 'cmyk--ink-and-light')
    const widthBefore = await fillWidthOf(page)

    // Act
    await optionOf(page, 'Plum').click()
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.transitionProperty),
    )
    const widthDuring = await fillWidthOf(page)

    // Assert
    expect(widthDuring).toBe(widthBefore)
    expect(running).not.toContain('width')
    // A bar slides where motion is welcome, and stands where it is told under reduced motion
    expect(running.includes('transform')).toBe(motion === 'no-preference')
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-13 (T2-2 b): the tiers of the token
// ---------------------------------------------------------------------------------------------------------------

/** What each primitive the accent token points at prints in the tiers: the tier, its token and its value. */
const TIERS: Record<string, string[][]> = {
  'blue.600': [
    ['primitive', 'blue.600', '#1f5fd1'],
    ['semantic', 'color.accent', '{blue.600}'],
    ['component', 'button.background', '{color.accent}'],
  ],
  'orange.600': [
    ['primitive', 'orange.600', '#b84e00'],
    ['semantic', 'color.accent', '{orange.600}'],
    ['component', 'button.background', '{color.accent}'],
  ],
  'green.600': [
    ['primitive', 'green.600', '#1a7a43'],
    ['semantic', 'color.accent', '{green.600}'],
    ['component', 'button.background', '{color.accent}'],
  ],
}

/**
 * Judges the tiers on show: whether each token keeps its line, whether the three values stand in one column, and
 * whether a value ever stands left of its token's start.
 *
 * @param page - The page that has the specimen open, with a primitive chosen.
 * @returns The words of each broken row, the number of columns the values stand in, and whether a value hangs under its
 * tier's name.
 */
async function judgeTiers(page: Page): Promise<{
  broken: string[]
  valueColumns: number
  hangsUnderName: boolean
}> {
  const pairs = await tokenPairsOf(page, '.tiers:visible > div', [
    '.name',
    '.value',
  ])
  const valueLefts = pairs.map((pair) => Math.round(must(pair.second[0]).left))
  return {
    broken: brokenRows(pairs),
    valueColumns: new Set(valueLefts).size,
    hangsUnderName: pairs.some(
      (pair) => must(pair.second[0]).left < must(pair.first[0]).left,
    ),
  }
}

// protects=each token of the three tiers stands on one line in every window, the three values stand in one column, and the value of a row never hangs under the tier's name; fails_when={color.accent} wraps under component, a token breaks, or the values stand at different places; no_claim=the words of the tiers' note
test('color token: every token of the tiers keeps its line and the three values stand in one column, in every primitive and every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-token--accent')
  const primitives = Object.keys(TIERS)

  // Act
  const readings = await inEachWindow(page, async () =>
    eachOption(page, primitives, async () => judgeTiers(page)),
  )

  // Assert
  expect(readings).toEqual(
    inEveryOption(primitives, {
      broken: [],
      valueColumns: 1,
      hangsUnderName: false,
    }),
  )
})

/**
 * Reads the colours the made-up screen of the token page is painted with.
 *
 * @param page - The page that has the specimen open.
 * @returns The button's fill, the link's colour and the fill of the badge that reads a primitive directly.
 */
async function paintedScreenOf(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const colourOf = (
      selector: string,
      property: 'backgroundColor' | 'color',
    ): string => {
      const element = document.querySelector(selector)
      return element === null ? '' : getComputedStyle(element)[property]
    }
    return {
      button: colourOf('.m-btn', 'backgroundColor'),
      link: colourOf('.m-link', 'color'),
      stuck: colourOf('.m-stuck', 'backgroundColor'),
    }
  })
}

// protects=the tiers print the primitive the radio group names and the made-up screen is painted with the accent that primitive gives; fails_when=a tier names another primitive than the choice, or the button is painted another colour than the hex the tiers print; no_claim=the other two places that ask for the token
for (const [primitive, rows] of Object.entries(TIERS)) {
  test(`color token, ${primitive}: the tiers print this primitive and the screen paints its colour`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'color-token--accent')
    await optionOf(page, primitive).click()

    // Act
    const printed = await page
      .locator('.tiers:visible > div')
      .evaluateAll((elements) =>
        elements.map((row) =>
          ['dt', '.name', '.value'].map(
            (selector) => row.querySelector(selector)?.textContent ?? '',
          ),
        ),
      )
    const painted = await paintedScreenOf(page)

    // Assert
    expect(printed).toEqual(rows)
    expect(painted).toEqual({
      button: rgbOfHex(must(rows[0]?.[2])),
      link: rgbOfHex(must(rows[0]?.[2])),
      // The badge that reads a primitive directly stays blue
      stuck: 'rgb(31, 95, 209)',
    })
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-12 and pr187-wd-13 (T2-2 c, T2-3 c): the harmonization pairs
// ---------------------------------------------------------------------------------------------------------------

/** The lines of hue shifts each seed of the harmonization page prints. */
const SHIFTS: Record<string, string[]> = {
  'Blue, 260': [
    'Brand red: hue 28 to 13.0 (-15.0)',
    'Partner green: hue 150 to 165.0 (+15.0)',
    'Status amber: hue 85 to 100.0 (+15.0)',
  ],
  'Green, 145': [
    'Brand red: hue 28 to 43.0 (+15.0)',
    'Partner green: hue 150 to 147.5 (-2.5)',
    'Status amber: hue 85 to 100.0 (+15.0)',
  ],
  'Purple, 305': [
    'Brand red: hue 28 to 13.0 (-15.0)',
    'Partner green: hue 150 to 165.0 (+15.0)',
    'Status amber: hue 85 to 70.0 (-15.0)',
  ],
  'Orange, 60': [
    'Brand red: hue 28 to 43.0 (+15.0)',
    'Partner green: hue 150 to 135.0 (-15.0)',
    'Status amber: hue 85 to 72.5 (-12.5)',
  ],
}

/**
 * Reads how far the lines of shifts, and the heading above them, start from the first card's content edge.
 *
 * @param page - The page that has the specimen open, with a seed chosen.
 * @returns The offsets in whole px: the three lines, then the heading.
 */
async function shiftOffsetsOf(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const first = document.querySelector('.cell')
    // A page with no card is a fault of the page
    if (first === null) {
      throw new Error('The page has no card.')
    }
    const style = getComputedStyle(first)
    const edge =
      first.getBoundingClientRect().left +
      parseFloat(style.borderLeftWidth) +
      parseFloat(style.paddingLeft)
    const startOf = (element: Element): number => {
      const run = document.createRange()
      run.selectNodeContents(element)
      return Math.round(run.getBoundingClientRect().left - edge)
    }
    return [
      ...Array.from(document.querySelectorAll('.shifts li'), (line) =>
        line.getClientRects().length > 0 ? startOf(line) : NaN,
      ).filter((offset) => !Number.isNaN(offset)),
      ...Array.from(first.querySelectorAll('h2'), startOf),
    ]
  })
}

// protects=the three lines of hue shifts start at the card's own left edge, like every other line of the card, in every seed and every window; fails_when=the lines start 18 px right of the card's other lines; no_claim=the numbers of the shifts, which the next test holds
test('color harmonization: the lines of hue shifts start at the card edge where its other lines start, in every seed and every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-harmonization--seeds')
  const seeds = Object.keys(SHIFTS)

  // Act
  const readings = await inEachWindow(page, async () =>
    eachOption(page, seeds, async () => shiftOffsetsOf(page)),
  )

  // Assert
  expect(readings).toEqual(inEveryOption(seeds, [0, 0, 0, 0]))
})

/** What the page shows of one half of a pair: its words, its size, and where its chip and its label stand. */
interface HalfReading {
  readonly words: string
  readonly size: number
  readonly chipLeft: number
  readonly chipBottom: number
  readonly labelLeft: number
  readonly labelTop: number
}

/**
 * Reads each half of each pair of outside colours.
 *
 * @param page - The page that has the specimen open.
 * @returns For each pair, its name and its two halves.
 */
async function pairsOf(
  page: Page,
): Promise<{ name: string; halves: HalfReading[] }[]> {
  return page.locator('.fig').evaluateAll((figures) => {
    const part = (root: Element, selector: string): Element => {
      const found = root.querySelector(selector)
      // A figure without its parts is a fault of the page
      if (found === null) {
        throw new Error(`A figure has no ${selector}.`)
      }
      return found
    }
    const readHalf = (half: Element): HalfReading => {
      const chip = part(half, '.chip').getBoundingClientRect()
      const label = part(half, '.label')
      const box = label.getBoundingClientRect()
      return {
        words: label.textContent,
        size: parseFloat(getComputedStyle(label).fontSize),
        chipLeft: chip.left,
        chipBottom: chip.bottom,
        labelLeft: box.left,
        labelTop: box.top,
      }
    }
    return figures.map((figure) => ({
      name: part(figure, '.cap').textContent,
      halves: Array.from(figure.querySelectorAll('.half'), readHalf),
    }))
  })
}

/**
 * Says whether a label stands under its own chip, at 12 px or more.
 *
 * @param half - The half's reading.
 * @returns Whether the label begins at the chip's left edge, below it.
 */
function labelUnderItsChip(half: HalfReading): boolean {
  return (
    Math.abs(half.labelLeft - half.chipLeft) < 1 &&
    half.labelTop >= half.chipBottom &&
    half.size >= 12
  )
}

// protects=each pair of chips is labelled on the picture, "As given" under the left chip and "Harmonized" under the right one, at 12 px or more, and the lines of shifts print the numbers of the chosen seed; fails_when=a pair stands with no key, a label stands under the wrong chip, or the shifts are those of another seed; no_claim=the hues the chips paint
for (const [seed, shifts] of Object.entries(SHIFTS)) {
  test(`color harmonization, ${seed}: each pair says "As given" and "Harmonized" under its chips, and the shifts are the seed's`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'color-harmonization--seeds')
    await optionOf(page, seed).click()

    // Act
    const pairs = await pairsOf(page)
    const printed = await page
      .locator('.shifts:visible li')
      .evaluateAll((items) =>
        items.map((item) => item.textContent.replace(/\s+/gu, ' ').trim()),
      )

    // Assert
    expect(
      pairs.map((pair) => ({
        name: pair.name,
        labels: pair.halves.map((half) => half.words),
        underItsChip: pair.halves.map(labelUnderItsChip),
      })),
    ).toEqual(
      ['Brand red', 'Partner green', 'Status amber'].map((name) => ({
        name,
        labels: ['As given', 'Harmonized'],
        underItsChip: [true, true],
      })),
    )
    expect(printed).toEqual(shifts)
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-wd-12 (T2-3 a): the wheels
// ---------------------------------------------------------------------------------------------------------------

/** The wheel pages: what each option prints on the wheel, the lead first, and the word that names the lead. */
const WHEELS: Record<string, { lead: string; hues: Record<string, number[]> }> =
  {
    'color-harmony--rules': {
      lead: 'Lead',
      hues: {
        Complementary: [250, 70],
        Analogous: [250, 220, 280],
        Triad: [250, 10, 130],
        'Split complementary': [250, 40, 100],
        Tetrad: [250, 310, 70, 130],
        Monochromatic: [250],
      },
    },
    'color-wheel--relationships': {
      lead: 'Base',
      hues: {
        'Neighbour, 30 degrees': [25, 55],
        'Triad, 120 degrees': [25, 145, 265],
        'Opposite, 180 degrees': [25, 205],
      },
    },
    'complementary-colors--pairs': {
      lead: 'Lead',
      hues: {
        'Blue, 250': [250, 70],
        'Red, 25': [25, 205],
        'Green, 145': [145, 325],
        'Purple, 300': [300, 120],
      },
    },
  }

/** A box in the window's px. */
interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/** What the page shows of one marker on a wheel, as drawn. */
interface MarkerReading {
  /** The label's words, on one line. */
  readonly words: string
  /** The label's font size in px. */
  readonly size: number
  /** The dot's own width in px, which the turn of its arm does not change. */
  readonly dot: number
  /** The dot's fill. */
  readonly fill: string
  /** The middle of the dot in the window's px. */
  readonly centre: { x: number; y: number }
  /** The box of the label's text. */
  readonly label: Box
}

/** The markers that are drawn on a wheel, and the middle of the wheel. */
interface WheelReading {
  readonly middle: { x: number; y: number }
  readonly markers: MarkerReading[]
}

/**
 * Reads every marker that is on the wheel: where its dot stands, and what its label says.
 *
 * @param page - The page that has the specimen open.
 * @returns The wheel's middle and one reading for each marker that is drawn.
 */
async function wheelOf(page: Page): Promise<WheelReading> {
  return page.evaluate(() => {
    const part = (root: Element, selector: string): Element => {
      const found = root.querySelector(selector)
      // A marker without its dot or label, or a page without its wheel, is a fault of the page
      if (found === null) {
        throw new Error(`There is no ${selector}.`)
      }
      return found
    }
    const centreOf = (box: DOMRect): { x: number; y: number } => ({
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    })
    const widthOf = (element: Element): number =>
      element instanceof HTMLElement ? element.offsetWidth : 0
    const textOf = (element: Element): string =>
      element instanceof HTMLElement
        ? element.innerText.replace(/\s+/gu, ' ').trim()
        : ''
    const readMarker = (marker: Element): MarkerReading => {
      const dot = part(marker, '.dot')
      const label = part(marker, '.deg')
      const run = document.createRange()
      run.selectNodeContents(label)
      const text = run.getBoundingClientRect()
      return {
        words: textOf(label),
        size: parseFloat(getComputedStyle(label).fontSize),
        dot: widthOf(dot),
        fill: getComputedStyle(dot).backgroundColor,
        centre: centreOf(dot.getBoundingClientRect()),
        label: {
          left: text.left,
          right: text.right,
          top: text.top,
          bottom: text.bottom,
        },
      }
    }
    return {
      middle: centreOf(part(document.body, '.wheel').getBoundingClientRect()),
      markers: Array.from(document.querySelectorAll('.pt'))
        .filter((marker) => marker.getClientRects().length > 0)
        .map(readMarker),
    }
  })
}

/**
 * Reads the degree a marker's label prints.
 *
 * @param marker - The marker's reading.
 * @returns The number before the degree sign.
 */
function printedDegree(marker: MarkerReading): number {
  return Number(/(\d+)°/u.exec(marker.words)?.[1])
}

/**
 * Computes how far a marker's dot lies from the wheel's middle, and at what angle clockwise from the top.
 *
 * @param marker - The marker's reading.
 * @param middle - The wheel's middle.
 * @returns The angle in degrees, 0 to 360, and the distance in px.
 */
function placeOf(
  marker: MarkerReading,
  middle: { x: number; y: number },
): { angle: number; radius: number } {
  const across = marker.centre.x - middle.x
  const down = marker.centre.y - middle.y
  return {
    angle: ((Math.atan2(across, -down) * 180) / Math.PI + 360) % 360,
    radius: Math.hypot(across, down),
  }
}

/**
 * Lists the markers that are not drawn at the angle their label prints, or not on the ring the others stand on.
 *
 * @param wheel - The wheel's reading.
 * @returns The labels of the markers that are off by 0.6 degrees or 0.6 px.
 */
function markersOffTheirDegrees(wheel: WheelReading): string[] {
  const radii = wheel.markers.map(
    (marker) => placeOf(marker, wheel.middle).radius,
  )
  return wheel.markers
    .filter((marker) => {
      const place = placeOf(marker, wheel.middle)
      const gap = Math.abs(
        ((place.angle - printedDegree(marker) + 540) % 360) - 180,
      )
      return gap >= 0.6 || Math.abs(place.radius - must(radii[0])) >= 0.6
    })
    .map((marker) => marker.words)
}

/**
 * Says whether the dots of two markers touch: the distance of their middles is less than the two reaches, each the
 * dot's radius and its 2 px halo.
 *
 * @param first - One marker.
 * @param second - The other.
 * @returns Whether the rings, with their halos, overlap.
 */
function dotsTouch(first: MarkerReading, second: MarkerReading): boolean {
  const reach = first.dot / 2 + second.dot / 2 + 4
  return (
    Math.hypot(
      first.centre.x - second.centre.x,
      first.centre.y - second.centre.y,
    ) < reach
  )
}

/**
 * Says whether a label's box reaches into a dot: the nearest point of the box to the dot's middle lies inside its reach.
 *
 * @param label - The marker whose label is judged.
 * @param dot - The marker whose dot is judged.
 * @returns Whether the label's words lie on the dot.
 */
function labelOnDot(label: MarkerReading, dot: MarkerReading): boolean {
  const nearestX = Math.min(
    Math.max(dot.centre.x, label.label.left),
    label.label.right,
  )
  const nearestY = Math.min(
    Math.max(dot.centre.y, label.label.top),
    label.label.bottom,
  )
  return (
    Math.hypot(dot.centre.x - nearestX, dot.centre.y - nearestY) <
    dot.dot / 2 + 2
  )
}

/**
 * Says whether two label boxes cover each other, with a pixel to spare.
 *
 * @param first - One marker.
 * @param second - The other.
 * @returns Whether the two labels overlap by more than a pixel each way.
 */
function labelsCover(first: MarkerReading, second: MarkerReading): boolean {
  const one = first.label
  const other = second.label
  return (
    one.left < other.right - 1 &&
    other.left < one.right - 1 &&
    one.top < other.bottom - 1 &&
    other.top < one.bottom - 1
  )
}

/**
 * Lists every pair of items, each pair once.
 *
 * @param items - The items.
 * @returns The pairs, in order.
 */
function pairsIn<Item>(items: readonly Item[]): [Item, Item][] {
  return items.flatMap((item, at) =>
    items.slice(at + 1).map((other): [Item, Item] => [item, other]),
  )
}

/**
 * Names the marks of a wheel that lie on each other: two labels, two dots, or a label on a dot.
 *
 * @param markers - The markers that are drawn.
 * @returns A line for each pair that covers.
 */
function coveredMarks(markers: readonly MarkerReading[]): string[] {
  return [
    ...pairsIn(markers)
      .filter(([first, second]) => labelsCover(first, second))
      .map(([first, second]) => `labels ${first.words} and ${second.words}`),
    ...pairsIn(markers)
      .filter(([first, second]) => dotsTouch(first, second))
      .map(([first, second]) => `dots ${first.words} and ${second.words}`),
    ...markers.flatMap((label) =>
      markers
        .filter((dot) => labelOnDot(label, dot))
        .map((dot) => `label ${label.words} on dot ${dot.words}`),
    ),
  ]
}

/**
 * Sums up what a wheel shows, in the terms the findings are stated in.
 *
 * @param wheel - The wheel's reading.
 * @param lead - The word that names the lead.
 * @returns The printed degrees from the least, the markers off their degrees, and what tells the lead from the added hues.
 */
function summaryOf(wheel: WheelReading, lead: string): Record<string, unknown> {
  const [first, ...added] = wheel.markers
  const leader = must(first)
  return {
    degrees: wheel.markers.map(printedDegree).sort((one, other) => one - other),
    offTheirDegrees: markersOffTheirDegrees(wheel),
    leadNamed: leader.words.startsWith(lead),
    leadLarger: added.every((marker) => leader.dot > marker.dot * 1.3),
    leadSolid: leader.fill === 'rgb(245, 245, 245)',
    addedOnlyDegrees: added.every(
      (marker) => marker.words === `${String(printedDegree(marker))}°`,
    ),
    addedRings: added.every((marker) => marker.fill !== leader.fill),
    leastLabel: Math.min(...wheel.markers.map((marker) => marker.size)) >= 12,
    covered: coveredMarks(wheel.markers),
  }
}

/**
 * Says whether every label of the wheel lies inside the wheel's card.
 *
 * @param page - The page that has the specimen open.
 * @returns Whether no label is cut by the card's edge.
 */
async function labelsInsideCard(page: Page): Promise<boolean> {
  const card = await page.locator('.wheel-cell').evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect()
    return { left, right, top, bottom }
  })
  return (await wheelOf(page)).markers.every(
    ({ label }) =>
      label.left >= card.left &&
      label.right <= card.right &&
      label.top >= card.top &&
      label.bottom <= card.bottom,
  )
}

// Each wheel page in turn
for (const [id, { lead, hues }] of Object.entries(WHEELS)) {
  const name = must(PAGES.find((candidate) => candidate.id === id)).name
  // Each option of the page in turn
  for (const [option, degrees] of Object.entries(hues)) {
    // protects=each hue on the wheel is drawn at the angle its label prints, the lead is told from the added hues by its size, its fill and its name, and no label covers another label or a dot; fails_when=a marker stands at another angle than its degree, the lead is the same ring as the others, or a label is hidden under another mark; no_claim=the hue the wheel's ring paints at that angle
    test(`${name}, ${option}: each marker stands at its printed degree, and the ${lead.toLowerCase()} differs from the added hues by shape and by name`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, id)
      await optionOf(page, option).click()

      // Act
      const summary = summaryOf(await wheelOf(page), lead)

      // Assert
      expect(summary).toEqual({
        degrees: [...degrees].sort((one, other) => one - other),
        offTheirDegrees: [],
        leadNamed: true,
        leadLarger: true,
        leadSolid: true,
        addedOnlyDegrees: true,
        addedRings: true,
        leastLabel: true,
        covered: [],
      })
    })
  }

  // protects=every label of the wheel lies inside its card in every window; fails_when=a label is cut off by the card's edge or leaves the card; no_claim=the words of the label
  test(`${name}: every degree on the wheel lies inside its card in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)
    const options = Object.keys(hues)

    // Act
    const readings = await inEachWindow(page, async () =>
      eachOption(page, options, async () => labelsInsideCard(page)),
    )

    // Assert
    expect(readings).toEqual(inEveryOption(options, true))
  })
}

/** What the card of the colours a rule gives shows: the room under its last line, and what each chip says of its hue. */
interface ChipsCardReading {
  readonly empty: number
  readonly chips: { tag: string; hue: string }[]
}

/**
 * Reads the card of the colours the chosen rule gives.
 *
 * @param page - The page that has the specimen open.
 * @returns The px that stand empty under the card's last line, and the tag and the hue of each chip that is drawn.
 */
async function chipsCardOf(page: Page): Promise<ChipsCardReading> {
  return page.locator('.fit').evaluate((card) => {
    const last = card.lastElementChild
    // A card with nothing in it is a fault of the page
    if (last === null) {
      throw new Error('The card is empty.')
    }
    const style = getComputedStyle(card)
    const insideBottom =
      card.getBoundingClientRect().bottom -
      parseFloat(style.paddingBottom) -
      parseFloat(style.borderBottomWidth)
    const textOf = (selector: string, root: Element): string =>
      root.querySelector(selector)?.textContent ?? ''
    return {
      empty: Math.round(insideBottom - last.getBoundingClientRect().bottom),
      chips: Array.from(card.querySelectorAll('.sw'))
        .filter((swatch) => swatch.getClientRects().length > 0)
        .map((swatch) => ({
          tag: textOf('.tag', swatch),
          hue: getComputedStyle(swatch.querySelector('.chip') ?? swatch)
            .getPropertyValue('--h')
            .trim(),
        })),
    }
  })
}

/**
 * Says whether a chip's tag says what the chip is: its degree for a chip of a hue, its lightness for a step of the
 * monochromatic rule.
 *
 * @param chip - The tag and the hue of a chip; the hue is empty for a monochromatic step.
 * @returns Whether the tag is right.
 */
function chipSaysWhatItIs(chip: { tag: string; hue: string }): boolean {
  return chip.hue === ''
    ? /^L 0\.\d\d$/u.test(chip.tag)
    : chip.tag === `${chip.hue}°`
}

/**
 * Judges the card of the colours a rule gives.
 *
 * @param reading - The card's reading.
 * @returns Whether the card is as tall as its words, and whether every chip says what it is.
 */
function judgeChipsCard(reading: ChipsCardReading): {
  asTallAsItsWords: boolean
  everyChipSays: boolean
} {
  return {
    asTallAsItsWords: reading.empty <= 1,
    everyChipSays: reading.chips.every(chipSaysWhatItIs),
  }
}

// protects=the card of the colours a harmony rule gives is as tall as its own words, and each chip says the degree of its hue or the lightness of its step; fails_when=the card is stretched about 144 px past its last line, or a chip carries no number; no_claim=the wheel card's height
test('color harmony: the card of the colours the rule gives is sized to its words, and each chip says its degree', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-harmony--rules')
  const rules = Object.keys(must(WHEELS['color-harmony--rules']).hues)

  // Act
  // The two windows where the two cards stand side by side
  const readings = await inEachWindow(
    page,
    async () =>
      eachOption(page, rules, async () =>
        judgeChipsCard(await chipsCardOf(page)),
      ),
    [768, 1280],
  )

  // Assert
  expect(readings).toEqual(
    Object.fromEntries(
      [768, 1280].map((width) => [
        width,
        Object.fromEntries(
          rules.map((rule) => [
            rule,
            { asTallAsItsWords: true, everyChipSays: true },
          ]),
        ),
      ]),
    ),
  )
})

// ---------------------------------------------------------------------------------------------------------------
// pr187-wd-13 (T2-3 b): the ramp
// ---------------------------------------------------------------------------------------------------------------

/** What the page shows of one number under the ramp: its words, its size and its box. */
interface StepLabel {
  readonly words: string
  readonly size: number
  readonly pieces: number
  readonly box: Box & { width: number }
}

/**
 * Reads the eleven step numbers under the first ramp, and the chips they stand under.
 *
 * @param page - The page that has the specimen open.
 * @returns The number of each step, and the middle of each chip.
 */
async function stepLabelsOf(
  page: Page,
): Promise<{ labels: StepLabel[]; chipMiddles: number[] }> {
  return page.evaluate(() => {
    const readLabel = (label: Element): StepLabel => {
      const box = label.getBoundingClientRect()
      return {
        words: label.textContent,
        size: parseFloat(getComputedStyle(label).fontSize),
        pieces: label.getClientRects().length,
        box: {
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
        },
      }
    }
    const middleOf = (chip: Element): number => {
      const box = chip.getBoundingClientRect()
      return box.left + box.width / 2
    }
    return {
      labels: Array.from(document.querySelectorAll('.labels span'), readLabel),
      chipMiddles: Array.from(
        document.querySelectorAll('.cell.wide .ramp > span'),
        middleOf,
      ),
    }
  })
}

/**
 * Judges the eleven step numbers: which they are, their size, whether each stands under its own chip, on one line, and
 * clear of the others.
 *
 * @param reading - The numbers and the chips' middles.
 * @returns The words, whether the least size is 12 px or more, the largest distance of a number from its chip's middle
 * in px, whether every number stands on one line, and whether any two numbers overlap.
 */
function judgeStepLabels(reading: {
  labels: StepLabel[]
  chipMiddles: number[]
}): Record<string, unknown> {
  const { labels, chipMiddles } = reading
  const offCentre = labels.map((label, at) =>
    Math.abs(label.box.left + label.box.width / 2 - must(chipMiddles[at])),
  )
  return {
    words: labels.map((label) => label.words),
    leastSizeIs12: Math.min(...labels.map((label) => label.size)) >= 12,
    underItsChip: Math.max(...offCentre) < 2,
    oneLineEach: labels.every((label) => label.pieces === 1),
    overlapping: pairsIn(labels).some(([first, second]) =>
      boxesOverlap(first.box, second.box),
    ),
  }
}

/**
 * Says whether two boxes overlap.
 *
 * @param first - One box.
 * @param second - The other.
 * @returns Whether they share an area.
 */
function boxesOverlap(first: Box, second: Box): boolean {
  return (
    first.left < second.right &&
    second.left < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  )
}

// protects=the eleven step numbers stand under their own chips at 12 px or more, none over another, in every window; fails_when=a step number is 11 px, is squeezed to a fragment, or stands under another chip; no_claim=the colour of the chips
test('color ramp: the eleven step numbers are at least 12 px, each under its own chip and none over another, in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-ramp--steps')

  // Act
  const readings = await inEachWindow(page, async () =>
    judgeStepLabels(await stepLabelsOf(page)),
  )

  // Assert
  expect(readings).toEqual(
    inEveryWindow({
      words: [
        '50',
        '100',
        '200',
        '300',
        '400',
        '500',
        '600',
        '700',
        '800',
        '900',
        '950',
      ],
      leastSizeIs12: true,
      underItsChip: true,
      oneLineEach: true,
      overlapping: false,
    }),
  )
})

/** What the page shows of the stack of three hues: its names, its step numbers and where they stand. */
interface StackReading {
  readonly hues: string[]
  readonly steps: string[]
  readonly stepsOffCentre: number
  readonly namesBesideRows: boolean[]
  readonly sizes: number[]
}

/**
 * Reads the stack of three hues and its greyscale copy.
 *
 * @param page - The page that has the specimen open.
 * @returns The hue name of each row, the step numbers, how far each number is from the middle of its column, whether each
 * name stands left of its row and level with it, and the size of every word.
 */
async function stackOf(page: Page): Promise<StackReading> {
  return page.evaluate(() => {
    const boxOf = (element: Element | null): DOMRect => {
      // A stack without a part is a fault of the page
      if (element === null) {
        throw new Error('The stack lacks a part.')
      }
      return element.getBoundingClientRect()
    }
    const middleOf = (box: DOMRect): number => box.left + box.width / 2
    const rows = Array.from(document.querySelectorAll('.stack .line')).slice(1)
    const steps = Array.from(document.querySelectorAll('.stack .cols span'))
    const firstRamp = document.querySelector('.stack .ramp')
    const chips = firstRamp === null ? [] : Array.from(firstRamp.children)
    const beside = (row: Element): boolean => {
      const name = boxOf(row.querySelector('.hue'))
      const ramp = boxOf(row.querySelector('.ramp'))
      return (
        name.right <= ramp.left &&
        Math.abs(name.top + name.height / 2 - (ramp.top + ramp.height / 2)) < 3
      )
    }
    return {
      hues: rows.map((row) => row.querySelector('.hue')?.textContent ?? ''),
      steps: steps.map((step) => step.textContent),
      stepsOffCentre: Math.max(
        ...steps.map((step, at) =>
          Math.abs(middleOf(boxOf(step)) - middleOf(boxOf(chips[at] ?? null))),
        ),
      ),
      namesBesideRows: rows.map(beside),
      sizes: Array.from(
        document.querySelectorAll(
          '.stack .hue, .stack .cols span, .stack .group',
        ),
      )
        .filter((word) => word.textContent !== '')
        .map((word) => parseFloat(getComputedStyle(word).fontSize)),
    }
  })
}

/**
 * Judges the stack of three hues.
 *
 * @param reading - The stack's reading.
 * @returns The names and the step numbers it prints, and whether each number stands over its column, each name beside its
 * row, and every word is 12 px or more.
 */
function judgeStack(reading: StackReading): Record<string, unknown> {
  return {
    hues: reading.hues,
    steps: reading.steps,
    stepsOverTheirColumns: reading.stepsOffCentre < 2,
    namesBesideTheirRows: reading.namesBesideRows.every(Boolean),
    leastSizeIs12: Math.min(...reading.sizes) >= 12,
  }
}

// protects=the stack of three hues names each of its rows (Slate, Indigo, Amber, in colour and in greyscale) and numbers each of its six columns (50, 200, 400, 600, 800, 950) over the chip it belongs to; fails_when=a row has no hue name, a column no step number, or a number stands over another column; no_claim=the hue the rows paint
test('color ramp: each row of the stack names its hue and each column carries its step number, in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-ramp--steps')

  // Act
  const readings = await inEachWindow(page, async () =>
    judgeStack(await stackOf(page)),
  )

  // Assert
  expect(readings).toEqual(
    inEveryWindow({
      hues: ['Slate', 'Indigo', 'Amber', 'Slate', 'Indigo', 'Amber'],
      steps: ['50', '200', '400', '600', '800', '950'],
      stepsOverTheirColumns: true,
      namesBesideTheirRows: true,
      leastSizeIs12: true,
    }),
  )
})

// ---------------------------------------------------------------------------------------------------------------
// pr218-mi-1 and pr218-wd-1: the table of aliases keeps every token whole in the stage's window and a phone's
// ---------------------------------------------------------------------------------------------------------------

/** What the alias table must print in each theme: each alias, what it points at and the value it resolves to. */
const ALIASES: Record<string, string[][]> = {
  Light: [
    ['color-warning', 'amber-500', '#d4890a'],
    ['color-pending', 'amber-300', '#f0c260'],
    ['color-warning-surface', 'amber-100', '#fbefd2'],
  ],
  Dark: [
    ['color-warning', 'amber-500', '#d4890a'],
    ['color-pending', 'amber-300', '#f0c260'],
    ['color-warning-surface', 'amber-900', '#4d3205'],
  ],
}

/** The gap, in px, that a name keeps from the value drawn beside it. */
const LEAST_GAP = 16

/** One token of the alias table as the page draws it: its words, the lines it is drawn on and where its first line stands. */
interface AliasToken {
  readonly words: string
  readonly lines: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/** One row of the alias table: its alias, its values that are drawn, and the words drawn in front of each value. */
interface AliasRow {
  readonly alias: AliasToken
  readonly values: AliasToken[]
  readonly labels: { words: string; right: number }[]
}

/**
 * Reads the three rows of the alias table as they are drawn, so that a token drawn on two lines, a value that crowds
 * its alias and a stacked row without the words that name its values show.
 *
 * @param page - The page that has the specimen open, with a theme chosen.
 * @returns One reading for each row, from the top; a value of the other theme, which is not drawn, is left out.
 */
async function aliasRowsOf(page: Page): Promise<AliasRow[]> {
  return page.locator('.aliases tbody tr').evaluateAll((rows) => {
    const tokenOf = (code: Element): AliasToken => {
      const run = document.createRange()
      run.selectNodeContents(code)
      const lines = Array.from(run.getClientRects())
      const first = lines[0]
      // A token that is drawn has a line: one with none is a fault of the page, and a read of nothing would pass
      if (first === undefined) {
        throw new Error('A token that is drawn has no line.')
      }
      return {
        words: code.textContent,
        lines: lines.length,
        left: first.left,
        right: first.right,
        top: first.top,
        bottom: first.bottom,
      }
    }
    const isDrawn = (element: Element): boolean =>
      element.getClientRects().length > 0
    const labelOf = (label: Element): { words: string; right: number } => {
      const run = document.createRange()
      run.selectNodeContents(label)
      return {
        words: label.textContent,
        right: run.getBoundingClientRect().right,
      }
    }
    return rows.map((row) => {
      const alias = row.querySelector('th code')
      // A row without its alias is a fault of the page
      if (alias === null) {
        throw new Error('A row has no alias.')
      }
      return {
        alias: tokenOf(alias),
        values: Array.from(row.querySelectorAll('td code'))
          .filter(isDrawn)
          .map(tokenOf),
        labels: Array.from(row.querySelectorAll('td .lab'))
          .filter(isDrawn)
          .map(labelOf),
      }
    })
  })
}

/**
 * Says whether a value stands clear of its alias: 16 px or more to its right on the line, or wholly under it, where a
 * narrow card stacks the row.
 *
 * @param alias - The alias.
 * @param value - A value of its row.
 * @returns Whether the two do not crowd.
 */
function standsClearOf(alias: AliasToken, value: AliasToken): boolean {
  const stacked = value.top >= alias.bottom
  return stacked || value.left - alias.right >= LEAST_GAP
}

/**
 * Judges one theme of the alias table: the words of each row, whether every token keeps one line, whether each value
 * stands clear of its alias, and the words drawn in front of the values.
 *
 * @param rows - The rows as drawn.
 * @returns For each row, its words, and the three judgements.
 */
function judgeAliasRows(rows: readonly AliasRow[]): {
  words: string[]
  oneLine: boolean
  clearOfAlias: boolean
  labels: string[]
  labelsClearOfValues: boolean
}[] {
  return rows.map((row) => ({
    words: [row.alias, ...row.values].map((token) => token.words),
    oneLine: [row.alias, ...row.values].every((token) => token.lines === 1),
    clearOfAlias: row.values.every((value) => standsClearOf(row.alias, value)),
    labels: row.labels.map((label) => label.words),
    // A stacked row names its values with words that stand 16 px or more from the value of their own line
    labelsClearOfValues: row.labels.every((label, at) => {
      const value = row.values[at]
      return value !== undefined && value.left - label.right >= LEAST_GAP
    }),
  }))
}

// protects=every alias, step name and hex value of the alias table is drawn on one line in the stage's window, a phone, a tablet and a laptop, in the light theme and the dark one, each value stands 16 px or more from its alias (or under it, where a narrow card stacks the row), and a stacked row says "Points at" and "Resolves to" in front of its values; fails_when=#d4890a breaks to #d4890 over a, amber-500 over its number, color-warning-surface after its hyphen, the page scrolls sideways, or a stacked row has no words that name its values; no_claim=the rows' colours, which the banner's own test reads
test('color alias: each alias, step and hex value keeps one line and stands clear of its alias in every theme, in a 342, 390, 768 and 1280 px window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-alias--amber')
  const stacked = (width: number): boolean => width < 768

  // Act
  const readings = await inEachWindow(page, async () => {
    const byTheme = await eachOption(page, ['Light', 'Dark'], async () =>
      judgeAliasRows(await aliasRowsOf(page)),
    )
    return { byTheme, sideways: await scrollsSideways(page) }
  })

  // Assert
  expect(readings).toEqual(
    Object.fromEntries(
      WINDOWS.map((width) => [
        width,
        {
          byTheme: Object.fromEntries(
            Object.entries(ALIASES).map(([theme, rows]) => [
              theme,
              rows.map((words) => ({
                words,
                oneLine: true,
                clearOfAlias: true,
                labels: stacked(width) ? ['Points at', 'Resolves to'] : [],
                labelsClearOfValues: true,
              })),
            ]),
          ),
          sideways: false,
        },
      ]),
    ),
  )
})

// protects=the alias table is a table to a screen reader in the stage's window and in a laptop's: the table, its two row groups, its rows, its three column heads, its row heads and its cells carry their roles in the markup, and the head row is kept (clipped when a narrow card stacks the rows) and never removed; fails_when=a role is taken from the markup, so that a browser drops the table when the rows are drawn as stacks, or the head row is hidden with display, visibility or aria-hidden; no_claim=what each engine's own accessibility tree names the parts, which Playwright reads from the markup and not from the engine
test('color alias: the table keeps its table, row, head and cell roles and its head row in the stage and a laptop window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-alias--amber')

  // Act
  const readings = await inEachWindow(
    page,
    async () => ({
      roles: await page
        .locator('.aliases, .aliases :is(thead, tbody, tr, th, td)')
        .evaluateAll((parts) =>
          parts.map(
            (part) =>
              `${part.tagName.toLowerCase()}:${part.getAttribute('role')}`,
          ),
        ),
      heads: await page.getByRole('columnheader').allTextContents(),
      headsHidden: await page
        .locator('.aliases thead')
        .evaluate(
          (head) =>
            getComputedStyle(head).display === 'none' ||
            getComputedStyle(head).visibility !== 'visible' ||
            head.closest('[aria-hidden="true"]') !== null,
        ),
    }),
    [342, 1280],
  )

  // Assert
  expect(readings).toEqual(
    Object.fromEntries(
      [342, 1280].map((width) => [
        width,
        {
          roles: [
            'table:table',
            'thead:rowgroup',
            'tr:row',
            'th:columnheader',
            'th:columnheader',
            'th:columnheader',
            'tbody:rowgroup',
            'tr:row',
            'th:rowheader',
            'td:cell',
            'td:cell',
            'tr:row',
            'th:rowheader',
            'td:cell',
            'td:cell',
            'tr:row',
            'th:rowheader',
            'td:cell',
            'td:cell',
          ],
          heads: ['Alias', 'Points at', 'Resolves to'],
          headsHidden: false,
        },
      ]),
    ),
  )
})
