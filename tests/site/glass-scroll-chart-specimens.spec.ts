import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import {
  colourAt,
  coloursIn,
  contrastBetween,
  luminanceOf,
  meanAbsoluteDifference,
  paintedPictureOf,
} from './painted-picture.ts'
import type { RgbTriple, PaintedPicture } from './painted-picture.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'

/**
 * The windows every specimen here is held to: the stage's phone window (an entry page at 390 lays a specimen out at
 * 342), a phone, a tablet and a laptop.
 */
const WINDOWS = [342, 390, 768, 1280] as const

/** The three windows of the site's rule for a page: a phone, a tablet and a laptop. */
const PAGE_WIDTHS = [390, 768, 1280] as const

/**
 * Opens a specimen on its own page and waits until it runs: a read taken before that would measure an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 * @param width - The window's width in CSS px.
 * @param height - The window's height in CSS px; a short one makes the page scroll.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  width: number,
  height = 800,
): Promise<void> {
  const current = page.viewportSize()
  // Skip resizing when the context already holds the requested window: Firefox hangs on setViewportSize under isMobile
  if (current?.width !== width || current.height !== height) {
    await page.setViewportSize({ width, height })
  }
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Collapses the runs of white space of a text to one space, as a reader sees them.
 *
 * @param text - A text read from the page.
 * @returns The text with single spaces and no space at either end.
 */
function normalised(text: string | null): string {
  return (text ?? '').replace(/\s+/gu, ' ').trim()
}

/** A rectangle on the screen, in CSS px from the window's top left. */
interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Finds where an element stands on the screen.
 *
 * @param locator - The element.
 * @returns Its box.
 * @throws When the element has no box on the screen.
 */
async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no box to read
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Measures how far apart two colours are.
 *
 * @param one - A colour; black when it is missing.
 * @param other - Another colour; black when it is missing.
 * @returns The sum of the absolute differences of red, green and blue.
 */
function colourDistance(
  one: RgbTriple | undefined,
  other: RgbTriple | undefined,
): number {
  const [firstRed, firstGreen, firstBlue] = one ?? [0, 0, 0]
  const [secondRed, secondGreen, secondBlue] = other ?? [0, 0, 0]
  return (
    Math.abs(firstRed - secondRed) +
    Math.abs(firstGreen - secondGreen) +
    Math.abs(firstBlue - secondBlue)
  )
}

/**
 * Reads the channels of a colour that the browser computed.
 *
 * @param css - A computed colour, such as `rgb(255, 255, 255)`.
 * @returns Its red, green and blue.
 */
function parseColour(css: string): RgbTriple {
  const [red = 0, green = 0, blue = 0] = (css.match(/[\d.]+/gu) ?? []).map(
    Number,
  )
  return [red, green, blue]
}

/**
 * Presses Tab until the focus is on an element: Firefox makes a scroll container a Tab stop of its own, so a test that
 * wants one control cannot count its presses.
 *
 * @param page - The page that has the focus.
 * @param target - The element the focus has to reach.
 * @throws When Tab has not reached the element after twelve presses.
 */
