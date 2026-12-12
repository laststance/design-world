import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { srgb8ToOklch } from '../../lib/oklch-gamut.ts'
import type { Oklch } from '../../lib/oklch-gamut.ts'
import { maxTurnDegrees } from '../../lib/spectral-locus.ts'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { paintedRgbOf, paintedRgbOfColour } from './painted-colour.ts'
import type { PaintedRgb } from './painted-colour.ts'
import { pressTabToControl } from './tab-key.ts'

/** The variant of the chroma ladder, and its specimen page. */
const CHROMA_PAGE = 'chroma--chroma-ladder'

/** The variant of the colour gamut diagram, and its specimen page. */
const GAMUT_PAGE = 'color-gamut--triangles'

/**
 * The windows a specimen holds in: the stage's own window on a phone (342), a phone (390), a tablet (768) and a
 * laptop (1280).
 */
const WINDOWS = [342, 390, 768, 1280]

/** The four hues of the chroma ladder, with the OKLCH hue each one asks for. */
const HUES = [
  { name: 'Blue', hue: 250 },
  { name: 'Green', hue: 150 },
  { name: 'Magenta', hue: 340 },
  { name: 'Orange', hue: 55 },
]

/** The most that the painted chroma of a swatch may lie from the chroma the page names: the issue's 0.004. */
const CHROMA_TOLERANCE = 0.004

/** The most that the painted chroma may lie from a number the page rounds to two places: half a hundredth, and a little. */
const ROUNDED_CHROMA_TOLERANCE = 0.006

/** The most that a painted hue may lie from the hue the page names: one degree. */
const HUE_TOLERANCE_DEGREES = 1

/** The sharpest turn a smooth outline may take between two of 1,024 steps along its body; the earlier polyline turned by 73. */
const MAX_TURN_DEGREES = 6

/** The sharpest turn a joint of the outline may make between chords of 0.004 units: a smooth joint turns by a few degrees at most in the three engines, a corner of the earlier polyline by up to 73. */
const MAX_JOINT_TURN_DEGREES = 5

/**
 * Opens a specimen page in a window of a given width and waits until the specimen runs: a read taken before that
 * would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 * @param width - The window's width in CSS px.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  width = 1280,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  // A box that the page's faces size must be read once they are there
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads the colour a swatch is painted, as OKLCH.
 *
 * @param target - The swatch.
 * @returns The painted colour's lightness, chroma and hue.
 */
async function paintedOklchOf(target: Locator): Promise<Oklch> {
  return srgb8ToOklch(await paintedRgbOf(target))
}

/** What a swatch of a row says in its tags and what it is painted. */
interface SwatchReading {
  /** The numbers of the swatch's tags, in order: the lightness and then the chroma, or the chroma alone. */
  readonly tagged: readonly number[]
  /** The colour the browser paints at the middle of the swatch. */
  readonly painted: Oklch
}

/**
 * Reads each swatch of a row: the numbers its tags print and the colour it is painted. The swatches are read one after
 * the other, since each read scrolls the page to the swatch and takes a picture of it.
 *
 * @param items - The list items of the row, each holding a `.swatch` and its `.tag` elements.
 * @returns One reading for each item, in order.
 */
async function readSwatches(items: Locator): Promise<SwatchReading[]> {
  const readings: SwatchReading[] = []
  // One item at a time, in the order of the row
  for (const item of await items.all()) {
    const tags = await item.locator('.tag').allTextContents()
    readings.push({
      tagged: tags.map((text) => numberOfTag(text)),
      painted: await paintedOklchOf(item.locator('.swatch')),
    })
  }
  return readings
}

/**
 * Finds the largest of a list of differences, as a number a test can bound.
 *
 * @param pairs - The two numbers of each pair.
 * @returns The largest absolute difference between the two numbers of a pair.
 */
function largestGap(pairs: readonly (readonly [number, number])[]): number {
  return Math.max(...pairs.map(([first, second]) => Math.abs(first - second)))
}

/**
 * Measures how far apart two hues lie on the colour circle.
 *
 * @param first - A hue in degrees.
 * @param second - Another hue in degrees.
 * @returns The distance in degrees, 0 to 180.
 */
function hueDistance(first: number, second: number): number {
  return Math.abs(((first - second + 540) % 360) - 180)
}

/**
 * Finds the largest difference between two painted colours in any one channel.
 *
 * @param first - A painted colour.
 * @param second - Another painted colour.
 * @returns The largest difference, 0 to 255.
 */
function channelDifference(first: PaintedRgb, second: PaintedRgb): number {
  return Math.max(
    Math.abs(first[0] - second[0]),
    Math.abs(first[1] - second[1]),
    Math.abs(first[2] - second[2]),
  )
}

/**
 * Reads the number that follows a letter in a tag of the page, such as `C 0.10` or `L 0.40`.
 *
 * @param text - The tag's text.
 * @returns The number after the letter and its space.
 * @throws When the text is no letter and a number.
 */
function numberOfTag(text: string | null): number {
  const matched = /^[A-Z] (\d+(?:\.\d+)?)$/u.exec(text?.trim() ?? '')
  // A tag of another shape is a fault of the page, and a test that read it as 0 would pass on nothing
  if (matched === null) {
    throw new Error(`The tag "${text ?? ''}" is no letter and a number.`)
  }
  return Number(matched[1])
}

/**
 * Reads the chroma that the words under the last swatch print, such as `Beyond sRGB: paints C 0.20`.
 *
 * @param text - The words.
 * @returns The number after the last `C `.
 * @throws When the words end in no such number.
 */
function chromaPrintedIn(text: string | null): number {
  const matched = /C (\d+\.\d+)$/u.exec(text?.trim() ?? '')
  // Words of another shape are a fault of the page, and a test that read them as 0 would pass on nothing
  if (matched === null) {
    throw new Error(`The words "${text ?? ''}" print no chroma.`)
  }
  return Number(matched[1])
}

/**
 * Reads the red, green and blue from the text of a colour the page prints, such as `rgb(0 203 0)`.
 *
 * @param text - The printed colour.
 * @returns The three channels.
 * @throws When the text is no `rgb()` colour of three numbers.
 */
function rgbOfText(text: string | null): PaintedRgb {
  const matched = /^rgb\((\d+) (\d+) (\d+)\)$/u.exec(text?.trim() ?? '')
  // A colour of another shape is a fault of the page
  if (matched === null) {
    throw new Error(`The text "${text ?? ''}" is no rgb() colour.`)
  }
  return [Number(matched[1]), Number(matched[2]), Number(matched[3])]
}

