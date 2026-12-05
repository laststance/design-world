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

/** The eight colour specimens whose layout this file holds. */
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
]

/**
 * Looks a page of {@link PAGES} up by its variant.
 *
 * @param id - The variant.
 * @returns The page's entry.
 * @throws When no page of this file has the variant.
 */
function pageOf(id: string): ColourPage {
  const found = PAGES.find((candidate) => candidate.id === id)
  // A name that no page has is a fault of the test, and a read of nothing would pass
  if (found === undefined) {
    throw new Error(`No colour page has the variant ${id}.`)
  }
  return found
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
 * @returns What each window read, by the window's width.
 */
async function inEachWindow<Reading>(
  page: Page,
  read: () => Promise<Reading>,
): Promise<Record<number, Reading>> {
  const readings: Record<number, Reading> = {}
  // One window after the other, since each read sets the one window of the page
  for (const width of WINDOWS) {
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

/** What the page's text says of where a word stands: the lines of one run of text, by their left edges. */
interface LineBox {
  readonly left: number
  readonly right: number
  readonly top: number
}

/**
 * Measures where the words of an element are drawn, one box for each line they stand on.
 *
 * @param target - The element whose own text is measured.
 * @returns The boxes of its lines, from the top.
 */
async function lineBoxesOf(target: Locator): Promise<LineBox[]> {
  return target.evaluate((element) => {
    const run = document.createRange()
    run.selectNodeContents(element)
    return Array.from(run.getClientRects(), ({ left, right, top }) => ({
      left,
      right,
      top,
    }))
  })
}

/**
 * Lists every word of the specimen that is drawn on two lines, so that no token (a hex value, a role name, a token
 * of the design) is broken inside, and no word of a sentence either.
 *
 * @param page - The page that has the specimen open.
 * @returns The words that stand on more than one line, empty when none does.
 */
async function wordsOnTwoLines(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const broken: string[] = []
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    // Each run of text the page draws
    for (let node = texts.nextNode(); node !== null; node = texts.nextNode()) {
      const words = (node.textContent ?? '').matchAll(/\S+/gu)
      // Each word of the run: a word drawn on two lines has two boxes at two heights
      for (const word of words) {
        const place = document.createRange()
        place.setStart(node, word.index)
        place.setEnd(node, word.index + word[0].length)
        const heights = new Set(
          Array.from(place.getClientRects(), (box) => Math.round(box.top / 4)),
        )
        // A word drawn at two heights is broken
        if (heights.size > 1) {
          broken.push(word[0])
        }
      }
    }
    return broken
  })
}

/**
 * Finds the least size of any text the page draws.
 *
 * @param page - The page that has the specimen open.
 * @returns The least computed font size, in px, of a text that is on the screen.
 */
async function leastTextSize(page: Page): Promise<number> {
  return page.evaluate(() => {
    const sizes: number[] = []
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    // Each run of text with a letter in it, in an element that is drawn
    for (let node = texts.nextNode(); node !== null; node = texts.nextNode()) {
      const holder = node.parentElement
      // Only text that has a letter and is drawn counts
      if (
        holder !== null &&
        /\S/u.test(node.textContent ?? '') &&
        holder.getClientRects().length > 0
      ) {
        sizes.push(parseFloat(getComputedStyle(holder).fontSize))
      }
    }
    return Math.min(...sizes)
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

/** The cards of a grid, as the rows they stand in: for each row its left edge, its right edge and the gaps inside it. */
interface CardRow {
  readonly left: number
  readonly right: number
  readonly gaps: number[]
  readonly cards: number
}

/**
 * Reads how the cards of the page's grid stand in rows, so that a row that leaves a half of itself empty shows.
 *
 * @param page - The page that has the specimen open.
 * @returns The rows from the top, and the grid's own left and right edges.
 */
async function cardRowsOf(
  page: Page,
): Promise<{ grid: { left: number; right: number }; rows: CardRow[] }> {
  return page.evaluate(() => {
    const grid = document.querySelector('.grid')
    // A page with no grid is a fault of the page, and a read of nothing would pass
    if (grid === null) {
      throw new Error('The page has no grid of cards.')
    }
    const frame = grid.getBoundingClientRect()
    const byTop = new Map<number, DOMRect[]>()
    // Each card, put with the cards that stand at its height
    for (const card of grid.querySelectorAll(':scope > .cell')) {
      const box = card.getBoundingClientRect()
      const row = byTop.get(Math.round(box.top))
      // The first card of a row opens it, the others join it
      if (row === undefined) {
        byTop.set(Math.round(box.top), [box])
      } else {
        row.push(box)
      }
    }
    const rows = [...byTop.entries()]
      .sort(([topA], [topB]) => topA - topB)
      .map(([, boxes]) => {
        const sorted = boxes.sort((first, second) => first.left - second.left)
        return {
          left: sorted[0]?.left ?? 0,
          right: sorted.at(-1)?.right ?? 0,
          gaps: sorted
            .slice(1)
            .map((box, at) => box.left - (sorted[at]?.right ?? 0)),
          cards: sorted.length,
        }
      })
    return { grid: { left: frame.left, right: frame.right }, rows }
  })
}

/**
 * Lists the rules of the specimen's own style that break the site's rules of the pointer and of motion: a `:hover`
 * that is not inside `(hover: hover)`, and a transition, an animation or a give (`scale`) that is not inside
 * `(prefers-reduced-motion: no-preference)`.
 *
 * @param page - The page that has the specimen open.
 * @returns One line for each rule that breaks one, empty when none does.
 */
async function unguardedRules(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    /**
     * Visits the rules of a list, and the rules inside the at-rules it holds, with the conditions they stand under.
     *
     * @param rules - A sheet's rules or an at-rule's.
     * @param under - The conditions of the at-rules on the way down.
     */
    const visit = (rules: CSSRuleList, under: string): void => {
      // Each rule: a style rule is judged, an at-rule is entered
      for (const rule of Array.from(rules)) {
        // A style rule of the specimen is judged, an at-rule is entered
        if (
          rule instanceof CSSStyleRule &&
          /(^|[\s,])\.sp\b/u.test(rule.selectorText)
        ) {
          const moves = ['transition-property', 'animation-name', 'scale'].some(
            (name) => rule.style.getPropertyValue(name) !== '',
          )
          // A hover rule must stand inside (hover: hover)
          if (
            rule.selectorText.includes(':hover') &&
            !under.includes('hover: hover')
          ) {
            found.push(`hover outside (hover: hover): ${rule.selectorText}`)
          }
          // A movement must stand inside no-preference
          if (moves && !under.includes('no-preference')) {
            found.push(`motion outside no-preference: ${rule.selectorText}`)
          }
        } else if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) {
          const condition =
            'conditionText' in rule ? String(rule.conditionText) : ''
          visit(rule.cssRules, `${under} ${condition}`)
        }
      }
    }
    // Each sheet of the page
    for (const sheet of Array.from(document.styleSheets)) {
      visit(sheet.cssRules, '')
    }
    return found
  })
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
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) =>
    parseInt(hex.slice(at, at + 2), 16),
  )
  return `rgb(${String(red)}, ${String(green)}, ${String(blue)})`
}