async function tabTo(page: Page, target: Locator): Promise<void> {
  // The first stops of the page may be a scroll container or a control before the target
  for (let press = 0; press < 12; press += 1) {
    await pressTab(page)
    // The target holds the focus once it is the page's active element
    if (
      await target.evaluate((element) => element === document.activeElement)
    ) {
      return
    }
  }
  throw new Error('Tab did not reach the element in twelve presses.')
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id> (<count> elements)` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

/**
 * Says what the instrument reads: the painted colour of two drawn boxes, the contrast of black and white, and the
 * difference of two pictures. A reader that were wrong would make every other test of this file pass or fail by its
 * own error.
 */
test('the picture reader gives back the colours a page paints, the contrast of black and white and the difference of two pictures', async ({
  page,
}) => {
  // protects=the instrument that every painted read of this file goes through; fails_when=it reads another colour than the page paints, or a contrast or a difference that is not the one defined; no_claim=any specimen
  // Arrange
  await page.setContent(
    '<body style="margin:0"><div id="a" style="width:20px;height:10px;background:#102030"></div><div id="b" style="width:20px;height:10px;background:#102030"></div><div id="c" style="width:20px;height:10px;background:#304050"></div></body>',
  )

  // Act
  const first = await paintedPictureOf(page, page.locator('#a'))
  const second = await paintedPictureOf(page, page.locator('#b'))
  const third = await paintedPictureOf(page, page.locator('#c'))

  // Assert
  expect(colourAt(first, 5, 5)).toEqual([16, 32, 48])
  expect(
    contrastBetween(luminanceOf([255, 255, 255]), luminanceOf([0, 0, 0])),
  ).toBeCloseTo(21, 5)
  expect(meanAbsoluteDifference(first, second)).toBe(0)
  expect(meanAbsoluteDifference(first, third)).toBe(32)
})

const GLASS = 'glassmorphism--glass-panels'

/**
 * Takes the picture of the live glass panel with its words hidden, so that only the material the browser paints over
 * the backdrop is read.
 *
 * @param page - The page of the glass specimen.
 * @returns The picture of the panel.
 */
async function glassMaterial(page: Page): Promise<PaintedPicture> {
  return paintedPictureOf(
    page,
    page.locator('.glass.live'),
    '.glass.live > * { visibility: hidden !important }',
  )
}

/**
 * Reads how well an element's own colour holds against the brightest pixel the browser paints behind it: the element
 * is photographed with its words made transparent, so that the fill alone is read.
 *
 * @param page - The page.
 * @param element - The element whose words to judge: a label, a heading or a line of the glass.
 * @param inset - How many pixels at its edge to leave out, so that a border and a rounded corner are not read as fill.
 * @returns The contrast of the words' computed colour against the brightest fill pixel, and the fill's mean luminance.
 */
async function wordsAgainstFill(
  page: Page,
  element: Locator,
  inset: number,
): Promise<{ contrast: number; meanLuminance: number }> {
  const wordsColour = parseColour(
    await element.evaluate((node) => getComputedStyle(node).color),
  )
  const picture = await paintedPictureOf(
    page,
    element,
    '.glass h3, .glass p, .glass .btn { color: transparent !important }',
  )
  const luminances = coloursIn(picture, {
    left: inset,
    top: inset,
    right: picture.width - inset,
    bottom: picture.height - inset,
  }).map(luminanceOf)
  return {
    contrast: contrastBetween(
      luminanceOf(wordsColour),
      Math.max(...luminances),
    ),
    meanLuminance:
      luminances.reduce((sum, value) => sum + value, 0) / luminances.length,
  }
}

test(
  'Blur on and off differ by at least 20 of 255 a pixel over the glass at every width, so the frosting is plainly shown',
  { tag: '@chromium' },
  async ({ page }) => {
    // protects=the Blur switch of the glass specimen changes what the panel paints over its backdrop by a plain amount, in a window of 342, 390, 768 and 1280; fails_when=the backdrop is smooth or the blur does nothing, so the two pictures differ by less than 20 of 255; no_claim=Firefox and WebKit: their headless builds paint no backdrop-filter into a picture (a probe of stripes under a blurred pane reads 0 to 255 in both), so the pixels of the blur are read in Chromium alone
    // Arrange
    const differences: number[] = []

    // Act
    // Each window of the table: the backdrop has edges at each of them
    for (const width of WINDOWS) {
      await openSpecimen(page, GLASS, width)
      const blurred = await glassMaterial(page)
      await page.locator('label.switch', { hasText: 'Blur' }).click()
      const sharp = await glassMaterial(page)
      differences.push(meanAbsoluteDifference(blurred, sharp))
    }

    // Assert
    expect(Math.min(...differences)).toBeGreaterThanOrEqual(20)
  },
)

test(
  'the words on the live glass panel keep 4.5:1 against the brightest pixel painted behind them at every width',
  { tag: '@chromium' },
  async ({ page }) => {
    // protects=the heading and the line of the live glass panel are readable over the blurred stripes and discs; fails_when=a disc or a stripe under the panel lifts the fill so far that white words fall under 4.5:1; no_claim=Firefox and WebKit, which paint no blur in a picture
    // Arrange
    const contrasts: number[] = []

    // Act
    // Each window of the table
    for (const width of WINDOWS) {
      await openSpecimen(page, GLASS, width)
      // The heading and the line of the first panel
      for (const words of ['h3', 'p']) {
        const { contrast } = await wordsAgainstFill(
          page,
          page.locator(`.glass.live ${words}`),
          0,
        )
        contrasts.push(contrast)
      }
    }

    // Assert
    expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(4.5)
  },
)

test(
  'the white label of a glass button holds 4.5:1 against its painted fill at rest, under the pointer, held on and pressed, and the hover fill is lighter',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the button on glass keeps a readable label in every state a mouse reaches, measured against the fill the browser painted; fails_when=a state lifts the fill so far that the white label falls under 4.5:1 (it read 3.7:1 under the pointer), or hover does not change the fill; no_claim=the focus ring, which another test reads
    // Arrange
    await openSpecimen(page, GLASS, 1280)
    const live = page.locator('.glass.live .btn')
    const heldHover = page.locator('.btn.is-hover')

    // Act
    const atRest = await wordsAgainstFill(page, live, 4)
    await live.hover()
    const underPointer = await wordsAgainstFill(page, live, 4)
    const held = await wordsAgainstFill(page, heldHover, 4)
    await page.mouse.down()
    const pressed = await wordsAgainstFill(page, live, 4)
    await page.mouse.up()

    // Assert
    expect(atRest.contrast).toBeGreaterThanOrEqual(4.5)
    expect(underPointer.contrast).toBeGreaterThanOrEqual(4.5)
    expect(held.contrast).toBeGreaterThanOrEqual(4.5)
    expect(pressed.contrast).toBeGreaterThanOrEqual(4.5)
    expect(underPointer.meanLuminance).toBeGreaterThan(atRest.meanLuminance)
  },
)

test.describe('on a touch screen, where nothing hovers', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: Firefox desktop keeps (hover: hover) true in a mobile context without Firefox launch preferences
  test(
    'a tap on a glass button leaves the fill it has at rest: no hover shade stays on it',
    { tag: '@chromium' },
    async ({ page }) => {
      // protects=the hover rule of the glass button stands under (hover: hover), so a finger leaves no lit button behind; fails_when=the hover fill is applied after a tap; no_claim=a mouse, which the test above reads
      // Arrange
      await openSpecimen(page, GLASS, 390, 844)
      const button = page.locator('.glass.live .btn')
      const groundAtRest = await button.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      )

      // Act
      await button.tap()
      // The press darkens the fill for as long as the browser holds the button pressed after a tap (Chromium keeps it
      // pressed a moment past the finger's lift) and eases it back over 150 ms: the fill is read once the button is no
      // longer pressed and its own transitions have ended, not part way (#795)
      const groundAfterTap = await button.evaluate(async (node) => {
        await new Promise<void>((resolve) => {
          const lookAgain = (): void => {
            // A button still pressed is looked at again at the next frame
            if (node.matches(':active')) {
              requestAnimationFrame(lookAgain)
              return
            }
            resolve()
          }
          lookAgain()
        })
        await Promise.allSettled(
          node
            .getAnimations()
            .filter((animation) =>
              Number.isFinite(animation.effect?.getComputedTiming().endTime),
            )
            .map(async (animation) => animation.finished),
        )
        return getComputedStyle(node).backgroundColor
      })

      // Assert
      expect(groundAtRest).toBe('rgba(24, 14, 64, 0.9)')
      expect(groundAfterTap).toBe('rgba(24, 14, 64, 0.9)')
    },
  )
})

test(
  'a person who asked for reduced transparency gets a solid panel with nothing to blur, and a person who did not gets glass',
  { tag: '@chromium' },
  async ({ page }) => {
    // protects=the prefers-reduced-transparency branch of the glass specimen: the live panel paints one solid colour once the system asks for less transparency; fails_when=the branch does not match, or the panel still shows the backdrop through it; no_claim=Firefox and WebKit: in their builds neither (prefers-reduced-transparency: reduce) nor (no-preference) matches, so the branch cannot be switched on there
    // Arrange
    await openSpecimen(page, GLASS, 1280)
    const session = await page.context().newCDPSession(page)
    const glass = await glassMaterial(page)

    // Act
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    })
    const isMatched = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-transparency: reduce)').matches,
    )
    const solid = await glassMaterial(page)
    const solidInterior = coloursIn(solid, {
      left: 6,
      top: 6,
      right: solid.width - 6,
      bottom: solid.height - 6,
    })

    // Assert
    expect(isMatched).toBe(true)
    expect(
      solidInterior.every(
        ([red, green, blue]) =>
          Math.abs(red - 36) <= 1 &&
          Math.abs(green - 24) <= 1 &&
          Math.abs(blue - 72) <= 1,
      ),
    ).toBe(true)
    expect(meanAbsoluteDifference(glass, solid)).toBeGreaterThan(10)
  },
)

test(
  'a browser without backdrop blur gets a nearly solid panel in which no stripe shows and the words keep 7:1',
  { tag: '@firefox' },
  async ({ baseURL, playwright, browserName }) => {
    // protects=the fallback branch of the glass specimen: where backdrop-filter is not supported the live panel is nearly solid and readable; fails_when=the panel stays see-through without a blur, so the stripes run under the words; no_claim=a Firefox that supports the blur, which paints none in a picture; the test starts the project's own browser, Firefox, anew with layout.css.backdrop-filter.enabled off (`playwright[browserName]`, never `firefox.launch`: the other projects' jobs install no Firefox), which is why only the Firefox project runs it
    // Arrange
    const browser = await playwright[browserName].launch({
      firefoxUserPrefs: { 'layout.css.backdrop-filter.enabled': false },
    })
    try {
      const context = await browser.newContext({
        permissions: [],
        viewport: { width: 1280, height: 800 },
        ...(baseURL === undefined ? {} : { baseURL }),
      })
      const page = await context.newPage()

      // Act
      await openSpecimen(page, GLASS, 1280)
      const supportsBlur = await page.evaluate(() =>
        CSS.supports('backdrop-filter', 'blur(1px)'),
      )
      const material = await glassMaterial(page)
      const interior = coloursIn(material, {
        left: 6,
        top: 6,
        right: material.width - 6,
        bottom: material.height - 6,
      })
      const redChannel = interior.map(([red]) => red)
      const line = await wordsAgainstFill(
        page,
        page.locator('.glass.live p'),
        0,
      )

      // Assert
      expect(supportsBlur).toBe(false)
      expect(Math.max(...redChannel) - Math.min(...redChannel)).toBeLessThan(40)
      expect(line.contrast).toBeGreaterThanOrEqual(7)
    } finally {
      await browser.close()
    }
  },
)

test('the Light edge switch paints a lighter rim on the live panel, and Blur and Light edge leave nothing to fail axe in any state', async ({
  page,
}) => {
  // protects=the Light edge switch changes the painted rim, and the page has no axe violation arrived, with the blur off and with the edge off; fails_when=the rim is the same with the switch on and off, or axe finds a violation in a state; no_claim=the contrast of text over a backdrop, which axe cannot compute through a blur
  // Arrange
  await openSpecimen(page, GLASS, 390)
  const glass = page.locator('.glass.live')
  const found: string[] = []

  // Act
  const withEdge = await paintedPictureOf(page, glass)
  found.push(...(await violationsIn(page, 'arrived')))
  await page.locator('label.switch', { hasText: 'Light edge' }).click()
  const withoutEdge = await paintedPictureOf(page, glass)
  found.push(...(await violationsIn(page, 'edge off')))
  await page.locator('label.switch', { hasText: 'Blur' }).click()
  found.push(...(await violationsIn(page, 'edge and blur off')))
  const middle = Math.floor(withEdge.height / 2)

  // Assert
  expect(
    luminanceOf(colourAt(withEdge, 0, middle)) -
      luminanceOf(colourAt(withoutEdge, 0, middle)),
  ).toBeGreaterThan(0.01)
  expect(found).toEqual([])
})

test(
  'Tab to the live glass button draws a white ring round it that stands out from the panel',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the keyboard focus on glass is a solid ring, not the faint edge; fails_when=the ring is not painted, or is not lighter than the panel it sits on; no_claim=the ring over the brightest stripe
    // Arrange
    await openSpecimen(page, GLASS, 1280)
    const button = page.locator('.glass.live .btn')
    const glass = page.locator('.glass.live')

    // Act
    await tabTo(page, button)
    const ringed = await paintedPictureOf(page, glass)
    const buttonBox = await boxOf(button)
    const glassBox = await boxOf(glass)
    const ringX = Math.round(buttonBox.x - glassBox.x - 3.5)
    const middleY = Math.round(buttonBox.y - glassBox.y + buttonBox.height / 2)

    // Assert
    expect(luminanceOf(colourAt(ringed, ringX, middleY))).toBeGreaterThan(0.9)
    expect(luminanceOf(colourAt(ringed, ringX - 8, middleY))).toBeLessThan(0.5)
  },
)

const SCROLL = 'scroll-view--viewports'

/** The colour of the boxes' ground, `#1b1b1b`: the red value that a box reads as when nothing is drawn over it. */
const PANE_GROUND_RED = 27

/**
 * Reads the two marks that tell a reader that more waits below a box, from what the browser paints: the text of a row
 * that the box's edge cuts, and the light edge under the box.
 *
 * @param page - The page.
 * @param pane - The scroll box.
 * @returns How many bright pixels of text lie in the box's last three rows, and the mean red of the margin of the
 * foot and of the head (27 where nothing is drawn).
 */
async function cuesOf(
  page: Page,
  pane: Locator,
): Promise<{ textPixels: number; footRed: number; headRed: number }> {
  const picture = await paintedPictureOf(page, pane)
  const marginLeft = picture.width - 55
  const marginRight = picture.width - 30
  // The picture holds a row of what lies outside the box where the box stands on a fraction of a pixel, at its top or
  // at its foot, so the rows read are three to eight rows in from each end: inside the border whichever end has the row
  const footTop = picture.height - 8
  const footBottom = picture.height - 3
  const mean = (colours: RgbTriple[]): number =>
    colours.reduce((sum, [red]) => sum + red, 0) / colours.length
  return {
    textPixels: coloursIn(picture, {
      left: 14,
      top: picture.height - 7,
      right: picture.width - 40,
      bottom: footBottom,
    }).filter(([red]) => red > 100).length,
    footRed: mean(
      coloursIn(picture, {
        left: marginLeft,
        top: footTop,
        right: marginRight,
        bottom: footBottom,
      }),
    ),
    headRed: mean(
      coloursIn(picture, {
        left: marginLeft,
        top: 3,
        right: marginRight,
        bottom: 8,
      }),
    ),
  }
}

test('at rest the Overflowing box shows half a row and a light edge at its foot, and the Bar hidden box shows neither, at every width', async ({
  page,
}) => {
  // protects=the specimen draws its own sign that more waits below, so that the box that overflows differs from the box with its bar hidden where the platform draws no bar; fails_when=the two boxes paint alike (the finding: five lines each, the fifth flush with the edge), or the cue is missing at a width; no_claim=a classic bar, which the platform draws where it does
  // Arrange
  const overflowing: {
    textPixels: number
    footRed: number
    headRed: number
  }[] = []
  const hidden: { textPixels: number; footRed: number; headRed: number }[] = []

  // Act
  // Each window of the table
  for (const width of WINDOWS) {
    await openSpecimen(page, SCROLL, width)
    overflowing.push(
      await cuesOf(page, page.getByLabel('Packing notes, overflowing')),
    )
    hidden.push(await cuesOf(page, page.getByLabel('Packing notes, no bar')))
  }

  // Assert
  expect(overflowing.every(({ textPixels }) => textPixels >= 6)).toBe(true)
  expect(
    overflowing.every(({ footRed }) => footRed >= PANE_GROUND_RED + 20),
  ).toBe(true)
  expect(
    overflowing.every(
      ({ headRed }) => Math.abs(headRed - PANE_GROUND_RED) <= 3,
    ),
  ).toBe(true)
  expect(hidden.every(({ textPixels }) => textPixels === 0)).toBe(true)
  expect(
    hidden.every(
      ({ footRed, headRed }) =>
        Math.abs(footRed - PANE_GROUND_RED) <= 3 &&
        Math.abs(headRed - PANE_GROUND_RED) <= 3,
    ),
  ).toBe(true)
})

test('both boxes scroll, the Overflowing one says in words that the platform hides its bar until the reader scrolls, and the Bar hidden one asks for no bar', async ({
  page,
}) => {
  // protects=the words and the computed bar of the two boxes: both overflow, one asks for no bar; fails_when=the sentence is missing, or the hidden box does not overflow or still asks for a bar; no_claim=how a platform draws its bar
  // Arrange
  await openSpecimen(page, SCROLL, 390)
  const overflowing = page.getByLabel('Packing notes, overflowing')
  const hidden = page.getByLabel('Packing notes, no bar')

  // Act
  const note = normalised(
    await overflowing.locator('xpath=following-sibling::p').textContent(),
  )
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll('.pane-cue, .pane-bare')].map((pane) => ({
      overflows: pane.scrollHeight > pane.clientHeight,
      bar: getComputedStyle(pane).scrollbarWidth,
    })),
  )

  // Assert
  expect(note).toContain('hides the bar until the reader scrolls')
  expect(sizes.map(({ overflows }) => overflows)).toEqual([true, true])
  expect(sizes[1]?.bar).toBe('none')
  await expect(hidden).toBeVisible()
})