/**
 * Takes the transitions off the specimen, so that a pressed control shows its pressed values at once: WebKit lets go of
 * `:active` about 0.2 s into a press that is held, before a transition of 0.15 s has settled, and a read that waited for
 * the end of the fade would read a released control. What is read after this is the value each rule gives, not the fade
 * to it (the fade has a test of its own).
 *
 * @param page - The page with the specimen open.
 */
async function stopTransitions(page: Page): Promise<void> {
  await page.addStyleTag({
    content:
      '.sp *, .sp *::before, .sp *::after { transition: none !important; }',
  })
}

/**
 * Lists the rows that a set of boxes stand in: how many boxes share each distinct top, from the top row down.
 *
 * @param locator - The boxes.
 * @returns For six swatches in 3 and 3, `[3, 3]`.
 */
async function rowsOf(locator: Locator): Promise<number[]> {
  const tops = await locator.evaluateAll((elements) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().top)),
  )
  const counts = new Map<number, number>()
  // Count the boxes of each distinct top
  for (const top of tops) {
    counts.set(top, (counts.get(top) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort(([topA], [topB]) => topA - topB)
    .map(([, count]) => count)
}

/** The rules of the specimen's style, each with the conditions of the at-rules that hold it, as the page's CSS object model gives them. */
interface StyleRuleReading {
  readonly selector: string
  readonly conditions: string
  readonly moves: boolean
}

/**
 * Reads every style rule of the page's style sheets, with the conditions of the media and container rules it stands in
 * and whether it sets a transition, an animation or a give (`scale`).
 *
 * @param page - The page with the specimen open.
 * @returns One reading for each style rule of the page.
 */
async function styleRulesOf(page: Page): Promise<StyleRuleReading[]> {
  return page.evaluate(() => {
    /**
     * Says whether a rule's declarations set a movement.
     *
     * @param style - The declarations of one rule.
     * @returns Whether a transition, an animation or a scale is set.
     */
    const movesIn = (style: CSSStyleDeclaration): boolean =>
      ['transition-property', 'animation-name', 'scale'].some(
        (name) => style.getPropertyValue(name) !== '',
      )
    /**
     * Reads the condition of an at-rule: the media query or the container query it holds its rules under.
     *
     * @param rule - An at-rule.
     * @returns Its condition's text, empty for an at-rule that has none.
     */
    const conditionOf = (rule: CSSRule): string =>
      'conditionText' in rule && typeof rule.conditionText === 'string'
        ? rule.conditionText
        : ''
    /**
     * Reads the style rules of a list of rules, going down into the at-rules that hold others.
     *
     * @param rules - The rules of a sheet or of an at-rule.
     * @param conditions - The conditions of the at-rules on the way down.
     * @returns The readings of every style rule below.
     */
    const read = (rules: CSSRuleList, conditions: string): StyleRuleReading[] =>
      Array.from(rules).flatMap((rule) => {
        // A style rule is read as it stands
        if (rule instanceof CSSStyleRule) {
          return [
            {
              selector: rule.selectorText,
              conditions,
              moves: movesIn(rule.style),
            },
          ]
        }
        // An at-rule that holds rules is entered with its own condition added
        if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) {
          return read(rule.cssRules, `${conditions} ${conditionOf(rule)}`)
        }
        return []
      })
    return Array.from(document.styleSheets).flatMap((sheet) =>
      read(sheet.cssRules, ''),
    )
  })
}

/** The selectors of the specimen's own rules: those that name its root class `.sp`, and no other class that starts with it. */
const SPECIMEN_SELECTOR = /(^|[^\w-])\.sp(?![\w-])/u

/**
 * Finds the rules of the specimen that break one of the motion and pointer rules of the site: a `:hover` rule outside
 * `(hover: hover)`, and a transition, an animation or a give (`scale`) outside `(prefers-reduced-motion:
 * no-preference)`.
 *
 * @param page - The page with the specimen open.
 * @returns One line for each rule that breaks a rule, empty when none does.
 */
async function ruleBreaksOf(page: Page): Promise<string[]> {
  const rules = (await styleRulesOf(page)).filter(({ selector }) =>
    SPECIMEN_SELECTOR.test(selector),
  )
  const hoverBreaks = rules
    .filter(
      ({ selector, conditions }) =>
        selector.includes(':hover') && !conditions.includes('hover: hover'),
    )
    .map(({ selector }) => `hover outside (hover: hover): ${selector}`)
  const motionBreaks = rules
    .filter(
      ({ moves, conditions }) => moves && !conditions.includes('no-preference'),
    )
    .map(({ selector }) => `motion outside no-preference: ${selector}`)
  return [...hoverBreaks, ...motionBreaks]
}

/**
 * Finds the smallest font size of any text the specimen draws.
 *
 * @param page - The page with the specimen open.
 * @returns The least computed size in px among the elements that hold text and are drawn.
 */
async function smallestTextOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    let smallest = Infinity
    // Each element of the specimen that holds a text of its own
    for (const element of Array.from(document.querySelectorAll('.sp *'))) {
      const holdsText = Array.from(element.childNodes).some(
        (node) =>
          node.nodeType === Node.TEXT_NODE &&
          (node.textContent ?? '').trim() !== '',
      )
      // An element that is not drawn (a hidden sentence) shows no text
      if (holdsText && element.getClientRects().length > 0) {
        smallest = Math.min(
          smallest,
          parseFloat(getComputedStyle(element).fontSize),
        )
      }
    }
    return smallest
  })
}

/**
 * Lists the code and numeral tags of the specimen that stand on more than one line, or reach beyond the box that holds
 * them: a token that breaks inside is read wrong.
 *
 * @param page - The page with the specimen open.
 * @returns One line for each token broken or cut, empty when none is.
 */
async function brokenTokensOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const broken: string[] = []
    // Each token the specimen sets in code
    for (const token of Array.from(
      document.querySelectorAll('.sp code, .sp .tag'),
    )) {
      // A token drawn on two lines has more than one box
      if (token.getClientRects().length > 1) {
        broken.push(`broken: ${token.textContent ?? ''}`)
      }
      const holder = token.closest('li, p, pre') ?? token.parentElement
      const box = token.getBoundingClientRect()
      const holderBox = holder?.getBoundingClientRect()
      // A token that reaches past the right edge of what holds it is cut or spills
      if (holderBox !== undefined && box.right > holderBox.right + 0.5) {
        broken.push(`past its holder: ${token.textContent ?? ''}`)
      }
    }
    return broken
  })
}