/**
 * Computes the WCAG contrast ratio of two colours written as hex values.
 *
 * @param first - One colour, `#rrggbb`.
 * @param second - The other.
 * @returns The ratio, 1 to 21, unrounded.
 */
function contrastOf(first: string, second: string): number {
  /**
   * Computes the relative luminance of a colour.
   *
   * @param hex - `#rrggbb`.
   * @returns Its luminance, 0 to 1.
   */
  const luminance = (hex: string): number => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
      const channel = parseInt(hex.slice(at, at + 2), 16) / 255
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort(
    (one, other) => other - one,
  )
  return (lighter + 0.05) / (darker + 0.05)
}

// ---------------------------------------------------------------------------------------------------------------
// What every one of the eight pages holds
// ---------------------------------------------------------------------------------------------------------------

for (const { id, name } of PAGES) {
  // protects=no sentence, token or number of a colour specimen breaks inside a word, nothing sideways-scrolls and no text is under 12 px, in the stage's window, a phone, a tablet and a laptop; fails_when=a hex value, a role name, a degree or a number of a ramp is drawn on two lines, or the page is wider than its window, or a label is set smaller than 12 px; no_claim=the stage that frames the specimen
  test(`${name}: no word breaks inside, nothing scrolls sideways and no text is under 12 px in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)

    // Act
    const readings = await inEachWindow(page, async () => ({
      broken: await wordsOnTwoLines(page),
      sideways: await scrollsSideways(page),
      small: (await leastTextSize(page)) < 12,
    }))

    // Assert
    const whole = { broken: [], sideways: false, small: false }
    expect(readings).toEqual({
      342: whole,
      390: whole,
      768: whole,
      1280: whole,
    })
  })

  // protects=the cards of the grid stand in whole rows: the cards of a row reach from the grid's left edge to its right edge with the grid's gap between them, so that no half of a row stands empty; fails_when=one card stands alone in a half row with room beside it; no_claim=the height of a card, which a card beside a taller one may leave to its words
  test(`${name}: the cards of each row reach from edge to edge of the grid in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)

    // Act
    const readings = await inEachWindow(page, async () => {
      const { grid, rows } = await cardRowsOf(page)
      return rows.map((row) => ({
        fromEdge: Math.abs(row.left - grid.left) < 1,
        toEdge: Math.abs(row.right - grid.right) < 1,
        gapsAre16: row.gaps.every((gap) => Math.abs(gap - 16) < 1),
      }))
    })

    // Assert
    for (const width of WINDOWS) {
      expect(
        (readings[width] ?? []).every(
          (row) => row.fromEdge && row.toEdge && row.gapsAre16,
        ),
        `a row of the grid leaves room empty at ${String(width)} px`,
      ).toBe(true)
    }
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

for (const { id, name, kind, options } of PAGES) {
  // protects=each option of the page is chosen by a click and redraws the page, and axe finds no violation in the page for any option; fails_when=a click leaves the option unchosen, two options paint the same page, or an option's state has a violation of axe; no_claim=the words of each state, which the specs of the findings read
  test(`${name}: a click on each option chooses it, paints a page of its own and leaves axe nothing to report`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, id)
    const pictures: Buffer[] = []
    const violations: Record<string, string[]> = {}

    // Act
    // Each option in turn: chosen, drawn and checked
    for (const words of options) {
      await optionOf(page, words).click()
      await expect(radioOf(page, words)).toBeChecked()
      pictures.push(await page.locator('.sp').screenshot())
      violations[words] = (await axeResultsOf(page)).violations.map(
        (violation) => violation.id,
      )
    }

    // Assert
    expect(violations).toEqual(
      Object.fromEntries(options.map((words) => [words, []])),
    )
    // Every picture differs from the pictures of the other options
    for (const [at, picture] of pictures.entries()) {
      expect(
        pictures.some(
          (other, otherAt) => otherAt !== at && other.equals(picture),
        ),
        `${options[at] ?? ''} paints the same page as another option`,
      ).toBe(false)
    }
  })

  // protects=the keyboard reaches the choice with a 3 px ring on it, and an arrow key moves the choice to the next option, which is checked, focused and lit; fails_when=Tab skips the choice, the first option shows no ring, or an arrow key leaves the choice where it was; no_claim=the ring on an option reached by an arrow key, which WebKit does not draw for any radio button, and the ring's colour against the page, which axe reads
  test(`${name}: Tab reaches the choice with a 3 px ring and an arrow key moves it to the next option`, async ({
    page,
  }) => {
    // Arrange
    // The lit border is read at its end, not half way through its fade
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, id)
    const [first = '', second = ''] = options

    // Act
    await pressTabToControl(page)
    const onFirst = await page.evaluate(() =>
      document.activeElement?.getAttribute('type'),
    )
    const ringOnFirst = await faceOf(kind, optionOf(page, first)).evaluate(
      (face) => {
        const style = getComputedStyle(face)
        return `${style.outlineStyle} ${style.outlineWidth}`
      },
    )
    await page.keyboard.press('ArrowDown')

    // Assert
    expect(onFirst).toBe('radio')
    expect(ringOnFirst).toBe('solid 3px')
    await expect(radioOf(page, second)).toBeChecked()
    await expect(radioOf(page, second)).toBeFocused()
    // WebKit moves the focus between the buttons of a group by an arrow key without :focus-visible, so the chosen option
    // is read by its lit border, which every engine draws
    const borderOnSecond = await faceOf(kind, optionOf(page, second)).evaluate(
      (face) => getComputedStyle(face).borderTopColor,
    )
    expect(borderOnSecond).toBe('rgb(124, 183, 255)')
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
      const option = optionOf(page, options[1] ?? '')
      const face = faceOf(kind, option)

      // Act
      await option.hover()
      await page.mouse.down()
      const pressed = await face.evaluate((element) => ({
        shade: getComputedStyle(element).filter,
        give: getComputedStyle(element.querySelector('span') ?? element).scale,
      }))
      await page.mouse.up()

      // Assert
      expect(pressed.shade).toBe('brightness(0.82)')
      expect(pressed.give).toBe(motion === 'reduce' ? 'none' : '0.96')
    })
  }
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
      const taken: string[] = []
      // Each option in turn
      for (const words of options) {
        await optionOf(page, words).tap()
        // A tap that chose the option is counted
        if (await radioOf(page, words).isChecked()) {
          taken.push(words)
        }
      }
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