test(
  'the mouse wheel and the End key scroll the Overflowing box to its last row, and its cues turn round: the foot goes plain and the head lights',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the cue follows the scroll: more below at the start, more above at the end, by wheel and by keyboard; fails_when=the cue stays after the end is reached, or the box does not scroll by the wheel or the key; no_claim=a finger, which the touch test reads
    // Arrange
    await openSpecimen(page, SCROLL, 1280)
    const overflowing = page.getByLabel('Packing notes, overflowing')
    const hidden = page.getByLabel('Packing notes, no bar')
    const isAtEnd = async (pane: Locator): Promise<boolean> =>
      pane.evaluate(
        (node) => node.scrollTop >= node.scrollHeight - node.clientHeight - 1,
      )

    // Act
    await overflowing.hover()
    await page.mouse.wheel(0, 400)
    await expect.poll(async () => isAtEnd(overflowing)).toBe(true)
    const atEndByWheel = await cuesOf(page, overflowing)
    await overflowing.evaluate((node) => {
      node.scrollTop = 0
    })
    await tabTo(page, overflowing)
    await page.keyboard.press('End')
    await expect.poll(async () => isAtEnd(overflowing)).toBe(true)
    const atEndByKey = await cuesOf(page, overflowing)
    await hidden.hover()
    await page.mouse.wheel(0, 400)
    await expect.poll(async () => isAtEnd(hidden)).toBe(true)
    const hiddenAtEnd = await cuesOf(page, hidden)

    // Assert
    expect(
      Math.abs(atEndByWheel.footRed - PANE_GROUND_RED),
    ).toBeLessThanOrEqual(3)
    expect(atEndByWheel.headRed).toBeGreaterThanOrEqual(PANE_GROUND_RED + 20)
    expect(Math.abs(atEndByKey.footRed - PANE_GROUND_RED)).toBeLessThanOrEqual(
      3,
    )
    expect(atEndByKey.headRed).toBeGreaterThanOrEqual(PANE_GROUND_RED + 20)
    expect(Math.abs(hiddenAtEnd.headRed - PANE_GROUND_RED)).toBeLessThanOrEqual(
      3,
    )
  },
)

test.describe('on a touch screen the box scrolls under a finger', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: proving that a finger drag triggers native container scrolling requires Chromium's DevTools touch input
  test(
    'a finger drawn up the Overflowing box scrolls it to its last row and the foot cue goes plain',
    { tag: '@chromium' },
    async ({ page }) => {
      // protects=the box scrolls under touch and its cue follows; fails_when=the finger scrolls nothing, or the foot cue stays at the end; no_claim=Firefox and WebKit, whose touch input Playwright cannot drive without the DevTools protocol
      // Arrange
      await openSpecimen(page, SCROLL, 390, 844)
      const overflowing = page.getByLabel('Packing notes, overflowing')
      await overflowing.scrollIntoViewIfNeeded()
      const box = await boxOf(overflowing)
      const before = await cuesOf(page, overflowing)

      // Act
      await swipe(page, { x: box.x + 150, y: box.y + 120 }, { x: 0, y: -110 })
      const scrolled = await overflowing.evaluate((node) => node.scrollTop)
      const after = await cuesOf(page, overflowing)

      // Assert
      expect(before.footRed).toBeGreaterThanOrEqual(PANE_GROUND_RED + 20)
      expect(scrolled).toBeGreaterThan(60)
      expect(after.headRed).toBeGreaterThanOrEqual(PANE_GROUND_RED + 20)
    },
  )
})