/**
 * Says whether the page scrolls sideways.
 *
 * @param page - The page.
 * @returns Whether the document is wider than the window.
 */
async function scrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
}

// ---------------------------------------------------------------------------------------------------------------
// The chroma ladder
// ---------------------------------------------------------------------------------------------------------------

// Each of the four hues gets a test of its own, so that a failure names the hue
for (const { name, hue } of HUES) {
  // protects=each swatch of the ladder of one hue is painted at the chroma its tag names, and the last at the chroma printed under it; fails_when=a swatch that is outside sRGB is named by a chroma it does not paint, or the last swatch prints a number it does not paint; no_claim=the other three hues, or a screen wider than sRGB
  test(`chroma ladder, ${name}: each swatch is painted at the chroma it names and the last paints the chroma printed under it`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CHROMA_PAGE)
    await page.locator('label.chip', { hasText: name }).click()
    const items = page.locator('.ladder li')

    // Act
    const swatches = await readSwatches(items)
    const rising = swatches.slice(0, 5)
    const last = swatches.slice(5)
    const printed = chromaPrintedIn(
      await items.nth(5).locator('.by:visible').textContent(),
    )

    // Assert
    expect(swatches.map(({ tagged }) => tagged)).toEqual([
      [0],
      [0.04],
      [0.08],
      [0.12],
      [0.16],
      [0.37],
    ])
    // The first five are inside sRGB, so each is painted as named, at lightness 0.7
    expect(
      largestGap(
        rising.map(({ painted, tagged }) => [painted.c, tagged[0] ?? 99]),
      ),
    ).toBeLessThan(CHROMA_TOLERANCE)
    expect(
      largestGap(rising.map(({ painted }) => [painted.l, 0.7])),
    ).toBeLessThan(0.01)
    // A colour with almost no chroma has no hue to read at eight bits, so the hue is read from 0.08 up
    expect(
      Math.max(
        ...rising
          .filter(({ tagged }) => (tagged[0] ?? 0) >= 0.08)
          .map(({ painted }) => hueDistance(painted.h, hue)),
      ),
    ).toBeLessThan(HUE_TOLERANCE_DEGREES)
    // The last asks for more than sRGB can show: it paints the printed chroma, which is lower, and another hue
    expect(
      largestGap(last.map(({ painted }) => [painted.c, printed])),
    ).toBeLessThan(ROUNDED_CHROMA_TOLERANCE)
    expect(Math.max(...last.map(({ painted }) => painted.c))).toBeLessThan(0.33)
    expect(
      Math.min(...last.map(({ painted }) => hueDistance(painted.h, hue))),
    ).toBeGreaterThan(2)
  })
}

// protects=the number the page states for the fixed-chroma row is the chroma its five swatches are painted at, and each swatch's lightness and hue are the ones it says; fails_when=a swatch is clipped (as the row at 0.12 was at lightness 0.30 and 0.90), so that the chroma drifts or its hue turns; no_claim=the HSL row, or why 0.10 is the largest hundredth
test('chroma ladder: the number the page states for the fixed-chroma row is the chroma all five swatches are painted at, at the lightness and the hue they say', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)
  const statedChroma = Number(
    await page.locator('[data-fixed-chroma]').textContent(),
  )

  // Act
  const row = await readSwatches(page.locator('.cell:nth-of-type(2) .row li'))
  const chromas = row.map(({ painted }) => painted.c)

  // Assert
  expect(statedChroma).toBe(0.1)
  expect(row.map(({ tagged }) => tagged)).toEqual([
    [0.4, 0.1],
    [0.5, 0.1],
    [0.6, 0.1],
    [0.7, 0.1],
    [0.8, 0.1],
  ])
  expect(
    largestGap(row.map(({ painted }) => [painted.c, statedChroma])),
  ).toBeLessThan(CHROMA_TOLERANCE)
  expect(
    largestGap(row.map(({ painted, tagged }) => [painted.l, tagged[0] ?? 99])),
  ).toBeLessThan(0.006)
  expect(
    Math.max(...row.map(({ painted }) => hueDistance(painted.h, 250))),
  ).toBeLessThan(HUE_TOLERANCE_DEGREES)
  // The chroma holds: no swatch lies more than a thousandth from another
  expect(Math.max(...chromas) - Math.min(...chromas)).toBeLessThan(0.004)
})

// protects=the limits of sRGB that the page prints are what the browser paints: a chroma a little under the limit is painted as asked, and one a little over it is not; fails_when=a printed limit is too low (the colour just under it is clipped already) or too high (the colour just over it is still painted as asked); no_claim=a screen wider than sRGB
test('chroma ladder: a chroma just under each limit the page prints is painted as asked and one well over it is clipped', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)
  const limits = await page.locator('[data-limit-at]').evaluateAll((elements) =>
    elements.map((element) => ({
      lightness: Number(element.getAttribute('data-limit-at')),
      limit: Number(element.textContent),
    })),
  )

  // Act
  const underAsked: number[] = []
  const underPainted: number[] = []
  const overAsked: number[] = []
  const overPainted: number[] = []
  // Paint a colour 0.003 under and one 0.03 over each printed limit, at hue 250
  for (const { lightness, limit } of limits) {
    const under = limit - 0.003
    const over = limit + 0.03
    underAsked.push(under)
    overAsked.push(over)
    underPainted.push(
      srgb8ToOklch(
        await paintedRgbOfColour(page, `oklch(${lightness} ${under} 250)`),
      ).c,
    )
    overPainted.push(
      srgb8ToOklch(
        await paintedRgbOfColour(page, `oklch(${lightness} ${over} 250)`),
      ).c,
    )
  }

  // Assert
  expect(limits.map(({ lightness }) => lightness)).toEqual([
    0.4, 0.5, 0.6, 0.7, 0.8, 0.3, 0.9,
  ])
  // Under the limit the chroma is painted as asked, over it the paint is another chroma
  for (let index = 0; index < limits.length; index++) {
    expect(
      Math.abs((underPainted[index] ?? 99) - (underAsked[index] ?? 0)),
    ).toBeLessThan(CHROMA_TOLERANCE)
    expect(
      Math.abs((overPainted[index] ?? 0) - (overAsked[index] ?? 0)),
    ).toBeGreaterThan(CHROMA_TOLERANCE)
  }
})