/** What each scheme of the page prints for its six roles, in the page's order: the role, its value and its contrast. */
const SCHEMES: Record<string, readonly (readonly [string, string, string])[]> =
  {
    Light: [
      ['surface', '#f7f5ef', 'background'],
      ['on-surface', '#1d1b16', '15.78 to 1 on surface'],
      ['outline', '#6b6a64', '4.98 to 1 on surface'],
      ['error', '#b42318', '6.03 to 1 on surface'],
      ['primary', '#1f5fd1', '5.33 to 1 on surface'],
      ['on-primary', '#ffffff', '5.81 to 1 on primary'],
    ],
    Dark: [
      ['surface', '#16181d', 'background'],
      ['on-surface', '#e8e9ee', '14.65 to 1 on surface'],
      ['outline', '#8b8f9a', '5.49 to 1 on surface'],
      ['error', '#ff8a80', '7.78 to 1 on surface'],
      ['primary', '#8fb4ff', '8.58 to 1 on surface'],
      ['on-primary', '#0b2a63', '6.65 to 1 on primary'],
    ],
    'High contrast': [
      ['surface', '#000000', 'background'],
      ['on-surface', '#ffffff', '21.00 to 1 on surface'],
      ['outline', '#ffffff', '21.00 to 1 on surface'],
      ['error', '#ffb4ab', '12.37 to 1 on surface'],
      ['primary', '#9ec1ff', '11.53 to 1 on surface'],
      ['on-primary', '#000000', '11.53 to 1 on primary'],
    ],
  }

// protects=every role name and every hex value of the three schemes is drawn on one line in the stage's window, a phone, a tablet and a laptop, and each value stands at least 16 px from its role's name; fails_when=a hex value breaks mid-token (#f7f5e / f), on-surface breaks after its hyphen, or a name ends 6 to 8 px from its value; no_claim=the contrast column, which the next tests read
test('color role: each role name and hex value stands on one line, 16 px or more apart, in every scheme and every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-role--schemes')

  // Act
  const readings = await inEachWindow(page, async () => {
    const found: Record<string, { broken: string[]; closest: number }> = {}
    // Each scheme in turn
    for (const scheme of Object.keys(SCHEMES)) {
      await optionOf(page, scheme).click()
      const broken: string[] = []
      let closest = Infinity
      // Each role of the scheme: its name and its value, and how far apart they stand
      for (const row of await page.locator('.roles:visible > div').all()) {
        const nameLines = await lineBoxesOf(row.locator('dt'))
        const valueLines = await lineBoxesOf(row.locator('.val'))
        // A name on more than one line is broken
        if (nameLines.length !== 1) {
          broken.push(await row.locator('dt').innerText())
        }
        // A value on more than one line is broken
        if (valueLines.length !== 1) {
          broken.push(await row.locator('.val').innerText())
        }
        closest = Math.min(
          closest,
          (valueLines[0]?.left ?? 0) - (nameLines[0]?.right ?? 0),
        )
      }
      found[scheme] = { broken, closest: Math.round(closest) }
    }
    return found
  })

  // Assert
  for (const width of WINDOWS) {
    // Each scheme in turn
    for (const scheme of Object.keys(SCHEMES)) {
      const reading = readings[width]?.[scheme]
      expect(reading?.broken, `${scheme} at ${String(width)} px`).toEqual([])
      expect(
        reading?.closest,
        `${scheme} at ${String(width)} px`,
      ).toBeGreaterThanOrEqual(16)
    }
  }
})