test('the scroll view has no axe violation arrived, with the Overflowing box scrolled to its end, and with a box in focus', async ({
  page,
}) => {
  // protects=the page has no axe violation in the states a reader reaches; fails_when=a region, a name or a contrast rule fails in a state; no_claim=the order a screen reader reads
  // Arrange
  await openSpecimen(page, SCROLL, 390)
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page
    .getByLabel('Packing notes, overflowing')
    .evaluate((node) => node.scrollTo(0, 1000))
  found.push(...(await violationsIn(page, 'scrolled to the end')))
  await page.getByLabel('Packing notes, no bar').focus()
  found.push(...(await violationsIn(page, 'a box in focus')))

  // Assert
  expect(found).toEqual([])
})

const METER = 'meter--native-element'

/**
 * Reads the attributes a text prints, as `name="value"` pairs.
 *
 * @param printed - The text printed under a meter.
 * @returns The attributes by name.
 */
function attributesPrinted(printed: string): Record<string, string> {
  return Object.fromEntries(
    [...printed.matchAll(/(?<name>\w+)="(?<value>[^"]*)"/gu)].map((found) => [
      found.groups?.name ?? '',
      found.groups?.value ?? '',
    ]),
  )
}

test('the text under each meter prints every attribute the element holds, so no reader has to guess a missing low or high', async ({
  page,
}) => {
  // protects=the printed start tag of each of the six meters equals the attributes of the element beside it; fails_when=a printed list leaves out low, high or optimum (the finding), or prints one the element does not hold; no_claim=the browser's colours
  // Arrange
  await openSpecimen(page, METER, 390)
  const cards = page.locator('section.cell')
  const printed: Record<string, string>[] = []
  const held: Record<string, string>[] = []

  // Act
  // Each of the six cards
  for (let index = 0; index < (await cards.count()); index += 1) {
    const card = cards.nth(index)
    printed.push(
      attributesPrinted(normalised(await card.locator('code').textContent())),
    )
    held.push(
      await card
        .locator('meter')
        .evaluate((meter) =>
          Object.fromEntries(
            [...meter.attributes]
              .filter((attribute) => attribute.name !== 'id')
              .map((attribute) => [attribute.name, attribute.value]),
          ),
        ),
    )
  }

  // Assert
  expect(printed).toEqual(held)
  expect(printed).toHaveLength(6)
  expect(Object.keys(printed[0] ?? {}).sort()).toEqual([
    'high',
    'low',
    'max',
    'min',
    'optimum',
    'value',
  ])
  expect(Object.keys(printed[3] ?? {}).sort()).toEqual([
    'high',
    'low',
    'max',
    'min',
    'optimum',
    'value',
  ])
  expect(printed[5]).toEqual({ value: '0.6' })
})

test('a meter made from the printed text paints the same bar as the meter shown, and the three bands paint three colours', async ({
  page,
}) => {
  // protects=copying the printed text onto a meter gives the colour shown: the copy and the original are the same picture; fails_when=a copy paints another bar than its original, or the good, middle and bad parts paint one colour; no_claim=which colours a browser chooses
  // Arrange
  await openSpecimen(page, METER, 390)
  const cards = page.locator('section.cell')
  const differences: number[] = []
  const barColours: RgbTriple[] = []

  // Act
  // Each of the six cards
  for (let index = 0; index < (await cards.count()); index += 1) {
    const card = cards.nth(index)
    const printed = normalised(await card.locator('code').textContent())
    const original = card.locator('meter').first()
    await original.evaluate((meter, markup) => {
      const parsed = new DOMParser().parseFromString(
        `${markup}</meter>`,
        'text/html',
      )
      const made = parsed.querySelector('meter')
      // Text that prints no meter makes no copy, and the count of meters below then fails
      if (made !== null) {
        meter.after(document.importNode(made, true))
      }
    }, printed)
    const copy = card.locator('meter').nth(1)
    const originalPicture = await paintedPictureOf(page, original)
    differences.push(
      meanAbsoluteDifference(
        originalPicture,
        await paintedPictureOf(page, copy),
      ),
    )
    barColours.push(
      colourAt(originalPicture, 6, Math.floor(originalPicture.height / 2)),
    )
  }

  // Assert
  expect(Math.max(...differences)).toBeLessThan(0.5)
  expect(colourDistance(barColours[0], barColours[1])).toBeGreaterThan(60)
  expect(colourDistance(barColours[1], barColours[2])).toBeGreaterThan(60)
  expect(colourDistance(barColours[0], barColours[2])).toBeGreaterThan(60)
})

test('the meter specimen has no axe violation', async ({ page }) => {
  // protects=the meters, their labels and their printed tags break no axe rule; fails_when=axe finds a violation; no_claim=a screen reader's reading
  // Arrange
  await openSpecimen(page, METER, 390)

  // Act
  const found = await violationsIn(page, 'arrived')

  // Assert
  expect(found).toEqual([])
})

const CHART = 'chart-description--chart-and-table'

/**
 * Finds the painted extent of the light marks of a picture: the box round every pixel that is clearly lighter than
 * the dark ground the control stands on.
 *
 * @param picture - The picture of a drawn mark.
 * @returns The width and the height of that box in pixels; 0 and 0 when nothing light is drawn.
 */
function lightExtentOf(picture: PaintedPicture): {
  width: number
  height: number
} {
  let left = picture.width
  let right = -1
  let top = picture.height
  let bottom = -1
  // Each row of the picture
  for (let y = 0; y < picture.height; y += 1) {
    // Each pixel of the row
    for (let x = 0; x < picture.width; x += 1) {
      // A clearly lighter pixel belongs to the mark
      if (luminanceOf(colourAt(picture, x, y)) > 0.25) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }
  return right < 0
    ? { width: 0, height: 0 }
    : { width: right - left + 1, height: bottom - top + 1 }
}

test('every bar of the three charts is as tall as its figure within 1 px and stands on one baseline, and the table names those figures', async ({
  page,
}) => {
  // protects=the chart says what the table says: bar height is proportional to the figure (120, 180, 150, 210, 90), read from the drawn bars; fails_when=a bar is drawn at a height that is not its figure's share (the finding: 70, 90, 80, 110, 45), or the bars start from different lines; no_claim=the colour of the peak
  // Arrange
  const gaps: number[] = []
  const baselineSpreads: number[] = []
  let figures: number[] = []
  let chartCount = 0

  // Act
  // Each window of the table
  for (const width of WINDOWS) {
    await openSpecimen(page, CHART, width)
    figures = (
      await page
        .locator('details.data')
        .first()
        .locator('tbody td')
        .allTextContents()
    ).map(Number)
    const charts = await page.locator('svg:has(rect.bar)').evaluateAll((svgs) =>
      svgs.map((svg) =>
        [...svg.querySelectorAll('rect.bar')].map((bar) => {
          const box = bar.getBoundingClientRect()
          return { height: box.height, bottom: box.bottom }
        }),
      ),
    )
    chartCount = charts.length
    // Each of the three pictures of the chart
    for (const bars of charts) {
      const pixelsForEachVisit = (bars[3]?.height ?? 0) / (figures[3] ?? 1)
      gaps.push(
        Math.max(
          ...bars.map((bar, index) =>
            Math.abs(bar.height - (figures[index] ?? 0) * pixelsForEachVisit),
          ),
        ),
      )
      const bottoms = bars.map((bar) => bar.bottom)
      baselineSpreads.push(Math.max(...bottoms) - Math.min(...bottoms))
    }
  }

  // Assert
  expect(figures).toEqual([120, 180, 150, 210, 90])
  expect(chartCount).toBe(3)
  expect(Math.max(...gaps)).toBeLessThanOrEqual(1)
  expect(Math.max(...baselineSpreads)).toBeLessThanOrEqual(0.5)
})

test('every bar of the three charts has its day named under it, centred on the bar within 1 px, in words of 13 px', async ({
  page,
}) => {
  // protects=a sighted reader can tell which bar is which day in each of the three charts, at every width; fails_when=a chart draws its bars with no day under them (the finding of round 3), or a name stands under the wrong bar; no_claim=the names a screen reader hears, which the table carries
  // Arrange
  const charts: { days: string[]; sizes: number[]; offsets: number[] }[] = []

  // Act
  // Each window of the table
  for (const width of WINDOWS) {
    await openSpecimen(page, CHART, width)
    charts.push(
      ...(await page.locator('svg:has(rect.bar)').evaluateAll((svgs) =>
        svgs.map((svg) => {
          const bars = [...svg.querySelectorAll('rect.bar')]
          const names = [
            ...(svg.parentElement?.querySelectorAll('.days span') ?? []),
          ]
          return {
            days: names.map((name) => name.textContent),
            sizes: names.map((name) =>
              Number.parseFloat(getComputedStyle(name).fontSize),
            ),
            offsets: names.map((name, index) => {
              const nameBox = name.getBoundingClientRect()
              const barBox = bars[index]?.getBoundingClientRect() ?? nameBox
              return Math.abs(
                nameBox.left +
                  nameBox.width / 2 -
                  (barBox.left + barBox.width / 2),
              )
            }),
          }
        }),
      )),
    )
  }

  // Assert
  expect(charts).toHaveLength(12)
  expect(charts.map(({ days }) => days.join(' '))).toEqual(
    Array.from({ length: 12 }, () => 'Mon Tue Wed Thu Fri'),
  )
  expect(Math.min(...charts.flatMap(({ sizes }) => sizes))).toBe(13)
  expect(
    Math.max(...charts.flatMap(({ offsets }) => offsets)),
  ).toBeLessThanOrEqual(1)
})

test('the Visits column of the table stands flush right in figures of one width, its heading over it', async ({
  page,
}) => {
  // protects=the figures line up by their places, so that 90 stands under the tens of 120; fails_when=the number column is set flush left (the finding of round 3) or in figures of their own widths; no_claim=the day column
  // Arrange
  await openSpecimen(page, CHART, 1280)
  const table = page.locator('details.data').first()
  await table.locator('summary').click()

  // Act
  const cells = await table
    .locator('td, thead th:last-child')
    .evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element)
        return `${style.textAlign} ${style.fontVariantNumeric}`
      }),
    )

  // Assert
  expect(cells).toEqual(Array.from({ length: 6 }, () => 'right tabular-nums'))
})