// protects=each swatch of the HSL row is painted at the lightness and chroma its tags print, and the sentence's range of chroma (0.05 to 0.15) and hue (near 250) is what the five swatches paint; fails_when=a printed number is not the painted one, the range is wrong, or the hue drifts from 250; no_claim=other HSL hues
test('chroma ladder: each swatch of the HSL row is painted at the lightness and chroma printed under it, and its chroma swings from 0.05 to 0.15 near hue 250', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)

  // Act
  const row = await readSwatches(page.locator('.cell:nth-of-type(3) .row li'))
  const chromas = row.map(({ painted }) => painted.c)

  // Assert
  expect(
    largestGap(row.map(({ painted, tagged }) => [painted.l, tagged[0] ?? 99])),
  ).toBeLessThan(ROUNDED_CHROMA_TOLERANCE)
  expect(
    largestGap(row.map(({ painted, tagged }) => [painted.c, tagged[1] ?? 99])),
  ).toBeLessThan(ROUNDED_CHROMA_TOLERANCE)
  expect(
    Math.max(...row.map(({ painted }) => hueDistance(painted.h, 250))),
  ).toBeLessThan(4)
  expect(Math.abs(Math.min(...chromas) - 0.05)).toBeLessThan(
    ROUNDED_CHROMA_TOLERANCE,
  )
  expect(Math.abs(Math.max(...chromas) - 0.15)).toBeLessThan(
    ROUNDED_CHROMA_TOLERANCE,
  )
})