// protects=what the page prints for each role is what a role resolves to: the printed ratios are the WCAG ratios of the printed values, and the card is painted with the printed values; fails_when=a printed value or ratio is wrong, or the card paints a colour other than the table's; no_claim=the contrast of the card's words against its panels beyond the six pairs the table prints
for (const scheme of Object.keys(SCHEMES)) {
  test(`color role, ${scheme}: the printed ratios follow from the printed values, and the card is painted with them`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'color-role--schemes')
    await optionOf(page, scheme).click()

    // Act
    const printed = await page
      .locator('.roles:visible > div')
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.querySelector('dt')?.textContent ?? '',
          row.querySelector('.val')?.textContent ?? '',
          row.querySelector('.ratio')?.textContent ?? '',
        ]),
      )
    const painted = await page.evaluate(() => {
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

    // Assert
    expect(printed).toEqual(SCHEMES[scheme])
    const values = Object.fromEntries(
      printed.map(([role, value]) => [role, value]),
    )
    const against = (role: string): string =>
      role === 'on-primary' ? (values.primary ?? '') : (values.surface ?? '')
    // Each printed ratio against the ratio of the printed values
    for (const [role, value, ratio] of printed) {
      // The surface row prints "background", not a ratio
      if (role !== 'surface') {
        const stated = Number(/^([\d.]+) to 1/u.exec(ratio ?? '')?.[1])
        expect(
          Math.abs(contrastOf(value ?? '', against(role ?? '')) - stated),
          role,
        ).toBeLessThan(0.006)
      }
    }
    expect(painted).toEqual({
      surface: rgbOfHex(values.surface ?? ''),
      onSurface: rgbOfHex(values['on-surface'] ?? ''),
      outline: rgbOfHex(values.outline ?? ''),
      error: rgbOfHex(values.error ?? ''),
      primary: rgbOfHex(values.primary ?? ''),
      onPrimary: rgbOfHex(values['on-primary'] ?? ''),
    })
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-8 (T2-2 a): the CMYK cards and bars
// ---------------------------------------------------------------------------------------------------------------

/** The four percentages each sample of the CMYK page prints, in the order C, M, Y, K. */
const INKS: Record<string, readonly number[]> = {
  Teal: [80, 10, 30, 0],
  Plum: [40, 85, 10, 20],
  Gold: [5, 30, 90, 0],
}

// protects=the key plate has a row of its own that reaches from edge to edge of the grid, with its picture and its words side by side where the grid holds two columns; fails_when=the key plate stands alone in half a row beside blank space; no_claim=the other cards' heights
test('cmyk: the key plate takes the whole of its row and stands under the two paired cards in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'cmyk--ink-and-light')

  // Act
  const readings = await inEachWindow(page, async () => {
    const { grid, rows } = await cardRowsOf(page)
    const key = await page
      .locator('.cell', { hasText: 'The key plate (K)' })
      .evaluate((card) => {
        const picture = card.querySelector('.pair')?.getBoundingClientRect()
        const words = card.querySelector('.note')?.getBoundingClientRect()
        return {
          sideBySide: (words?.left ?? 0) > (picture?.right ?? 0),
        }
      })
    return {
      rowSizes: rows.map((row) => row.cards),
      keyRowReachesBothEdges:
        rows[1] !== undefined &&
        Math.abs(rows[1].left - grid.left) < 1 &&
        Math.abs(rows[1].right - grid.right) < 1,
      sideBySide: key.sideBySide,
    }
  })

  // Assert
  expect(readings[1280]).toEqual({
    rowSizes: [2, 1, 1, 1],
    keyRowReachesBothEdges: true,
    sideBySide: true,
  })
  expect(readings[768]).toEqual({
    rowSizes: [2, 1, 1, 1],
    keyRowReachesBothEdges: true,
    sideBySide: true,
  })
  expect(readings[390]).toEqual({
    rowSizes: [1, 1, 1, 1, 1],
    keyRowReachesBothEdges: true,
    sideBySide: false,
  })
  expect(readings[342]).toEqual({
    rowSizes: [1, 1, 1, 1, 1],
    keyRowReachesBothEdges: true,
    sideBySide: false,
  })
})

// protects=each ink's bar is filled to the percentage printed beside it in every sample, and the bars move by a transform, never by their width; fails_when=a bar is filled to another share than its number, or the specimen animates width; no_claim=the bar's easing
for (const sample of Object.keys(INKS)) {
  test(`cmyk, ${sample}: each bar is filled to its printed percentage and slides by transform only`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'cmyk--ink-and-light')

    // Act
    await optionOf(page, sample).click()
    const bars = await page.locator('.bar').evaluateAll((elements) =>
      elements.map((bar) => {
        const track = bar.querySelector('.track')?.getBoundingClientRect()
        const fill = bar.querySelector('i')?.getBoundingClientRect()
        const printed = getComputedStyle(
          bar.querySelector('b') ?? bar,
        ).counterReset
        const covered = Math.min(
          Math.max((fill?.right ?? 0) - (track?.left ?? 0), 0),
          track?.width ?? 1,
        )
        return {
          printed: Number(/\d+/u.exec(printed)?.[0]),
          filled: Math.round((covered / (track?.width ?? 1)) * 100),
        }
      }),
    )

    // Assert
    expect(bars.map((bar) => bar.printed)).toEqual(INKS[sample])
    expect(bars.map((bar) => bar.filled)).toEqual(INKS[sample])
  })
}

// protects=a bar that changes with the sample moves by transform alone and keeps its box, and does not move at all for a reader who asked for reduced motion; fails_when=a bar animates width, or moves under reduced motion; no_claim=the length of the slide
for (const motion of ['no-preference', 'reduce'] as const) {
  test(`cmyk: choosing a sample moves a bar by transform alone, never its width (${motion})`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: motion })
    await openSpecimen(page, 'cmyk--ink-and-light')
    const fill = page.locator('.bar.m i')
    const widthBefore = await fill.evaluate((element) =>
      element instanceof HTMLElement ? element.offsetWidth : 0,
    )

    // Act
    await optionOf(page, 'Plum').click()
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.transitionProperty),
    )
    const widthDuring = await fill.evaluate((element) =>
      element instanceof HTMLElement ? element.offsetWidth : 0,
    )

    // Assert
    expect(widthDuring).toBe(widthBefore)
    expect(running.includes('width')).toBe(false)
    // A bar slides where motion is welcome, and stands where it is told under reduced motion
    expect(running.includes('transform')).toBe(motion === 'no-preference')
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-13 (T2-2 b): the tiers of the token
// ---------------------------------------------------------------------------------------------------------------