/**
 * Reads what the table control and the table look like in one window: the painted extent of the control's arrow
 * closed and open, whether the table opened under the chart, and the caption under the card.
 *
 * @param page - The page of the chart specimen, opened at the window to read.
 * @returns The arrow's extent closed and open, whether the table lies under the chart and inside the card, and the caption.
 */
async function tableControlIn(page: Page): Promise<{
  closed: { width: number; height: number }
  open: { width: number; height: number }
  isBelowChart: boolean
  caption: string
}> {
  const details = page.locator('details.data').first()
  const mark = details.locator('.chev')
  const closed = lightExtentOf(await paintedPictureOf(page, mark))
  await details.locator('summary').click()
  const open = lightExtentOf(await paintedPictureOf(page, mark))
  const tableBox = await boxOf(details.locator('table'))
  const chartBox = await boxOf(page.locator('svg:has(rect.bar)').nth(2))
  return {
    closed,
    open,
    isBelowChart:
      tableBox.y >= chartBox.y + chartBox.height &&
      tableBox.x <= chartBox.x + 1,
    caption: normalised(
      await page.locator('section.cell').nth(2).locator('p.note').textContent(),
    ),
  }
}

test('the table control wears an arrow that points right while closed and down while open, and the table opens under the chart in the same card', async ({
  page,
}) => {
  // protects=the control has a drawn open mark and a drawn closed mark that differ in shape, and the caption says where the table opens, which is where it opens; fails_when=the control shows no mark or the same mark in both states, the caption says beside while the table opens below, or the table lands beside the chart; no_claim=the held-on copies
  // Arrange
  const controls = []

  // Act
  // Each window of the table
  for (const width of WINDOWS) {
    await openSpecimen(page, CHART, width)
    controls.push(await tableControlIn(page))
  }

  // Assert
  expect(controls.every(({ closed }) => closed.height > closed.width)).toBe(
    true,
  )
  expect(controls.every(({ open }) => open.width > open.height)).toBe(true)
  expect(controls.every(({ isBelowChart }) => isBelowChart)).toBe(true)
  expect(
    controls.every(({ caption }) => caption.includes('opens under the chart')),
  ).toBe(true)
})

test(
  'Enter opens the figures table and Space closes it, from the keyboard',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the table control is reached by Tab and works by Enter and Space with a visible ring; fails_when=Tab does not reach it, or a key does not toggle it; no_claim=a mouse or a finger
    // Arrange
    await openSpecimen(page, CHART, 1280)
    const details = page.locator('details.data').first()

    // Act
    await tabTo(page, details.locator('summary'))
    await page.keyboard.press('Enter')
    const openedByEnter = await details.evaluate((node) =>
      node.hasAttribute('open'),
    )
    await page.keyboard.press('Space')
    const closedBySpace = await details.evaluate(
      (node) => !node.hasAttribute('open'),
    )

    // Assert
    expect(openedByEnter).toBe(true)
    expect(closedBySpace).toBe(true)
  },
)

test.describe('on a touch screen the table control opens under a finger', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: Firefox desktop keeps (hover: hover) true in a mobile context without Firefox launch preferences
  test(
    'a tap opens the figures table and a second tap closes it, and no hover shade stays on the control',
    { tag: '@chromium' },
    async ({ page }) => {
      // protects=the control works by touch and its hover shade stands under (hover: hover); fails_when=a tap does not toggle the table, or the hover ground is left on the control after the finger lifts; no_claim=a mouse
      // Arrange
      await openSpecimen(page, CHART, 390, 844)
      const details = page.locator('details.data').first()
      const summary = details.locator('summary')
      const groundAtRest = await summary.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      )

      // Act
      await summary.tap()
      const openedByTap = await details.evaluate((node) =>
        node.hasAttribute('open'),
      )
      const groundAfterTap = await summary.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      )
      await summary.tap()
      const closedByTap = await details.evaluate(
        (node) => !node.hasAttribute('open'),
      )

      // Assert
      expect(openedByTap).toBe(true)
      expect(closedByTap).toBe(true)
      expect(groundAfterTap).toBe(groundAtRest)
    },
  )
})

test('the chart specimen has no axe violation with the table closed and open', async ({
  page,
}) => {
  // protects=the charts, the table and its control break no axe rule in either state; fails_when=axe finds a violation; no_claim=a screen reader's reading
  // Arrange
  await openSpecimen(page, CHART, 390)
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'closed')))
  await page.locator('details.data').first().locator('summary').click()
  found.push(...(await violationsIn(page, 'open')))

  // Assert
  expect(found).toEqual([])
})

const JUNK = 'chartjunk--erase-test'

/** The six marks the specimen can erase, by the words of their check boxes. */
const JUNK_MARKS = [
  'Gradient fills',
  '3D bevels and shadows',
  'Mascot',
  'Heavy frame',
  'Gridline thicket',
  'Redundant legend',
]

/** What a pixel of the column between two bars is part of: the thicket's pink, the gridline, the axis, or nothing. */
type LineKind = 'pink' | 'light' | 'axis' | 'none'

/**
 * Says whether a colour is the pink of the thicket's lines.
 *
 * @param colour - A painted colour.
 * @returns Whether it is that pink.
 */
function isThicketPink([red, green, blue]: RgbTriple): boolean {
  return red > 200 && green > 120 && green < 200 && blue > 170
}

/**
 * Tells what a painted pixel of the plot is part of.
 *
 * @param colour - A painted colour from the column between two bars.
 * @returns The kind of line it belongs to: the thicket's pink, a mid grey for the axis, a dark grey for a light
 * gridline, or none for the chart's own ground.
 */
function lineKindOf(colour: RgbTriple): LineKind {
  const [red, green, blue] = colour
  const isGrey = Math.abs(red - green) < 8 && Math.abs(green - blue) < 8
  // The thicket's pink first, then the greys by how light they are
  if (isThicketPink(colour)) {
    return 'pink'
  }
  // The axis is the lighter grey
  if (isGrey && red >= 110 && red <= 170) {
    return 'axis'
  }
  return isGrey && red >= 45 && red <= 100 ? 'light' : 'none'
}