// Each of the four windows gets its tests, so that a failure names the window
for (const width of WINDOWS) {
  // protects=the six swatches of the ladder never stand 4 and 2: in one row or in 3 and 3, in every window; fails_when=a rising sequence is cut in two with half of the second row empty; no_claim=the order inside a row
  test(`chroma ladder: six swatches stand in one row or in 3 and 3, never 4 and 2, in a ${String(width)} px window`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CHROMA_PAGE, width)

    // Act
    const rows = await rowsOf(page.locator('.ladder .swatch'))

    // Assert
    expect([[6], [3, 3], [2, 2, 2]]).toContainEqual(rows)
    // A wide window has room for one row of six, and a narrow one for two rows of three
    expect(rows).toEqual(width >= 768 ? [6] : [3, 3])
  })

  // protects=nothing of the chroma page sideways-scrolls, no token (a chroma, a lightness) breaks inside, and no text is under 12 px, in every window; fails_when=a tag wraps or spills past its swatch's column, the page is wider than its window or a label shrinks; no_claim=the stage's own frame
  test(`chroma ladder: holds in a ${String(width)} px window with no sideways scroll, no broken token and no text under 12 px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CHROMA_PAGE, width)

    // Act
    const sideways = await scrollsSideways(page)
    const broken = await brokenTokensOf(page)
    const smallest = await smallestTextOf(page)

    // Assert
    expect(sideways).toBe(false)
    expect(broken).toEqual([])
    expect(smallest).toBeGreaterThanOrEqual(12)
  })
}

// protects=the hue buttons and their words answer to the site's rules of the pointer and of motion: hover only under (hover: hover), motion only under no-preference, code in Geist Mono; fails_when=a hover rule stands outside its media query, a transition runs for a reader who asked for none, or code is set in the machine's face; no_claim=the stage that frames the specimen
test('chroma ladder: hover stands under (hover: hover), motion under no-preference, and the numbers are set in Geist Mono', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)

  // Act
  const breaks = await ruleBreaksOf(page)
  const tagFont = await page
    .locator('.tag')
    .first()
    .evaluate((element) => getComputedStyle(element).fontFamily)

  // Assert
  expect(breaks).toEqual([])
  expect(tagFont).toContain('Geist Mono')
  expect(tagFont).not.toContain('ui-monospace')
})

// protects=a reader who asked for reduced motion sees no transition on a hue button, and one who welcomes motion sees the 150 ms fade; fails_when=the button moves under reduced motion, or has no transition where motion is welcome; no_claim=the length of the press's give
test('chroma ladder: a hue button changes at once under reduced motion and fades over 150 ms where motion is welcome', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)
  const chipFace = page.locator('label.chip span').first()

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const welcomed = await chipFace.evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const refused = await chipFace.evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  )

  // Assert
  expect(welcomed).toContain('0.15s')
  expect(refused).toBe('0s')
})

/**
 * How many times a press is tried before it is said to show nothing: see {@link pressedLookAt}.
 */
const PRESS_TRIES = 5

/**
 * Presses the mouse on a point, reads what the pressed element shows, and lets go away from the element, so that nothing is
 * chosen.
 *
 * WebKit on the Linux runner lets go of `:active` a few tens of milliseconds after the mouse went down, on a label that holds
 * a hidden radio button (a probe of run 47614976214: pressed at the first read, not pressed at the read 50 ms later, and
 * sometimes not pressed at the first read, since the round trip of the read is as long as the press): a read that comes after
 * the let-go says nothing about the page. So a press that shows nothing is tried again, up to {@link PRESS_TRIES} times; a
 * page whose press shows nothing shows nothing every time, and fails.
 *
 * @param page - The page.
 * @param face - The part of the button that takes the shade and the give.
 * @param point - Where the mouse goes down.
 * @returns The face's `filter` and `scale` of the first press that showed a shade, or of the last press when none did.
 */
async function pressedLookAt(
  page: Page,
  face: Locator,
  point: { readonly x: number; readonly y: number },
): Promise<{ filter: string; scale: string }> {
  let look = { filter: 'none', scale: 'none' }
  // One press after another, until one is seen while it is held
  for (
    let attempt = 0;
    attempt < PRESS_TRIES && look.filter === 'none';
    attempt += 1
  ) {
    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    look = await face.evaluate((element) => ({
      filter: getComputedStyle(element).filter,
      scale: getComputedStyle(element).scale,
    }))
    await page.mouse.move(point.x + 400, point.y + 400)
    await page.mouse.up()
  }
  return look
}

// protects=a mouse press darkens a hue button for every reader and gives under it by 4 percent where motion is welcome; fails_when=a press shows nothing, or the give runs under reduced motion; no_claim=a touch press, and the fade to the pressed values (its own test)
test('chroma ladder: pressing a hue button darkens it, and gives under it only where motion is welcome', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)
  await stopTransitions(page)
  const chip = page.locator('label.chip', { hasText: 'Magenta' })
  const chipFace = chip.locator('span')
  const box = await chip.boundingBox()
  const middle = { x: (box?.x ?? 0) + 20, y: (box?.y ?? 0) + 20 }

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const pressed = await pressedLookAt(page, chipFace, middle)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reduced = await pressedLookAt(page, chipFace, middle)

  // Assert
  expect(pressed).toEqual({ filter: 'brightness(0.82)', scale: '0.96' })
  expect(reduced).toEqual({ filter: 'brightness(0.82)', scale: 'none' })
})

// protects=a hue is chosen by a click of the mouse, and the ladder paints that hue; fails_when=the click changes the mark and not the paint, or the paint and not the mark; no_claim=a keyboard or a touch choice
test('chroma ladder: a click on Green makes the ladder green and marks the button as chosen', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)
  const green = page.locator('label.chip', { hasText: 'Green' })

  // Act
  await green.click()
  const painted = await paintedOklchOf(
    page.locator('.ladder li').nth(3).locator('.swatch'),
  )

  // Assert
  await expect(page.locator('#h-green')).toBeChecked()
  expect(hueDistance(painted.h, 150)).toBeLessThan(HUE_TOLERANCE_DEGREES)
  await expect(page.locator('.by:visible')).toHaveText(
    'Beyond sRGB: paints C 0.26',
  )
})

// protects=the hue buttons work by the keyboard: Tab reaches the group, the arrow keys move between hues, and the focus is drawn as a 3 px ring; fails_when=Tab skips the group, an arrow key does not change the hue, or the focused button has no ring; no_claim=the stage's own keyboard stop, and the ring after an arrow key in WebKit, which does not match :focus-visible there
test('chroma ladder: Tab reaches the hue buttons, the arrow keys choose the next hue and the focused button shows a 3 px ring', async ({
  page,
  browserName,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)

  // Act
  await pressTabToControl(page)
  const firstFocus = await page.evaluate(() => document.activeElement?.id)
  const firstRing = await page
    .locator('#h-blue + span')
    .evaluate((element) => ({
      style: getComputedStyle(element).outlineStyle,
      width: getComputedStyle(element).outlineWidth,
    }))
  await page.keyboard.press('ArrowRight')
  const secondFocus = await page.evaluate(() => document.activeElement?.id)
  const secondRing = await page
    .locator('#h-green + span')
    .evaluate((element) => ({
      style: getComputedStyle(element).outlineStyle,
      width: getComputedStyle(element).outlineWidth,
    }))
  const painted = await paintedOklchOf(
    page.locator('.ladder li').nth(3).locator('.swatch'),
  )

  // Assert
  expect(firstFocus).toBe('h-blue')
  expect(firstRing).toEqual({ style: 'solid', width: '3px' })
  expect(secondFocus).toBe('h-green')
  expect(hueDistance(painted.h, 150)).toBeLessThan(HUE_TOLERANCE_DEGREES)
  // WebKit moves the focus along a radio group with an arrow key and does not match :focus-visible there (measured: the
  // focused radio has :focus and no :focus-visible), so the chosen button is marked by its filled ring and its border
  if (browserName === 'webkit') {
    await expect(page.locator('#h-green')).toBeChecked()
  } else {
    expect(secondRing).toEqual({ style: 'solid', width: '3px' })
  }
})

// protects=axe finds nothing in the chroma page in any of its four states, one for each hue; fails_when=a state of the page has an accessibility violation; no_claim=the page's own sweep of the arrival state
test('chroma ladder: axe finds no violation in the page for any of the four hues', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, CHROMA_PAGE)

  // Act
  const violations: string[] = []
  // Scan the arrival state (Blue) and then each other hue
  for (const { name } of HUES) {
    await page.locator('label.chip', { hasText: name }).click()
    const results = await axeResultsOf(page)
    violations.push(...results.violations.map(({ id }) => `${name}: ${id}`))
  }

  // Assert
  expect(violations).toEqual([])
})

// ---------------------------------------------------------------------------------------------------------------
// The colour gamut diagram
// ---------------------------------------------------------------------------------------------------------------

// protects=the engines paint the asked chip as the page says: the printed colour, chroma, hue and the hue's distance from the one asked are what the pixels do, in this engine; fails_when=an engine starts to map the colour (the pixels move away from the printed rgb) and the page's statement of what engines do goes stale; no_claim=a screen wider than sRGB, whose paint depends on the display
test('colour gamut: the asked chip is painted as the page says the engines paint it: clipped, with the chroma, hue and hue shift printed', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const printedRgb = rgbOfText(
    await page.locator('[data-asked-paints]').textContent(),
  )
  const printedChroma = Number(
    await page.locator('[data-asked-chroma]').textContent(),
  )
  const printedHue = Number(
    await page.locator('[data-asked-hue]').textContent(),
  )
  const printedShift = Number(
    await page.locator('[data-asked-hue-shift]').textContent(),
  )
  const paintedRgb = await paintedRgbOf(page.locator('.chip.asked'))
  const painted = srgb8ToOklch(paintedRgb)

  // Assert
  expect(printedRgb).toEqual([0, 203, 0])
  expect(channelDifference(paintedRgb, printedRgb)).toBeLessThanOrEqual(1)
  expect(Math.abs(painted.c - printedChroma)).toBeLessThan(
    ROUNDED_CHROMA_TOLERANCE,
  )
  expect(Math.abs(painted.h - printedHue)).toBeLessThan(0.5)
  expect(Math.abs(150 - painted.h - printedShift)).toBeLessThan(0.2)
})

// protects=the mapped chip is painted as the colour the CSS Color 4 method computes (rgb(0 194 72)) and the printed chroma, hue and hue shift are its pixels' own; fails_when=the chip's colour moves from the method's output or a printed number is not what its pixels do; no_claim=that an engine would paint the asked colour so
test('colour gamut: the mapped chip is painted as the CSS Color 4 method computes it, with the chroma, hue and hue shift printed', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const printedRgb = rgbOfText(
    await page.locator('[data-mapped-rgb]').textContent(),
  )
  const printedChroma = Number(
    await page.locator('[data-mapped-chroma]').textContent(),
  )
  const printedHue = Number(
    await page.locator('[data-mapped-hue]').textContent(),
  )
  const printedShift = Number(
    await page.locator('[data-mapped-hue-shift]').textContent(),
  )
  const paintedRgb = await paintedRgbOf(page.locator('.chip.mapped'))
  const painted = srgb8ToOklch(paintedRgb)

  // Assert
  expect(printedRgb).toEqual([0, 194, 72])
  expect(channelDifference(paintedRgb, [0, 194, 72])).toBeLessThanOrEqual(1)
  expect(Math.abs(painted.c - printedChroma)).toBeLessThan(
    ROUNDED_CHROMA_TOLERANCE,
  )
  expect(Math.abs(painted.h - printedHue)).toBeLessThan(0.5)
  expect(Math.abs(150 - painted.h - printedShift)).toBeLessThan(0.2)
})

// protects=the three chips order as the text now says: the clipped colour is more vivid than the mapped one, which is more vivid than the one inside, and the clipped hue lies further from the asked hue than the mapped one; fails_when=the text goes back to promising that the browser reduces chroma and keeps the hue when its paint does the opposite; no_claim=how a screen wider than sRGB paints the asked colour
test('colour gamut: the asked chip is more vivid than the mapped chip and its hue lies further from the hue asked, which is the opposite of what the old text promised', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const asked = await paintedOklchOf(page.locator('.chip.asked'))
  const mapped = await paintedOklchOf(page.locator('.chip.mapped'))
  const inside = await paintedOklchOf(page.locator('.chip.inside'))

  // Assert
  expect(asked.c).toBeGreaterThan(mapped.c)
  expect(mapped.c).toBeGreaterThan(inside.c)
  expect(hueDistance(asked.h, 150)).toBeGreaterThan(hueDistance(mapped.h, 150))
  expect(Math.abs(inside.c - 0.15)).toBeLessThan(CHROMA_TOLERANCE)
  expect(hueDistance(inside.h, 150)).toBeLessThan(HUE_TOLERANCE_DEGREES)
})

// protects=the layered chips follow the screen's own report: one colour where the screen does not report P3, the wide value where it does, and the sentence says which; fails_when=the chips and the sentence disagree with matchMedia, or the plain chip is not #d6283a; no_claim=how the wide value looks on a P3 screen (this suite's screenshots are sRGB)
test('colour gamut: the second layered chip is the plain colour where the screen does not report P3 and the wide value where it does, and the sentence says so', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const reportsP3 = await page.evaluate(
    () => matchMedia('(color-gamut: p3)').matches,
  )
  const plain = await paintedRgbOf(page.locator('.chip.plain'))
  const broad = await paintedRgbOf(page.locator('.chip.broad'))
  const sentence = (
    (await page.locator('.report span:visible').textContent()) ?? ''
  ).replace(/\s+/gu, ' ')

  // Assert
  expect(plain).toEqual([214, 40, 58])
  // The chips differ exactly where the screen reports P3
  if (reportsP3) {
    expect(channelDifference(plain, broad)).toBeGreaterThan(20)
    expect(sentence).toBe(
      'This screen reports P3 or wider, so the second chip uses the wide value.',
    )
  } else {
    expect(broad).toEqual([214, 40, 58])
    expect(sentence).toBe(
      'This screen does not report P3, so both chips are the same colour.',
    )
  }
})

// protects=the outline of visible colours is one smooth path of 61 points: no joint of it is a corner (the direction a chord of 0.004 units makes before a joint and after it differ by under 5 degrees), no step along its body (from 440 nm on) turns by more than 6 degrees, and it passes through the CIE table; fails_when=the outline is a polyline with corners (the earlier one turned by 73 degrees at its vertices), has fewer than 60 points or leaves the table; no_claim=the straight line of purples, whose two ends are real corners of the shape, and the violet end below 440 nm, where the locus really bends by 25 degrees within 0.7 of a diagram unit (a sixth of a pixel at the diagram's size)
test('colour gamut: the outline of visible colours is one smooth path of 61 points with no corner at a joint, through the CIE table at 480, 500, 520, 540, 580 and 620 nm', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const pathData = await page.locator('path.locus').getAttribute('d')
  const outline = await page.evaluate(
    ({ epsilon, bodySteps, denseSteps }) => {
      const path = document.querySelector('path.locus')
      // Without the path there is nothing to walk along
      if (!(path instanceof SVGPathElement) || path.ownerSVGElement === null) {
        throw new Error('The diagram has no path.locus.')
      }
      const svg = path.ownerSVGElement
      const pieces = (path.getAttribute('d') ?? '').split('C')
      /**
       * Finds how far along the path a joint lies: the length of the path that ends there.
       *
       * @param joint - The joint's number, 1 for the end of the first segment.
       * @returns The length in the diagram's units.
       */
      const lengthTo = (joint: number): number => {
        const probe = document.createElementNS(
          'http://www.w3.org/2000/svg',
          'path',
        )
        probe.setAttribute('d', pieces.slice(0, joint + 1).join('C'))
        probe.setAttribute('style', 'visibility:hidden;fill:none;stroke:none')
        svg.append(probe)
        const length = probe.getTotalLength()
        probe.remove()
        return length
      }
      const jointTurns: number[] = []
      // Measure the direction just before and just after each of the 59 joints inside the path
      for (let joint = 1; joint < pieces.length - 1; joint++) {
        const at = lengthTo(joint)
        const before = path.getPointAtLength(at - epsilon)
        const here = path.getPointAtLength(at)
        const after = path.getPointAtLength(at + epsilon)
        const arrivingX = here.x - before.x
        const arrivingY = here.y - before.y
        const leavingX = after.x - here.x
        const leavingY = after.y - here.y
        jointTurns.push(
          (Math.atan2(
            Math.abs(arrivingX * leavingY - arrivingY * leavingX),
            arrivingX * leavingX + arrivingY * leavingY,
          ) *
            180) /
            Math.PI,
        )
      }
      const total = path.getTotalLength()
      const bodyStart = lengthTo(8)
      /**
       * Samples the path at equal steps of length between two lengths along it.
       *
       * @param from - Where to start, as a length along the path.
       * @param count - How many points to take.
       * @returns The points, in order.
       */
      const sample = (from: number, count: number): [number, number][] =>
        Array.from({ length: count }, (_, step): [number, number] => {
          const point = path.getPointAtLength(
            from + ((total - from) * step) / (count - 1),
          )
          return [point.x, point.y]
        })
      return {
        jointTurns,
        body: sample(bodyStart, bodySteps),
        dense: sample(0, denseSteps),
      }
    },
    { epsilon: 0.004, bodySteps: 1024, denseSteps: 4096 },
  )
  // The CIE 1931 chromaticities of six wavelengths, placed at 200 units to 1 with y up from 180
  const tablePoints = [
    [18.26, 153.46],
    [1.64, 72.32],
    [14.86, 13.24],
    [45.92, 29.14],
    [102.5, 82.68],
    [138.3, 118.34],
  ]
  const distances = tablePoints.map(([x, y]) =>
    Math.min(
      ...outline.dense.map(([sampleX, sampleY]) =>
        Math.hypot(sampleX - (x ?? 0), sampleY - (y ?? 0)),
      ),
    ),
  )

  // Assert
  expect(pathData?.match(/C/gu)).toHaveLength(60)
  expect(pathData?.includes('Z')).toBe(false)
  expect(outline.jointTurns).toHaveLength(59)
  expect(Math.max(...outline.jointTurns)).toBeLessThan(MAX_JOINT_TURN_DEGREES)
  expect(maxTurnDegrees(outline.body)).toBeLessThan(MAX_TURN_DEGREES)
  expect(Math.max(...distances)).toBeLessThan(0.3)
  await expect(page.locator('polygon.locus')).toHaveCount(0)
})

// protects=the three triangles stand on the outline's scale at the primaries of the sRGB, Display P3 and Rec. 2020 standards, and the diagram's label and key say what is drawn; fails_when=a triangle moves off its primaries, or the label still calls the shape rounded rather than a horseshoe-shaped outline of every visible colour; no_claim=the colour of the lit triangle
test('colour gamut: the three triangles stand on the primaries of their standards and the diagram says it draws the outline of every colour a person can see', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const triangles = await page
    .locator('polygon.tri')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('points')),
    )

  // Assert
  expect(triangles).toEqual([
    '141.6,121.6 34,20.6 26.2,170.8',
    '136,116 53,42 30,168',
    '128,114 60,60 30,168',
  ])
  await expect(page.locator('svg.diagram')).toHaveAttribute(
    'aria-label',
    /horseshoe-shaped outline holding all the colours human eyes see, with three triangles inside it/u,
  )
  await expect(page.getByText('All visible colours')).toBeVisible()
})

// protects=each of the three chips says what it is: asked as this browser paints it, mapped by the CSS Color 4 method, and inside; fails_when=a chip loses its label or its code; no_claim=the wording of the notes
test('colour gamut: each chip is labelled as the paint of this browser, the CSS Color 4 mapping or an inside colour, with its code', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const rows = await page.locator('.trio li').evaluateAll((elements) =>
    elements.map((element) => ({
      // The breaks of the source are spaces on the screen; a no-break space stays what it is
      what: element
        .querySelector('.what')
        ?.textContent.replace(/[ \t\n]+/gu, ' '),
      code: element.querySelector('code')?.textContent,
    })),
  )

  // Assert
  expect(rows).toEqual([
    { what: 'Asked, as this browser paints it', code: 'oklch(0.7 0.3 150)' },
    {
      what: 'Mapped into sRGB by the CSS\u00a0Color\u00a04 method',
      code: 'rgb(0 194 72)',
    },
    { what: 'Inside sRGB, nothing to map', code: 'oklch(0.7 0.15 150)' },
  ])
})

// Each of the four windows gets its tests, so that a failure names the window
for (const width of WINDOWS) {
  // protects=the gamut page never scrolls sideways, no token of code breaks or is cut (the @media listing included), and no text is under 12 px, in every window; fails_when=the listing wraps inside a value or spills, the page is wider than its window or a label shrinks; no_claim=the stage's own frame
  test(`colour gamut: holds in a ${String(width)} px window with no sideways scroll, no broken token, a listing that fits and no text under 12 px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, GAMUT_PAGE, width)

    // Act
    const sideways = await scrollsSideways(page)
    const broken = await brokenTokensOf(page)
    const smallest = await smallestTextOf(page)
    const listing = await page.locator('pre.code').evaluate((element) => ({
      lines: element.textContent?.split('\n').length,
      fits: element.scrollWidth <= element.clientWidth,
    }))

    // Assert
    expect(sideways).toBe(false)
    expect(broken).toEqual([])
    expect(smallest).toBeGreaterThanOrEqual(12)
    expect(listing).toEqual({ lines: 10, fits: true })
  })
}