/** What each primitive the accent token points at prints in the tiers, and the colour the made-up screen paints with it. */
const TIERS: Record<string, readonly (readonly [string, string, string])[]> = {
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

// protects=each token of the three tiers stands on one line in every window, the three values stand in one column, and the value of a row never hangs under the tier's name; fails_when={color.accent} wraps under component, a token breaks, or the values stand at different places; no_claim=the words of the tiers' note
test('color token: every token of the tiers keeps its line and the three values stand in one column, in every primitive and every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-token--accent')

  // Act
  const readings = await inEachWindow(page, async () => {
    const found: Record<
      string,
      { broken: string[]; valueColumns: number; hangsUnderName: boolean }
    > = {}
    // Each primitive in turn
    for (const primitive of Object.keys(TIERS)) {
      await optionOf(page, primitive).click()
      const broken: string[] = []
      const valueLefts: number[] = []
      let hangsUnderName = false
      // Each row of the tiers: the name's token and the value's token
      for (const row of await page.locator('.tiers:visible > div').all()) {
        const name = await lineBoxesOf(row.locator('.name'))
        const value = await lineBoxesOf(row.locator('.value'))
        // A token on more than one line is broken
        if (name.length !== 1 || value.length !== 1) {
          broken.push(await row.innerText())
        }
        valueLefts.push(Math.round(value[0]?.left ?? 0))
        // The value is on the line below its name, or to the right of it: never left of the name's start
        hangsUnderName ||= (value[0]?.left ?? 0) < (name[0]?.left ?? 0)
      }
      found[primitive] = {
        broken,
        valueColumns: new Set(valueLefts).size,
        hangsUnderName,
      }
    }
    return found
  })

  // Assert
  for (const width of WINDOWS) {
    // Each primitive in turn
    for (const primitive of Object.keys(TIERS)) {
      expect(
        readings[width]?.[primitive],
        `${primitive} at ${String(width)} px`,
      ).toEqual({
        broken: [],
        valueColumns: 1,
        hangsUnderName: false,
      })
    }
  }
})

// protects=the tiers print the primitive the radio group names and the made-up screen is painted with the accent that primitive gives; fails_when=a tier names another primitive than the choice, or the button is painted another colour than the hex the tiers print; no_claim=the other three places that ask for the token
for (const primitive of Object.keys(TIERS)) {
  test(`color token, ${primitive}: the tiers print this primitive and the screen paints its colour`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'color-token--accent')
    await optionOf(page, primitive).click()

    // Act
    const printed = await page
      .locator('.tiers:visible > div')
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.querySelector('dt')?.textContent ?? '',
          row.querySelector('.name')?.textContent ?? '',
          row.querySelector('.value')?.textContent ?? '',
        ]),
      )
    const painted = await page.evaluate(() => ({
      button: getComputedStyle(
        document.querySelector('.m-btn') ?? document.body,
      ).backgroundColor,
      link: getComputedStyle(document.querySelector('.m-link') ?? document.body)
        .color,
      stuck: getComputedStyle(
        document.querySelector('.m-stuck') ?? document.body,
      ).backgroundColor,
    }))

    // Assert
    expect(printed).toEqual(TIERS[primitive])
    expect(painted.button).toBe(rgbOfHex(TIERS[primitive]?.[0]?.[2] ?? ''))
    expect(painted.link).toBe(painted.button)
    // The badge that reads a primitive directly stays blue
    expect(painted.stuck).toBe('rgb(31, 95, 209)')
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-vl-12 and pr187-wd-13 (T2-2 c, T2-3 c): the harmonization pairs
// ---------------------------------------------------------------------------------------------------------------

/** The lines of hue shifts each seed of the harmonization page prints. */
const SHIFTS: Record<string, readonly string[]> = {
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

// protects=the three lines of hue shifts start at the card's own left edge, like every other line of the card, in every seed and every window; fails_when=the lines start 18 px right of the card's other lines; no_claim=the numbers of the shifts, which the next test holds
test('color harmonization: the lines of hue shifts start at the card edge where its other lines start, in every seed and every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-harmonization--seeds')

  // Act
  const readings = await inEachWindow(page, async () => {
    const found: Record<string, number[]> = {}
    // Each seed in turn
    for (const seed of Object.keys(SHIFTS)) {
      await optionOf(page, seed).click()
      const card = await page
        .locator('.cell')
        .first()
        .evaluate((element) => {
          const box = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          return (
            box.left +
            parseFloat(style.borderLeftWidth) +
            parseFloat(style.paddingLeft)
          )
        })
      const heading =
        (await lineBoxesOf(page.locator('.cell h2').first()))[0]?.left ?? 0
      const starts = await page
        .locator('.shifts:visible li')
        .evaluateAll((items) =>
          items.map((item) => {
            const line = document.createRange()
            line.selectNodeContents(item)
            return line.getClientRects()[0]?.left ?? 0
          }),
        )
      // How far each line starts from the card's content edge, and from the heading above it
      found[seed] = [
        ...starts.map((left) => Math.round(left - card)),
        Math.round(heading - card),
      ]
    }
    return found
  })

  // Assert
  for (const width of WINDOWS) {
    // Each seed in turn
    for (const seed of Object.keys(SHIFTS)) {
      expect(readings[width]?.[seed], `${seed} at ${String(width)} px`).toEqual(
        [0, 0, 0, 0],
      )
    }
  }
})