/**
 * Counts the horizontal lines the browser paints across the plot of the chart, in a column that lies between two bars
 * where nothing but a line can be drawn, and tells the thicket's pink lines from a light gridline and the axis.
 *
 * @param page - The page of the chartjunk specimen.
 * @returns How many pink lines, light grey gridlines and axis lines run across that column.
 */
async function linesAcrossPlot(
  page: Page,
): Promise<Record<Exclude<LineKind, 'none'>, number>> {
  const plot = page.locator('.plot')
  const picture = await paintedPictureOf(page, plot)
  const plotBox = await boxOf(plot)
  const barRights = await page
    .locator('.bar')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().right),
    )
  // A column 11 px into the 14 px gap after the first bar, clear of the bar's own shadow
  const column = Math.round((barRights[0] ?? 0) - plotBox.x + 11)
  const kinds = Array.from({ length: picture.height }, (_, row) =>
    lineKindOf(colourAt(picture, column, row)),
  )
  const countRuns = (wanted: LineKind): number =>
    kinds.filter((kind, row) => kind === wanted && kinds[row - 1] !== wanted)
      .length
  return {
    pink: countRuns('pink'),
    light: countRuns('light'),
    axis: countRuns('axis'),
  }
}

/** The numbers a sentence under the chart may name its gridlines by. */
const NUMBER_WORDS: readonly (readonly [string, number])[] = [
  ['one', 1],
  ['two', 2],
  ['three', 3],
  ['four', 4],
]

/**
 * Reads how many light gridlines a sentence says stay.
 *
 * @param sentence - The sentence under the chart.
 * @returns The number it names before "light gridline", or -1 when it names none.
 */
function gridlinesSaid(sentence: string): number {
  const word = /\b(?<count>one|two|three|four) light gridlines?/iu
    .exec(sentence)
    ?.groups?.count?.toLowerCase()
  return NUMBER_WORDS.find(([name]) => name === word)?.[1] ?? -1
}

test('with all six marks erased exactly one light gridline and the axis are painted, as the sentence under the chart says, and the thicket of ten lines is gone', async ({
  page,
}) => {
  // protects=the picture and the sentence agree on how many gridlines stay once every mark is erased, counted from painted pixels; fails_when=a different number of light lines is painted than the sentence names (the finding: three lines against one), or the thicket is not what the unerased chart paints; no_claim=the colour of the bars
  // Arrange
  const before = []
  const after = []
  const said: number[] = []

  // Act
  // Three windows of the table
  for (const width of [342, 390, 1280]) {
    await openSpecimen(page, JUNK, width)
    before.push(await linesAcrossPlot(page))
    // Each of the six marks
    for (const mark of JUNK_MARKS) {
      await page.locator('label.chk', { hasText: mark }).click()
    }
    after.push(await linesAcrossPlot(page))
    const sentence = normalised(
      await page
        .locator('section.cell')
        .first()
        .locator('p.note')
        .textContent(),
    )
    said.push(gridlinesSaid(sentence))
  }

  // Assert
  expect(before).toEqual([
    { pink: 10, light: 0, axis: 0 },
    { pink: 10, light: 0, axis: 0 },
    { pink: 10, light: 0, axis: 0 },
  ])
  expect(after.map(({ light }) => light)).toEqual(said)
  expect(after).toEqual([
    { pink: 0, light: 1, axis: 1 },
    { pink: 0, light: 1, axis: 1 },
    { pink: 0, light: 1, axis: 1 },
  ])
})

test(
  'a click on a mark erases it and Space on a check box erases and restores a mark, from the keyboard',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the check boxes work by mouse and by keyboard and each one erases its own mark; fails_when=a box does not toggle, or erases another mark; no_claim=a finger, and the counter's words, which are drawn by a style and are no text for a script to read
    // Arrange
    await openSpecimen(page, JUNK, 1280)
    const mascot = page.locator('.mascot')
    const legend = page.locator('.legend')
    const checkedCount = async (): Promise<number> =>
      page.locator('input.vh:checked').count()

    // Act
    await page.locator('label.chk', { hasText: 'Mascot' }).click()
    const mascotAfterClick = await mascot.isVisible()
    const checkedAfterClick = await checkedCount()
    await tabTo(page, page.getByLabel('Redundant legend'))
    await page.keyboard.press('Space')
    const legendAfterSpace = await legend.isVisible()
    const checkedAfterSpace = await checkedCount()
    await page.keyboard.press('Space')
    const legendAfterSecondSpace = await legend.isVisible()

    // Assert
    expect(mascotAfterClick).toBe(false)
    expect(checkedAfterClick).toBe(1)
    expect(legendAfterSpace).toBe(false)
    expect(checkedAfterSpace).toBe(2)
    expect(legendAfterSecondSpace).toBe(true)
  },
)

test.describe('on a touch screen the check boxes erase under a finger', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: Firefox desktop keeps (hover: hover) true in a mobile context without Firefox launch preferences
  test(
    'a tap on a mark erases it and a second tap restores it, and no hover shade stays on the box after the finger lifts',
    { tag: '@chromium' },
    async ({ page }) => {
      // protects=the boxes work by touch and their hover shade stands under (hover: hover); fails_when=a tap does not toggle the mark, or the hover ground stays on the box once it is unchecked; no_claim=a mouse
      // Arrange
      await openSpecimen(page, JUNK, 390, 844)
      const label = page.locator('label.chk', { hasText: 'Mascot' })
      const groundAtRest = await label.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      )

      // Act
      await label.tap()
      const mascotAfterTap = await page.locator('.mascot').isVisible()
      await label.tap()
      const mascotAfterSecondTap = await page.locator('.mascot').isVisible()

      // Assert
      expect(mascotAfterTap).toBe(false)
      expect(mascotAfterSecondTap).toBe(true)
      // The press shade of a finger fades within a moment; a hover shade would stay
      await expect
        .poll(async () =>
          label.evaluate((node) => getComputedStyle(node).backgroundColor),
        )
        .toBe(groundAtRest)
    },
  )
})

test('the chartjunk specimen has no axe violation arrived and with all six marks erased', async ({
  page,
}) => {
  // protects=the chart, its check boxes and its counter break no axe rule in either state; fails_when=axe finds a violation; no_claim=a screen reader's reading
  // Arrange
  await openSpecimen(page, JUNK, 390)
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  // Each of the six marks
  for (const mark of JUNK_MARKS) {
    await page.locator('label.chk', { hasText: mark }).click()
  }
  found.push(...(await violationsIn(page, 'all erased')))

  // Assert
  expect(found).toEqual([])
})

const REVIEW = 'check-answers--review-page'

/**
 * The three Change links a reader can follow, by their names for a screen reader, with the panel each leads to. The two
 * rows below them ("Change delivery notes" and "Change delivery date") are pictures of the hover and the focus held on,
 * `inert` as every copy of a state is, so nobody can press them.
 */
const CHANGES = [
  { link: 'Change full name', panel: 'change-name' },
  { link: 'Change email address', panel: 'change-email' },
  { link: 'Add phone number', panel: 'change-phone' },
]

/**
 * Follows one Change link and says what it did to the page.
 *
 * @param page - The page of the review specimen, in a window 520 px high.
 * @param change - The link to follow, with the panel it leads to.
 * @param change.link - The link's name for a screen reader.
 * @param change.panel - The id of the panel the link leads to.
 * @returns How far the link moved, how far the page scrolled, how much it grew, and whether the panel lies inside the window.
 */
async function followChange(
  page: Page,
  change: { link: string; panel: string },
): Promise<{
  movement: number
  scrolled: number
  growth: number
  isPanelInside: boolean
}> {
  const link = page.getByRole('link', { name: change.link })
  const panel = page.locator(`#${change.panel}`)
  const measure = async (): Promise<{ scroll: number; height: number }> =>
    page.evaluate(() => ({
      scroll: window.scrollY,
      height: document.documentElement.scrollHeight,
    }))
  await link.scrollIntoViewIfNeeded()
  const before = await measure()
  const topBefore = (await boxOf(link)).y
  await link.click()
  await expect(panel).toBeVisible()
  const after = await measure()
  const panelBox = await boxOf(panel)
  const result = {
    movement: Math.abs((await boxOf(link)).y - topBefore),
    scrolled: Math.abs(after.scroll - before.scroll),
    growth: after.height - before.height,
    isPanelInside: panelBox.y >= 0 && panelBox.y + panelBox.height <= 520,
  }
  await page.getByRole('link', { name: 'Close this panel' }).click()
  await expect(panel).toBeHidden()
  return result
}