// protects=the specimen's rules of the pointer and of motion, and its code in Geist Mono, hold on the gamut page; fails_when=a hover rule stands outside its media query, a transition or give stands outside no-preference, or the listing is set in the machine's face; no_claim=the stage that frames the specimen
test('colour gamut: hover stands under (hover: hover), motion under no-preference, and the code is set in Geist Mono', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const breaks = await ruleBreaksOf(page)
  const listingFont = await page
    .locator('pre.code')
    .evaluate((element) => getComputedStyle(element).fontFamily)

  // Assert
  expect(breaks).toEqual([])
  expect(listingFont).toContain('Geist Mono')
  expect(listingFont).not.toContain('ui-monospace')
})

// protects=choosing a triangle by the mouse lights that triangle and shows its note; fails_when=the click changes the choice and not the diagram; no_claim=the keyboard or touch choice
test('colour gamut: a click on Display P3 lights the Display P3 triangle, dims the others and shows its note', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  await page.locator('label.opt', { hasText: 'Display P3' }).click()
  const opacities = await page
    .locator('polygon.tri')
    .evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).opacity),
    )

  // Assert
  await expect(page.locator('#g-p3')).toBeChecked()
  expect(opacities).toEqual(['0.4', '1', '0.4'])
  await expect(page.locator('.mode:visible')).toContainText(
    'Display P3 stretches the sRGB triangle further toward red and green.',
  )
})