// protects=each pair of chips is labelled on the picture, "As given" under the left chip and "Harmonized" under the right one, at 12 px or more, and the lines of shifts print the numbers of the chosen seed; fails_when=a pair stands with no key, a label stands under the wrong chip, or the shifts are those of another seed; no_claim=the hues the chips paint
for (const seed of Object.keys(SHIFTS)) {
  test(`color harmonization, ${seed}: each pair says "As given" and "Harmonized" under its chips, and the shifts are the seed's`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'color-harmonization--seeds')
    await optionOf(page, seed).click()

    // Act
    const pairs = await page.locator('.fig').evaluateAll((figures) =>
      figures.map((figure) => {
        const halves = [...figure.querySelectorAll('.half')]
        return {
          name: figure.querySelector('.cap')?.textContent ?? '',
          labels: halves.map(
            (half) => half.querySelector('.label')?.textContent ?? '',
          ),
          underItsChip: halves.map((half) => {
            const chip = half.querySelector('.chip')?.getBoundingClientRect()
            const label = half.querySelector('.label')
            const box = label?.getBoundingClientRect()
            return (
              Math.abs((box?.left ?? 0) - (chip?.left ?? 0)) < 1 &&
              (box?.top ?? 0) >= (chip?.bottom ?? 0) &&
              parseFloat(getComputedStyle(label ?? half).fontSize) >= 12
            )
          }),
        }
      }),
    )
    const shifts = await page
      .locator('.shifts:visible li')
      .evaluateAll((items) =>
        items.map((item) => item.textContent.replace(/\s+/gu, ' ').trim()),
      )

    // Assert
    expect(pairs).toEqual(
      ['Brand red', 'Partner green', 'Status amber'].map((name) => ({
        name,
        labels: ['As given', 'Harmonized'],
        underItsChip: [true, true],
      })),
    )
    expect(shifts).toEqual(SHIFTS[seed])
  })
}

// ---------------------------------------------------------------------------------------------------------------
// pr187-wd-12 (T2-3 a): the wheels
// ---------------------------------------------------------------------------------------------------------------

/** The wheel pages: what each option prints on the wheel, the lead first, and the word that names the lead. */
const WHEELS: Record<
  string,
  { lead: string; hues: Record<string, readonly number[]> }