test('following a Change link moves no link by more than 40 px and neither scrolls nor lengthens the page, and the panel it opens stands inside the window', async ({
  page,
}) => {
  // protects=a Change link keeps the page still: the link stays where it was, the page keeps its scroll and its height, and the place the link leads to shows inside the window; fails_when=the page scrolls to a panel below (the finding: the link ended 492 px out of the window at 390), grows, or opens a panel outside the window; no_claim=the words of the panel
  // Arrange
  const followed = []

  // Act
  // Each window of the table, short enough that the page scrolls
  for (const width of WINDOWS) {
    await openSpecimen(page, REVIEW, width, 520)
    await page.evaluate(() => {
      window.scrollTo(0, 150)
    })
    // Each of the five links
    for (const change of CHANGES) {
      followed.push(await followChange(page, change))
    }
  }

  // Assert
  expect(
    Math.max(...followed.map(({ movement }) => movement)),
  ).toBeLessThanOrEqual(40)
  expect(Math.max(...followed.map(({ scrolled }) => scrolled))).toBe(0)
  expect(Math.max(...followed.map(({ growth }) => growth))).toBe(0)
  expect(followed.every(({ isPanelInside }) => isPanelInside)).toBe(true)
  // Three live links in each of four windows: the rows that hold a state still (hover, focus) are inert pictures, no links to follow
  expect(followed).toHaveLength(12)
})

test('a scroll that comes as soon as Close shuts the panel stays where it took the page, since Close makes no jump to undo', async ({
  page,
}) => {
  // protects=after Close the page goes where the reader scrolls it at once: Close leads to a place with no box, which no browser jumps to, so the host's hold of a link's jump has nothing to take back (issue #633: the hold put the page back where it stood at the press, and the next Change link was thrown by 259 to 299 px); fails_when=the page is put back after the scroll; no_claim=a link to a place in the page's flow, whose jump the hold does take back (specimens/fragment-links.test.ts)
  // Arrange
  await openSpecimen(page, REVIEW, 390, 520)
  await page.evaluate(() => {
    window.scrollTo(0, 150)
  })
  const panel = page.locator('#change-email')
  await page.getByRole('link', { name: 'Change email address' }).click()
  await expect(panel).toBeVisible()
  // The page scrolls in the task that tells it Close has landed, the first moment a reader's scroll can come after it;
  // Change's own news of its landing may still be on its way, so the scroll waits for Close's
  await page.evaluate(() => {
    const scrollOnceClosed = (event: HashChangeEvent): void => {
      // Only the landing on the place Close leads to
      if (new URL(event.newURL).hash === '#edit-closed') {
        window.removeEventListener('hashchange', scrollOnceClosed)
        window.scrollTo(0, 400)
        document.documentElement.toggleAttribute('data-close-landed', true)
      }
    }
    window.addEventListener('hashchange', scrollOnceClosed)
  })

  // Act
  await page.getByRole('link', { name: 'Close this panel' }).click()
  await expect(panel).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-close-landed', '')
  // The scroll stands for six frames of the page's own, twice as long as the hold watches a jump after the address changes
  const scrollAfterSixFrames = await page.evaluate(async () => {
    // One frame at a time
    for (let frame = 0; frame < 6; frame += 1) {
      await new Promise((resolve) => {
        window.requestAnimationFrame(resolve)
      })
    }
    return window.scrollY
  })

  // Assert
  expect(scrollAfterSixFrames).toBe(400)
})

/**
 * Links inside an entry page's stage that lead to a place of the specimen, each with the place: Change of the review
 * page, whose jump WebKit carried to the entry page (about 600 px), and Cancel of the required field indicator, whose
 * jump Chromium and WebKit carried to it (200 to 260 px).
 */
const STAGE_LINKS = [
  {
    entry: '/atlas/patterns/check-answers?variant=check-answers--review-page',
    link: 'Change full name',
    place: '#change-name',
  },
  {
    entry:
      '/atlas/accessibility/required-field-indicator?variant=required-field-indicator--optional-word-after-label',
    link: 'Cancel',
    place: '#ro-closed',
  },
]

/**
 * Waits until the page's window stands still, by the page's own frames: the site scrolls smoothly, so a scroll that a
 * test asks for goes on for some frames after it is asked.
 *
 * @param page - The entry page.
 * @returns Where the window stands once it has stood at one place for three frames in a row.
 * @throws When the window still moves after 120 frames.
 */
async function stillScrollOf(page: Page): Promise<number> {
  return page.evaluate(async () => {
    let last = window.scrollY
    let stillFrames = 0
    // One frame at a time, until three frames in a row find the window where it was
    for (let frame = 0; frame < 120 && stillFrames < 3; frame += 1) {
      await new Promise((resolve) => {
        window.requestAnimationFrame(resolve)
      })
      stillFrames = window.scrollY === last ? stillFrames + 1 : 0
      last = window.scrollY
    }
    // A window that never stood still has no place to compare with
    if (stillFrames < 3) {
      throw new Error('The window still moves after 120 frames.')
    }
    return last
  })
}

/**
 * Reads how far the page's window goes from a place over the page's next twenty frames, about a third of a second:
 * longer than a smooth scroll of the site takes to cover the page.
 *
 * @param page - The entry page.
 * @param place - Where the window stood before.
 * @returns The farthest the window stood from the place, in px.
 */
async function farthestScrollFrom(page: Page, place: number): Promise<number> {
  return page.evaluate(async (start) => {
    let farthest = Math.abs(window.scrollY - start)
    // One frame at a time
    for (let frame = 0; frame < 20; frame += 1) {
      await new Promise((resolve) => {
        window.requestAnimationFrame(resolve)
      })
      farthest = Math.max(farthest, Math.abs(window.scrollY - start))
    }
    return farthest
  }, place)
}

test("following a link to a place of the specimen in the entry page's stage leaves the entry page where it stood", async ({
  page,
}) => {
  // protects=a link inside the stage's frame that leads to a place of the specimen moves the reader's page no more than it moves the specimen's (DESIGN.md, Specimens: the window and every box that scrolls around the link go back, those of the page that frames the specimen too); fails_when=the browser's jump scrolls the entry page around the frame (WebKit scrolled it by about 600 px on Change, so the link and the stage's top left the window; Chromium by 260 px on Cancel; issue #633); no_claim=the specimen's own page, which the tests above read
  // Arrange
  const farthest: number[] = []
  const frame = page.frameLocator('iframe.stage-frame')

  // Act
  // Each link, in a phone's window and a laptop's
  for (const { entry, link, place } of STAGE_LINKS) {
    // A phone's window and a laptop's
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(entry)
      const operate = page.getByRole('button', {
        name: 'Operate the specimen',
      })
      await operate.focus()
      await page.keyboard.press('Enter')
      await expect(frame.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      await expect(frame.locator('html')).not.toHaveAttribute('inert', '')
      const pressed = frame.getByRole('link', { name: link, exact: true })
      await pressed.scrollIntoViewIfNeeded()
      const before = await stillScrollOf(page)
      await pressed.click()
      await expect(frame.locator(place)).toBeVisible()
      farthest.push(await farthestScrollFrom(page, before))
    }
  }

  // Assert
  expect(farthest).toEqual([0, 0, 0, 0])
})

test(
  'Enter on a Change link opens its panel and puts the focus in it, and Tab then Enter on Close shuts it',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the Change links work from the keyboard, the panel takes the focus so that a screen reader reads where the link leads, and Close is the next stop; fails_when=a key does not open the panel, the focus stays behind, or Close is not reachable; no_claim=a mouse or a finger
    // Arrange
    await openSpecimen(page, REVIEW, 1280)
    const panel = page.locator('#change-email')

    // Act
    await tabTo(page, page.getByRole('link', { name: 'Change email address' }))
    await page.keyboard.press('Enter')
    await expect(panel).toBeVisible()
    const panelHasFocus = await panel.evaluate(
      (node) => node === document.activeElement,
    )
    await pressTab(page)
    await page.keyboard.press('Enter')

    // Assert
    expect(panelHasFocus).toBe(true)
    await expect(panel).toBeHidden()
  },
)