// protects=the triangle choice works by the keyboard: Tab reaches the group, an arrow key lights the next triangle, and the focused option shows a 3 px ring; fails_when=Tab skips the group, an arrow key changes nothing, or the ring is missing; no_claim=the stage's own keyboard stop, and the ring after an arrow key in WebKit, which does not match :focus-visible there
test('colour gamut: Tab reaches the triangle choice, the arrow keys light the next triangle and the focused option shows a 3 px ring', async ({
  page,
  browserName,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  await pressTabToControl(page)
  const firstFocus = await page.evaluate(() => document.activeElement?.id)
  const firstRing = await page
    .locator('label.opt:has(#g-srgb)')
    .evaluate((element) => ({
      style: getComputedStyle(element).outlineStyle,
      width: getComputedStyle(element).outlineWidth,
    }))
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  const secondFocus = await page.evaluate(() => document.activeElement?.id)
  const secondRing = await page
    .locator('label.opt:has(#g-rec)')
    .evaluate((element) => ({
      style: getComputedStyle(element).outlineStyle,
      width: getComputedStyle(element).outlineWidth,
    }))
  const opacities = await page
    .locator('polygon.tri')
    .evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).opacity),
    )

  // Assert
  expect(firstFocus).toBe('g-srgb')
  expect(firstRing).toEqual({ style: 'solid', width: '3px' })
  expect(secondFocus).toBe('g-rec')
  expect(opacities).toEqual(['1', '0.4', '0.4'])
  // WebKit does not match :focus-visible after an arrow key moves the focus along a radio group: the lit triangle and
  // the option's filled ring mark the choice there
  if (browserName === 'webkit') {
    await expect(page.locator('#g-rec')).toBeChecked()
  } else {
    expect(secondRing).toEqual({ style: 'solid', width: '3px' })
  }
})