> = {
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

/** What the page shows of one marker on a wheel. */
interface MarkerReading {
  /** The degree the marker's label prints. */
  readonly printed: number
  /** The angle the marker's dot stands at, clockwise from the top of the wheel, read from where it is drawn. */
  readonly angle: number
  /** How far the dot's middle lies from the wheel's middle, in px. */
  readonly radius: number
  /** The label's words. */
  readonly words: string
  /** The label's font size in px. */
  readonly size: number
  /** The dot's own width in px, which the turn of its arm does not change. */
  readonly dot: number
  /** The dot's fill. */
  readonly fill: string
  /** The box of the label's text, for what it must not cover. */
  readonly label: { left: number; right: number; top: number; bottom: number }
  /** The middle of the dot, and how far its ring and the dark halo round it reach from the middle. */
  readonly mark: { x: number; y: number; reach: number }
}

/**
 * Reads every marker that is on the wheel: where its dot stands, and what its label says.
 *
 * @param page - The page that has the specimen open.
 * @returns One reading for each marker that is drawn.
 */
async function markersOf(page: Page): Promise<MarkerReading[]> {
  return page.evaluate(() => {
    const wheel = document.querySelector('.wheel')?.getBoundingClientRect()
    // A page with no wheel is a fault of the page, and a read of nothing would pass
    if (wheel === undefined) {
      throw new Error('The page has no wheel.')
    }
    const middle = {
      x: wheel.left + wheel.width / 2,
      y: wheel.top + wheel.height / 2,
    }
    return Array.from(document.querySelectorAll('.pt'))
      .filter((marker) => marker.getClientRects().length > 0)
      .map((marker) => {
        const dotElement = marker.querySelector('.dot')
        const dot = dotElement?.getBoundingClientRect()
        const dotWidth =
          dotElement instanceof HTMLElement ? dotElement.offsetWidth : 0
        const label = marker.querySelector('.deg')
        const run = document.createRange()
        run.selectNodeContents(label ?? marker)
        const text = run.getBoundingClientRect()
        const across = (dot?.left ?? 0) + (dot?.width ?? 0) / 2 - middle.x
        const down = (dot?.top ?? 0) + (dot?.height ?? 0) / 2 - middle.y
        const words = label instanceof HTMLElement ? label.innerText : ''
        return {
          printed: Number(/(\d+)°/u.exec(words)?.[1]),
          angle: ((Math.atan2(across, -down) * 180) / Math.PI + 360) % 360,
          radius: Math.hypot(across, down),
          words: words.replace(/\s+/gu, ' ').trim(),
          size: parseFloat(getComputedStyle(label ?? marker).fontSize),
          dot: dotWidth,
          fill: getComputedStyle(marker.querySelector('.dot') ?? marker)
            .backgroundColor,
          label: {
            left: text.left,
            right: text.right,
            top: text.top,
            bottom: text.bottom,
          },
          // The halo round the ring is 2px wide
          mark: {
            x: middle.x + across,
            y: middle.y + down,
            reach: dotWidth / 2 + 2,
          },
        }
      })
  })
}

/**
 * Says whether the dots of two markers touch: the distance of their middles is less than the two reaches.
 *
 * @param first - One dot.
 * @param second - The other.
 * @returns Whether the rings, with their halos, overlap.
 */
function dotsTouch(
  first: MarkerReading['mark'],
  second: MarkerReading['mark'],
): boolean {
  return (
    Math.hypot(first.x - second.x, first.y - second.y) <
    first.reach + second.reach
  )
}

/**
 * Says whether a label's box reaches into a dot: the nearest point of the box to the dot's middle lies inside its reach.
 *
 * @param label - The box of a label's text.
 * @param dot - A dot.
 * @returns Whether the label's words lie on the dot.
 */
function labelOnDot(
  label: MarkerReading['label'],
  dot: MarkerReading['mark'],
): boolean {
  const nearestX = Math.min(Math.max(dot.x, label.left), label.right)
  const nearestY = Math.min(Math.max(dot.y, label.top), label.bottom)
  return Math.hypot(dot.x - nearestX, dot.y - nearestY) < dot.reach
}

/**
 * Says whether two boxes cover each other, with a pixel to spare.
 *
 * @param first - One box.
 * @param second - The other.
 * @returns Whether they overlap by more than a pixel each way.
 */
function covers(
  first: { left: number; right: number; top: number; bottom: number },
  second: { left: number; right: number; top: number; bottom: number },
): boolean {
  return (
    first.left < second.right - 1 &&
    second.left < first.right - 1 &&
    first.top < second.bottom - 1 &&
    second.top < first.bottom - 1
  )
}

// Each wheel page in turn
for (const [id, { lead, hues }] of Object.entries(WHEELS)) {
  const name = pageOf(id).name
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
      const markers = await markersOf(page)
      const [first, ...added] = markers

      // Assert
      expect(
        markers
          .map((marker) => marker.printed)
          .sort((one, other) => one - other),
      ).toEqual([...degrees].sort((one, other) => one - other))
      // Each marker's angle against the degree it prints, and the radius they share
      for (const marker of markers) {
        const gap = Math.abs(
          ((marker.angle - marker.printed + 540) % 360) - 180,
        )
        expect(
          gap,
          `${marker.words} is drawn ${gap.toFixed(2)} degrees from its label`,
        ).toBeLessThan(0.6)
        expect(
          Math.abs(marker.radius - (markers[0]?.radius ?? 0)),
        ).toBeLessThan(0.6)
        expect(marker.size).toBeGreaterThanOrEqual(12)
      }
      // The lead is first in the page, says its name, and is a larger solid disc
      expect(first?.words.startsWith(lead)).toBe(true)
      expect(first?.printed).toBe(degrees[0])
      // Each added hue is read against the lead
      for (const other of added) {
        expect(other.words).toBe(`${String(other.printed)}°`)
        expect(first?.dot ?? 0).toBeGreaterThan(other.dot * 1.3)
        expect(first?.fill).toBe('rgb(245, 245, 245)')
        expect(other.fill).not.toBe('rgb(245, 245, 245)')
      }
      // No label lies on another label or on a dot
      for (const [at, marker] of markers.entries()) {
        // Each marker against every marker after it
        for (const [otherAt, other] of markers.entries()) {
          // A pair is judged once, and a label against every dot
          if (otherAt > at) {
            expect(
              covers(marker.label, other.label),
              `${marker.words} and ${other.words}`,
            ).toBe(false)
            expect(
              dotsTouch(marker.mark, other.mark),
              `${marker.words} and ${other.words}`,
            ).toBe(false)
          }
          expect(
            labelOnDot(marker.label, other.mark),
            `${marker.words} on ${other.words}`,
          ).toBe(false)
        }
      }
    })
  }

  // protects=every label of the wheel lies inside its card and the window in every window; fails_when=a label is cut off by the card's edge or leaves the window; no_claim=the words of the label
  test(`${name}: every degree on the wheel lies inside its card and the window in a 342, 390, 768 and 1280 px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id)
    const [option = ''] = Object.keys(hues)

    // Act
    const readings = await inEachWindow(page, async () => {
      const found: Record<string, boolean> = {}
      // Each option in turn: the lead's label is the widest
      for (const words of Object.keys(hues)) {
        await optionOf(page, words).click()
        const card = await page.locator('.wheel-cell').evaluate((element) => {
          const box = element.getBoundingClientRect()
          return {
            left: box.left,
            right: box.right,
            top: box.top,
            bottom: box.bottom,
          }
        })
        found[words] = (await markersOf(page)).every(
          (marker) =>
            marker.label.left >= card.left &&
            marker.label.right <= card.right &&
            marker.label.top >= card.top &&
            marker.label.bottom <= card.bottom,
        )
      }
      return found
    })

    // Assert
    for (const width of WINDOWS) {
      expect(
        Object.values(readings[width] ?? {}).every(Boolean),
        `a label leaves its card at ${String(width)} px (${option})`,
      ).toBe(true)
    }
  })
}

// protects=the card of the colours a harmony rule gives is as tall as its own words, and each chip says the degree of its hue or the lightness of its step; fails_when=the card is stretched about 144 px past its last line, or a chip carries no number; no_claim=the wheel card's height
test('color harmony: the card of the colours the rule gives is sized to its words, and each chip says its degree', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-harmony--rules')

  // Act
  const readings: Record<
    string,
    { empty: number; tags: string[]; hues: string[] }
  > = {}
  // Each rule in turn, in the two widths where the cards stand side by side
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    // Each rule in turn
    for (const rule of Object.keys(
      WHEELS['color-harmony--rules']?.hues ?? {},
    )) {
      await optionOf(page, rule).click()
      readings[`${rule} at ${String(width)}`] = await page
        .locator('.fit')
        .evaluate((card) => {
          const last = card.lastElementChild?.getBoundingClientRect()
          const box = card.getBoundingClientRect()
          const style = getComputedStyle(card)
          const chips = [...card.querySelectorAll('.sw')].filter(
            (swatch) => swatch.getClientRects().length > 0,
          )
          return {
            empty: Math.round(
              box.bottom -
                parseFloat(style.paddingBottom) -
                parseFloat(style.borderBottomWidth) -
                (last?.bottom ?? 0),
            ),
            tags: chips.map(
              (swatch) => swatch.querySelector('.tag')?.textContent ?? '',
            ),
            hues: chips.map((swatch) => {
              const hue = getComputedStyle(
                swatch.querySelector('.chip') ?? swatch,
              )
                .getPropertyValue('--h')
                .trim()
              return hue === '' ? 'lightness' : `${hue}°`
            }),
          }
        })
    }
  }

  // Assert
  for (const [reading, { empty, tags, hues }] of Object.entries(readings)) {
    expect(
      empty,
      `${reading} leaves ${String(empty)} px empty under its note`,
    ).toBeLessThanOrEqual(1)
    // A chip of a hue says its degree; a chip of a lightness says its step
    expect(
      tags.every((tag, at) =>
        hues[at] === 'lightness' ? /^L 0\.\d\d$/u.test(tag) : tag === hues[at],
      ),
      reading,
    ).toBe(true)
  }
})

// ---------------------------------------------------------------------------------------------------------------
// pr187-wd-13 (T2-3 b): the ramp
// ---------------------------------------------------------------------------------------------------------------

// protects=the eleven step numbers stand under their own chips at 12 px or more, none over another, in every window; fails_when=a step number is 11 px, is squeezed to a fragment, or stands under another chip; no_claim=the colour of the chips
test('color ramp: the eleven step numbers are at least 12 px, each under its own chip and none over another, in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-ramp--steps')

  // Act
  const readings = await inEachWindow(page, async () =>
    page.evaluate(() => {
      const chips = [
        ...document.querySelectorAll('.cell.wide .ramp > span'),
      ].map((chip) => chip.getBoundingClientRect())
      const labels = [...document.querySelectorAll('.labels span')].map(
        (label) => ({
          words: label.textContent ?? '',
          size: parseFloat(getComputedStyle(label).fontSize),
          box: label.getBoundingClientRect(),
          pieces: label.getClientRects().length,
        }),
      )
      return {
        words: labels.map((label) => label.words),
        leastSize: Math.min(...labels.map((label) => label.size)),
        offCentre: Math.max(
          ...labels.map((label, at) =>
            Math.abs(
              label.box.left +
                label.box.width / 2 -
                ((chips[at]?.left ?? 0) + (chips[at]?.width ?? 0) / 2),
            ),
          ),
        ),
        pieces: Math.max(...labels.map((label) => label.pieces)),
        overlaps: labels.some((label, at) =>
          labels.some(
            (other, otherAt) =>
              otherAt > at &&
              label.box.left < other.box.right &&
              other.box.left < label.box.right &&
              label.box.top < other.box.bottom &&
              other.box.top < label.box.bottom,
          ),
        ),
      }
    }),
  )

  // Assert
  for (const width of WINDOWS) {
    const reading = readings[width]
    expect(reading?.words, `${String(width)} px`).toEqual([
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
    ])
    expect(reading?.leastSize, `${String(width)} px`).toBeGreaterThanOrEqual(12)
    expect(reading?.offCentre, `${String(width)} px`).toBeLessThan(2)
    expect(reading?.pieces, `${String(width)} px`).toBe(1)
    expect(reading?.overlaps, `${String(width)} px`).toBe(false)
  }
})

// protects=the stack of three hues names each of its rows (Slate, Indigo, Amber, in colour and in greyscale) and numbers each of its six columns (50, 200, 400, 600, 800, 950) over the chip it belongs to; fails_when=a row has no hue name, a column no step number, or a number stands over another column; no_claim=the hue the rows paint
test('color ramp: each row of the stack names its hue and each column carries its step number, in every window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'color-ramp--steps')

  // Act
  const readings = await inEachWindow(page, async () =>
    page.evaluate(() => {
      const rows = [...document.querySelectorAll('.stack .line')].slice(1)
      const head = [...document.querySelectorAll('.stack .cols span')]
      const first = document.querySelector('.stack .line .ramp')
      const chips = [...(first?.children ?? [])].map((chip) =>
        chip.getBoundingClientRect(),
      )
      return {
        hues: rows.map((row) => row.querySelector('.hue')?.textContent ?? ''),
        steps: head.map((step) => step.textContent ?? ''),
        stepsOffCentre: Math.max(
          ...head.map((step, at) => {
            const box = step.getBoundingClientRect()
            return Math.abs(
              box.left +
                box.width / 2 -
                ((chips[at]?.left ?? 0) + (chips[at]?.width ?? 0) / 2),
            )
          }),
        ),
        namesBesideRow: rows.every((row) => {
          const name = row.querySelector('.hue')?.getBoundingClientRect()
          const ramp = row.querySelector('.ramp')?.getBoundingClientRect()
          return (
            (name?.right ?? 0) <= (ramp?.left ?? 0) &&
            Math.abs(
              (name?.top ?? 0) +
                (name?.height ?? 0) / 2 -
                ((ramp?.top ?? 0) + (ramp?.height ?? 0) / 2),
            ) < 3
          )
        }),
        leastSize: Math.min(
          ...[
            ...document.querySelectorAll(
              '.stack .hue, .stack .cols span, .stack .group',
            ),
          ]
            .filter((word) => (word.textContent ?? '') !== '')
            .map((word) => parseFloat(getComputedStyle(word).fontSize)),
        ),
      }
    }),
  )

  // Assert
  for (const width of WINDOWS) {
    const reading = readings[width]
    expect(reading?.hues, `${String(width)} px`).toEqual([
      'Slate',
      'Indigo',
      'Amber',
      'Slate',
      'Indigo',
      'Amber',
    ])
    expect(reading?.steps, `${String(width)} px`).toEqual([
      '50',
      '200',
      '400',
      '600',
      '800',
      '950',
    ])
    expect(reading?.stepsOffCentre, `${String(width)} px`).toBeLessThan(2)
    expect(reading?.namesBesideRow, `${String(width)} px`).toBe(true)
    expect(reading?.leastSize, `${String(width)} px`).toBeGreaterThanOrEqual(12)
  }
})