test('pressing Send application changes the status line from not sent to sent, and Start again puts it back', async ({
  page,
}) => {
  // protects=the button does something and says it: the status line (role status) changes its words, by the mouse; fails_when=the press changes nothing on the page (the finding), or the words stay; no_claim=the keyboard and the finger, which the tests below read
  // Arrange
  await openSpecimen(page, REVIEW, 390)
  const status = page.getByRole('status')
  const wordsAt = async (): Promise<string> =>
    normalised(await status.innerText())

  // Act
  const beforeSending = await wordsAt()
  await page.getByRole('button', { name: 'Send application' }).click()
  await expect.poll(wordsAt).toContain('was sent')
  const afterSending = await wordsAt()
  const isSendHidden = await page
    .getByRole('button', { name: 'Send application' })
    .isHidden()
  await page.getByRole('button', { name: 'Start again' }).click()
  await expect.poll(wordsAt).toContain('not sent yet')
  const afterStartingAgain = await wordsAt()

  // Assert
  expect(beforeSending).toContain('Your application is not sent yet.')
  expect(afterSending).toBe(
    'Your application was sent. A receipt is on its way to the email address above.',
  )
  expect(isSendHidden).toBe(true)
  expect(afterStartingAgain).toBe(beforeSending)
})

test(
  'Enter on Send application sends it, the status line says so and the focus goes to Start again in its place, and Space there gives the focus back to Send application',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the button works from the keyboard and the focus never falls to the page body as Send hides itself (issue #614); fails_when=a key press leaves the status line as it was, or the focus is left on the page body after Send or after Start again; no_claim=a mouse or a finger, which the press sweep reads
    // Arrange
    await openSpecimen(page, REVIEW, 1280)
    const status = page.getByRole('status')
    const send = page.getByRole('button', { name: 'Send application' })
    const startAgain = page.getByRole('button', { name: 'Start again' })

    // Act
    await tabTo(page, send)
    await page.keyboard.press('Enter')
    await expect
      .poll(async () => normalised(await status.innerText()))
      .toContain('was sent')
    await expect(startAgain).toBeFocused()
    await page.keyboard.press('Space')

    // Assert
    await expect
      .poll(async () => normalised(await status.innerText()))
      .toContain('not sent yet')
    await expect(send).toBeFocused()
  },
)

test.describe('on a touch screen the review page answers a finger', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a tap on Send application sends it and a tap on a Change link opens its panel without moving the link', async ({
    page,
  }) => {
    // protects=both actions work under a finger and the link stays where it was; fails_when=a tap does nothing, or the link moves by more than 40 px; no_claim=the keyboard
    // Arrange
    await openSpecimen(page, REVIEW, 390, 844)
    const link = page.getByRole('link', { name: 'Change full name' })
    const topBefore = (await boxOf(link)).y

    // Act
    await link.tap()
    await expect(page.locator('#change-name')).toBeVisible()
    const topAfter = (await boxOf(link)).y
    await page.getByRole('link', { name: 'Close this panel' }).tap()
    await page.getByRole('button', { name: 'Send application' }).tap()
    await expect
      .poll(async () => normalised(await page.getByRole('status').innerText()))
      .toContain('was sent')

    // Assert
    expect(Math.abs(topAfter - topBefore)).toBeLessThanOrEqual(40)
  })
})

test('the review page has no axe violation arrived, with a panel open and after sending', async ({
  page,
}) => {
  // protects=the answers, the links, the panel and the status line break no axe rule in the three states; fails_when=axe finds a violation; no_claim=a screen reader's reading
  // Arrange
  await openSpecimen(page, REVIEW, 390)
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('link', { name: 'Change full name' }).click()
  await expect(page.locator('#change-name')).toBeVisible()
  found.push(...(await violationsIn(page, 'a panel open')))
  await page.getByRole('link', { name: 'Close this panel' }).click()
  await page.getByRole('button', { name: 'Send application' }).click()
  await expect(page.getByRole('status')).toContainText('was sent')
  found.push(...(await violationsIn(page, 'sent')))

  // Assert
  expect(found).toEqual([])
})

/**
 * Reads what is painted round the progress ring: its computed shadow and the pixel just outside its box on the left.
 *
 * @param page - The page of the sweeps specimen, opened at the window to read.
 * @returns The ring's computed `box-shadow` and the colour of the pixel at the left of its middle, one pixel outside it.
 */
async function aroundRing(
  page: Page,
): Promise<{ shadow: string; outside: RgbTriple }> {
  const ring = page.getByRole('img', {
    name: 'A progress ring, 72 percent complete',
  })
  await ring.scrollIntoViewIfNeeded()
  const cell = ring.locator('xpath=ancestor::section[1]')
  const cellPicture = await paintedPictureOf(page, cell)
  const cellBox = await boxOf(cell)
  const ringBox = await boxOf(ring)
  return {
    shadow: await ring.evaluate((node) => getComputedStyle(node).boxShadow),
    outside: colourAt(
      cellPicture,
      Math.round(ringBox.x - cellBox.x) - 1,
      Math.round(ringBox.y - cellBox.y + ringBox.height / 2),
    ),
  }
}

test('the progress ring has no box-shadow and no line round it at 390, 768 and 1280', async ({
  page,
}) => {
  // protects=the ring is a round gradient with nothing drawn round its box: its class is no utility of Tailwind's, so no 1px square line is painted round it; fails_when=the ring's class collides with a utility (the finding: the class ring drew rgb(245, 245, 245) 0 0 0 1px), read as a computed box-shadow and as the pixel just outside the box; no_claim=the other specimens' class names
  // Arrange
  const around = []

  // Act
  // Each width of the page rule
  for (const width of PAGE_WIDTHS) {
    await openSpecimen(page, 'conic-gradient--sweeps', width)
    around.push(await aroundRing(page))
  }

  // Assert
  expect(around.map(({ shadow }) => shadow)).toEqual(['none', 'none', 'none'])
  expect(around.map(({ outside }) => outside)).toEqual([
    [20, 20, 20],
    [20, 20, 20],
    [20, 20, 20],
  ])
})

test(
  'pressing the table control darkens its row below the resting ground and below its hover, for a reader who asked for less motion too',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=a mouse press on "Show the figures as a table" is a shade darker than both the resting ground and the hover ground, so it never reads as a stronger hover; fails_when=the press ground is as light as the hover or lighter (the finding: rgb(52, 52, 52) pressed over rgb(42, 42, 42) hovered, a step of 10 of 255 in the direction of the hover, which a diff with a tolerance reads as no press), or the same as rest; no_claim=a touch press and the fade between the grounds
    // Arrange
    await openSpecimen(page, CHART, 1280)
    const summary = page.locator('details.data').first().locator('summary')
    const grounds: Record<string, RgbTriple[]> = {}

    // Act
    // Each reader's preference about motion: the shade of a press is the static cue, shown for both
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion })
      await page.mouse.move(2, 2)
      const atRest = colourAt(await paintedPictureOf(page, summary), 4, 22)
      await summary.hover()
      const hovered = colourAt(await paintedPictureOf(page, summary), 4, 22)
      await page.mouse.down()
      const pressed = colourAt(await paintedPictureOf(page, summary), 4, 22)
      await page.mouse.move(2, 2)
      await page.mouse.up()
      grounds[reducedMotion] = [atRest, hovered, pressed]
    }

    // Assert
    expect(grounds).toEqual({
      reduce: [
        [27, 27, 27],
        [42, 42, 42],
        [34, 34, 34],
      ],
      'no-preference': [
        [27, 27, 27],
        [42, 42, 42],
        [34, 34, 34],
      ],
    })
  },
)

test(
  'the held-on press copy of the table control shows the ground a real press paints',
  { tag: '@desktop' },
  async ({ page }) => {
    // protects=the picture named "press (held on)" is the press, not a second hover; fails_when=the copy is missing, or its ground differs from the pressed control's; no_claim=a real press, which the test above reads
    // Arrange
    await openSpecimen(page, CHART, 1280)
    const heldOn = page.locator('details.data summary.is-active')

    // Act
    const ground = colourAt(await paintedPictureOf(page, heldOn), 4, 22)

    // Assert
    await expect(heldOn).toHaveAttribute('inert', '')
    expect(ground).toEqual([34, 34, 34])
  },
)