// protects=a mouse press darkens a triangle option for every reader and gives under it by 4 percent only where motion is welcome; fails_when=a press shows nothing, or the give runs under reduced motion; no_claim=a touch press, and the fade to the pressed values (its own test)
test('colour gamut: pressing a triangle option darkens it, and gives under it only where motion is welcome', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)
  await stopTransitions(page)
  const option = page.locator('label.opt', { hasText: 'Rec. 2020' })
  const optionFace = option.locator('span')
  const box = await option.boundingBox()
  const middle = { x: (box?.x ?? 0) + 20, y: (box?.y ?? 0) + 20 }

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  const pressed = await option.evaluate((element) => ({
    filter: getComputedStyle(element).filter,
    scale: getComputedStyle(element.querySelector('span') ?? element).scale,
  }))
  await page.mouse.move(middle.x + 400, middle.y + 400)
  await page.mouse.up()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  const reduced = await option.evaluate((element) => ({
    filter: getComputedStyle(element).filter,
    scale: getComputedStyle(element.querySelector('span') ?? element).scale,
  }))
  await page.mouse.move(middle.x + 400, middle.y + 400)
  await page.mouse.up()

  // Assert
  await expect(optionFace).toHaveCount(1)
  expect(pressed).toEqual({ filter: 'brightness(0.82)', scale: '0.96' })
  expect(reduced).toEqual({ filter: 'brightness(0.82)', scale: 'none' })
})

// protects=axe finds nothing in the gamut page in any of its three states, one for each triangle; fails_when=a state of the page has an accessibility violation; no_claim=the page's own sweep of the arrival state
test('colour gamut: axe finds no violation in the page for any of the three triangles', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, GAMUT_PAGE)

  // Act
  const violations: string[] = []
  // Scan the arrival state (sRGB lit) and then each other triangle
  for (const option of ['sRGB', 'Display P3', 'Rec. 2020']) {
    await page.locator('label.opt', { hasText: option }).click()
    const results = await axeResultsOf(page)
    violations.push(...results.violations.map(({ id }) => `${option}: ${id}`))
  }

  // Assert
  expect(violations).toEqual([])
})

// ---------------------------------------------------------------------------------------------------------------
// On a touch screen
// ---------------------------------------------------------------------------------------------------------------

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // protects=the hue buttons answer a tap, and the page's controls are 44 by 44 px targets where a finger lands; fails_when=a tap does not choose the hue, or a control is smaller than a finger; no_claim=a drag
  test('chroma ladder: a tap on Magenta makes the ladder magenta, and every control is at least 44 by 44 px', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CHROMA_PAGE, 390)

    // Act
    await page.locator('label.chip', { hasText: 'Magenta' }).tap()
    const painted = await paintedOklchOf(
      page.locator('.ladder li').nth(3).locator('.swatch'),
    )
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    await expect(page.locator('#h-magenta')).toBeChecked()
    expect(hueDistance(painted.h, 340)).toBeLessThan(HUE_TOLERANCE_DEGREES)
    expect(areas.length).toBeGreaterThanOrEqual(4)
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
  })

  // protects=the triangle options answer a tap, and the page's controls are 44 by 44 px targets; fails_when=a tap does not light the triangle, or an option is smaller than a finger; no_claim=a drag
  test('colour gamut: a tap on Rec. 2020 lights its triangle, and every control is at least 44 by 44 px', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, GAMUT_PAGE, 390)

    // Act
    await page.locator('label.opt', { hasText: 'Rec. 2020' }).tap()
    const opacities = await page
      .locator('polygon.tri')
      .evaluateAll((elements) =>
        elements.map((element) => getComputedStyle(element).opacity),
      )
    const areas = await measureHitAreas(page.locator('html'))

    // Assert
    await expect(page.locator('#g-rec')).toBeChecked()
    expect(opacities).toEqual(['1', '0.4', '0.4'])
    expect(areas.length).toBeGreaterThanOrEqual(3)
    expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
  })

  // protects=the key of the outline of visible colour is a line, as the outline is in the diagram; fails_when=the key is a hollow rounded square that reads as an unticked check box; no_claim=the keys of the three triangles
  test('the key of "All visible colours" is a line and the three triangles keep a filled square', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, GAMUT_PAGE, 390)

    // Act
    const keys = await page.locator('.legend .key').evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        return {
          height: box.height,
          fill: style.backgroundColor !== 'rgba(0, 0, 0, 0)',
        }
      }),
    )

    // Assert
    expect(keys).toEqual([
      { height: 12, fill: true },
      { height: 12, fill: true },
      { height: 12, fill: true },
      { height: 2, fill: false },
    ])
  })

  // protects=neither page scrolls sideways on a phone with a touch screen; fails_when=a token or a listing spills past a 390 px window that has a coarse pointer; no_claim=the other windows
  test('both pages hold in a 390 px window with a touch screen without a sideways scroll', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, CHROMA_PAGE, 390)

    // Act
    const chromaSideways = await scrollsSideways(page)
    await openSpecimen(page, GAMUT_PAGE, 390)
    const gamutSideways = await scrollsSideways(page)

    // Assert
    expect(chromaSideways).toBe(false)
    expect(gamutSideways).toBe(false)
  })
})
