import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * Six specimens of the mui-storybook content, closed by the findings O1, O2, O4, O9, O12 and O13 of the visual review of
 * #185: the checkout's two fields, the duration bars, the token tree's markers, the phone frame's label, the contrast
 * pairs' rows and the catalogue's nested radii. Each is static markup, so every behaviour below is a native element
 * and a style rule; each test measures what the review measured.
 */

/** A window of a test: its width and height in CSS pixels. */
interface Window {
  /** The width. */
  readonly width: number
  /** The height. */
  readonly height: number
}

/** The stage's phone window (342), a phone (390), a tablet (768) and a laptop (1280). */
const WINDOWS: readonly Window[] = [
  { width: 342, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]

/** How far a measured box may differ from where a rule puts it, in CSS pixels: the browser rounds a box to the pixel. */
const ROUNDING_PX = 1

/** The least a finger's target may measure each way, in CSS pixels. */
const FINGER_TARGET_PX = 44

/**
 * Opens a specimen's page in a window and waits until the specimen has painted.
 *
 * @param page - The page.
 * @param variantId - The variant's id, such as `checkout-page--saved-payments`.
 * @param size - The window.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  size: Window,
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Runs axe on the page as it stands.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>` for each violated rule; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map((violation) => `${state}: ${violation.id}`)
}

// ---------------------------------------------------------------------------------------------------------------------
// O1: the checkout's Expiry and Security code fields
// ---------------------------------------------------------------------------------------------------------------------

/** The page of the checkout specimen. */
const CHECKOUT = 'checkout-page--saved-payments'

/** What the two fields of the "Add a new method" form measure. */
interface FieldsMeasure {
  /** The card's right edge inside its border and padding. */
  readonly cardInnerRight: number
  /** For each field, in order: its label's scroll and client widths and its input's left and right edges. */
  readonly fields: readonly {
    readonly name: string
    readonly scrollWidth: number
    readonly clientWidth: number
    readonly inputLeft: number
    readonly inputRight: number
  }[]
}

/**
 * Measures the Expiry and Security code fields against their columns and their card.
 *
 * @param page - The page, with the form open.
 * @returns The measure.
 */
async function measureFields(page: Page): Promise<FieldsMeasure> {
  return page.evaluate(() => {
    const card = document.querySelector('details.add')?.closest('.cell')
    // A page without its card has nothing to measure
    if (!card) {
      throw new Error('The checkout card is missing')
    }
    const cardRect = card.getBoundingClientRect()
    const cardStyle = getComputedStyle(card)
    return {
      cardInnerRight:
        cardRect.right -
        Number.parseFloat(cardStyle.paddingRight) -
        Number.parseFloat(cardStyle.borderRightWidth),
      fields: [...document.querySelectorAll('.two .fld')].map((field) => {
        const input = field.querySelector('input')?.getBoundingClientRect()
        // A field without an input has nothing to measure
        if (!input) {
          throw new Error('A field has no input')
        }
        return {
          name: field.firstChild?.textContent?.trim() ?? '',
          scrollWidth: field.scrollWidth,
          clientWidth: field.clientWidth,
          inputLeft: input.left,
          inputRight: input.right,
        }
      }),
    }
  })
}

/**
 * Asserts that the two fields stand inside their columns, inside their card, and apart from each other.
 *
 * @param measure - What {@link measureFields} read.
 */
function expectFieldsInside(measure: FieldsMeasure): void {
  const [expiry, securityCode] = measure.fields
  expect(measure.fields.map((field) => field.name)).toEqual([
    'Expiry',
    'Security code',
  ])
  // Each of the two fields
  for (const field of measure.fields) {
    // A field that is wider than its column has its content wider than its box (scrollWidth 170 in clientWidth 149)
    expect(
      field.scrollWidth,
      `${field.name}: scroll width`,
    ).toBeLessThanOrEqual(field.clientWidth)
    expect(field.inputRight, `${field.name}: right edge`).toBeLessThanOrEqual(
      measure.cardInnerRight + ROUNDING_PX,
    )
  }
  // The Expiry input ends before the Security code input begins
  expect(expiry?.inputRight).toBeLessThanOrEqual(
    (securityCode?.inputLeft ?? 0) + ROUNDING_PX,
  )
}

// Each window gets a test of its own
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px the Expiry and Security code fields stay inside their columns and their card after Add a new method is pressed with a mouse`, async ({
    page,
  }) => {
    // protects=the form's two columns hold their inputs; fails_when=an input keeps its own width (170px) and leaves a 149px column
    // no_claim=the look of the form
    // Arrange
    await openSpecimen(page, CHECKOUT, size)

    // Act
    await page.getByText('Add a new method').click()
    const measure = await measureFields(page)

    // Assert
    expectFieldsInside(measure)
  })
}

test('at 390 px Enter and Space on Add a new method open and close the form, and the fields stay inside their card', async ({
  page,
}) => {
  // protects=the keyboard path to the form; fails_when=the form opens by a press only or the fields leave the card
  // no_claim=the focus ring
  // Arrange
  await openSpecimen(page, CHECKOUT, { width: 390, height: 844 })
  const summary = page.getByText('Add a new method')
  await summary.focus()

  // Act
  await page.keyboard.press('Enter')
  const openedMeasure = await measureFields(page)
  await page.keyboard.press('Space')

  // Assert
  expectFieldsInside(openedMeasure)
  await expect(page.locator('details.add')).not.toHaveAttribute('open', '')
})

test('the checkout specimen has no axe violation arrived, with the form open and with another saved method chosen', async ({
  page,
}) => {
  // protects=an accessible form in every state; fails_when=a field loses its label or a state breaks contrast
  // no_claim=the stage around the specimen
  // Arrange
  await openSpecimen(page, CHECKOUT, { width: 390, height: 844 })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByText('Add a new method').click()
  found.push(...(await violationsIn(page, 'form open')))
  await page.locator('label.method').nth(1).click()
  found.push(...(await violationsIn(page, 'second method chosen')))

  // Assert
  expect(found).toEqual([])
})

// ---------------------------------------------------------------------------------------------------------------------
// O2: the duration bars
// ---------------------------------------------------------------------------------------------------------------------

/** The page of the duration specimen. */
const DURATIONS = 'animation-duration--named-durations'

/** The five tokens and their times, in milliseconds, in the order of the list. */
const TOKEN_TIMES_MS = [100, 150, 195, 225, 375] as const

// Each window gets a test of its own
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px no duration bar leaves its card, and the bars keep the proportions of their times`, async ({
    page,
  }) => {
    // protects=a bar that comes from a value is a share of its row; fails_when=the 375 ms bar is 188px wide in a 156px row and leaves its card
    // no_claim=the width of the shortest bar
    // Arrange
    await openSpecimen(page, DURATIONS, size)

    // Act
    const measure = await page.evaluate(() => {
      const card = document.querySelector('.cell.wide')
      const list = document.querySelector('ol.tokens')
      // A page without its card or its list has nothing to measure
      if (!card || !list) {
        throw new Error('The duration list is missing')
      }
      const cardRect = card.getBoundingClientRect()
      const cardStyle = getComputedStyle(card)
      return {
        cardInnerRight:
          cardRect.right -
          Number.parseFloat(cardStyle.paddingRight) -
          Number.parseFloat(cardStyle.borderRightWidth),
        listScrollWidth: list.scrollWidth,
        listClientWidth: list.clientWidth,
        bars: [...document.querySelectorAll('.tokens .bar')].map((bar) => {
          const rect = bar.getBoundingClientRect()
          return { width: rect.width, right: rect.right }
        }),
      }
    })

    // Assert
    expect(measure.listScrollWidth).toBeLessThanOrEqual(measure.listClientWidth)
    expect(measure.bars).toHaveLength(TOKEN_TIMES_MS.length)
    // Each bar
    for (const bar of measure.bars) {
      expect(bar.right).toBeLessThanOrEqual(
        measure.cardInnerRight + ROUNDING_PX,
      )
    }
    // Every bar is its time times one rate: the 375 ms bar is 3.75 times the 100 ms bar, whatever the window
    const [instant] = measure.bars
    // Each bar against the 100 ms bar
    for (const [index, timeMs] of TOKEN_TIMES_MS.entries()) {
      expect(
        (measure.bars[index]?.width ?? 0) / (instant?.width ?? 1),
      ).toBeCloseTo(timeMs / 100, 1)
    }
  })
}

test('the duration specimen has no axe violation arrived and with its panel shown', async ({
  page,
}) => {
  // protects=an accessible scale and panel; fails_when=a state breaks contrast or loses its control's name
  // no_claim=the panel's animation
  // Arrange
  await openSpecimen(page, DURATIONS, { width: 390, height: 844 })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByText('Show the panel').click()
  found.push(...(await violationsIn(page, 'panel shown')))

  // Assert
  expect(found).toEqual([])
})

// ---------------------------------------------------------------------------------------------------------------------
// O4: the token tree's markers
// ---------------------------------------------------------------------------------------------------------------------

/** The page of the token tree specimen. */
const TREE = 'design-tokens--tree'

/** The groups of the tree that start closed, by name. */
const CLOSED_GROUPS = ['text', 'type', 'motion'] as const

/**
 * Finds the name of a group, which is the control that opens it.
 *
 * @param page - The page.
 * @param name - The group's name.
 * @returns The summary's locator.
 */
function groupName(page: Page, name: string): Locator {
  return page.locator('details > summary', {
    has: page.getByText(name, { exact: true }),
  })
}

/**
 * Takes a picture of the left edge of a group's name, where the marker is drawn.
 *
 * @param page - The page.
 * @param name - The group's name.
 * @returns The picture's bytes.
 */
async function markerPicture(page: Page, name: string): Promise<Buffer> {
  // A picture of the screen can only hold what the window shows
  await groupName(page, name).scrollIntoViewIfNeeded()
  const box = await groupName(page, name).boundingBox()
  // A name that is off the screen has no place to take a picture of
  if (!box) {
    throw new Error(`The group ${name} is not on the screen`)
  }
  return page.screenshot({
    clip: { x: box.x, y: box.y, width: 32, height: box.height },
  })
}

// Each window gets a test of its own
for (const size of [WINDOWS[1], WINDOWS[3]]) {
  test(`at ${String(size?.width)} px every group name draws a marker that differs between open and closed, and each name is a 44 px target`, async ({
    page,
  }) => {
    // protects=an open group can be told from a closed one; fails_when=the summary is a flex box with no marker, so both look the same
    // no_claim=the marker's colour
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(
      page,
      TREE,
      size ?? WINDOWS[1] ?? { width: 390, height: 844 },
    )

    // Act
    const groups = await page.evaluate(() =>
      [...document.querySelectorAll('details > summary')].map((summary) => {
        const marker = getComputedStyle(summary, '::before')
        const box = summary.getBoundingClientRect()
        return {
          name: summary.textContent?.trim() ?? '',
          isOpen: summary.parentElement?.hasAttribute('open') ?? false,
          markerContent: marker.content,
          markerWidth: marker.width,
          markerRotate: marker.rotate,
          boxWidth: box.width,
          boxHeight: box.height,
        }
      }),
    )
    const closedPicture = await markerPicture(page, 'text')
    await groupName(page, 'text').click()
    await expect(
      page.locator('details', { has: groupName(page, 'text') }),
    ).toHaveAttribute('open', '')
    const openPicture = await markerPicture(page, 'text')

    // Assert
    expect(groups.map((group) => group.name)).toEqual([
      'color',
      'action',
      'text',
      'space',
      'type',
      'motion',
    ])
    // Each group name
    for (const group of groups) {
      // Every name has a drawn marker: a generated box with a width, not a character
      expect(group.markerContent, `${group.name}: marker`).toBe('""')
      expect(group.markerWidth, `${group.name}: marker width`).toBe('8px')
      expect(group.boxHeight, `${group.name}: height`).toBeGreaterThanOrEqual(
        FINGER_TARGET_PX,
      )
      expect(group.boxWidth, `${group.name}: width`).toBeGreaterThanOrEqual(
        FINGER_TARGET_PX,
      )
    }
    // The open groups turn one way and the closed groups the other
    const openRotations = new Set(
      groups.filter((group) => group.isOpen).map((group) => group.markerRotate),
    )
    const closedRotations = new Set(
      groups
        .filter((group) => !group.isOpen)
        .map((group) => group.markerRotate),
    )
    expect([...openRotations]).toEqual(['45deg'])
    expect([...closedRotations]).toEqual(['-45deg'])
    // What is drawn at the left edge of the name changes when the group opens
    expect(closedPicture.equals(openPicture)).toBe(false)
  })
}

test('by keyboard Enter opens a group and Space closes it, and the marker turns with it', async ({
  page,
}) => {
  // protects=the keyboard operates a group and the marker follows; fails_when=a key does nothing or the marker stays
  // no_claim=the browser's own handling of Space on a summary
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSpecimen(page, TREE, { width: 390, height: 844 })
  const summary = groupName(page, 'type')
  const rotateOf = async (): Promise<string> =>
    summary.evaluate((element) => getComputedStyle(element, '::before').rotate)
  await summary.focus()

  // Act
  const closedRotate = await rotateOf()
  await page.keyboard.press('Enter')
  const openedByEnter = await rotateOf()
  await page.keyboard.press('Space')
  const closedBySpace = await rotateOf()

  // Assert
  expect(closedRotate).toBe('-45deg')
  expect(openedByEnter).toBe('45deg')
  expect(closedBySpace).toBe('-45deg')
})

test('the marker turns over 150 ms for a reader who allows motion and not at all for one who asks for reduced motion', async ({
  page,
}) => {
  // protects=motion only under no-preference; fails_when=the marker's transition runs under reduced motion or is absent otherwise
  // no_claim=the easing
  // Arrange
  await openSpecimen(page, TREE, { width: 1280, height: 800 })
  const durationOf = async (): Promise<string> =>
    groupName(page, 'color').evaluate(
      (element) => getComputedStyle(element, '::before').transitionDuration,
    )

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const allowed = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reduced = await durationOf()

  // Assert
  expect(allowed).toBe('0.15s')
  expect(reduced).toBe('0s')
})

test('the token tree has no axe violation arrived, with every group open and with the Colour filter on', async ({
  page,
}) => {
  // protects=an accessible tree in each state; fails_when=the marker or a state breaks contrast or a name
  // no_claim=the filter's wording
  // Arrange
  await openSpecimen(page, TREE, { width: 390, height: 844 })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  // Each group that starts closed is opened
  for (const name of CLOSED_GROUPS) {
    await groupName(page, name).click()
  }
  found.push(...(await violationsIn(page, 'every group open')))
  await page.locator('label.pick', { hasText: 'Colour' }).click()
  found.push(...(await violationsIn(page, 'Colour only')))

  // Assert
  expect(found).toEqual([])
})

test.describe(
  'the token tree on a phone with a touch screen',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    })

    test('a tap on a closed group opens it and its marker turns', async ({
      page,
    }) => {
      // protects=the touch path to a group; fails_when=a tap does nothing or the marker stays
      // no_claim=a long press
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(`/specimens/${TREE}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const summary = groupName(page, 'motion')

      // Act
      await summary.tap()
      const rotate = await summary.evaluate(
        (element) => getComputedStyle(element, '::before').rotate,
      )

      // Assert
      expect(rotate).toBe('45deg')
      await expect(page.getByText('motion.duration.enter')).toBeVisible()
    })
  },
)

// ---------------------------------------------------------------------------------------------------------------------
// O9: the phone frame's label
// ---------------------------------------------------------------------------------------------------------------------

/** The page of the landing page specimen. */
const LANDING = 'landing-page--phone'

// Each window gets a test of its own
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px the label of the frame names the width that the frame measures`, async ({
    page,
  }) => {
    // protects=a label's number is the measured one; fails_when=the card says 360 px over a frame of 308px
    // no_claim=the look of the page inside the frame
    // Arrange
    await openSpecimen(page, LANDING, size)

    // Act
    const measure = await page.evaluate(() => {
      const label = document.querySelector('.shell .state')
      const frame = document.querySelector('.phone')
      const card = document.querySelector('.shell')
      // A page without its frame, its label or its card has nothing to measure
      if (!label || !frame || !card) {
        throw new Error('The frame, its label or its card is missing')
      }
      const cardRect = card.getBoundingClientRect()
      const cardStyle = getComputedStyle(card)
      return {
        label: (label as HTMLElement).innerText.replace(/\s+/gu, ' ').trim(),
        frameWidth: frame.getBoundingClientRect().width,
        frameRight: frame.getBoundingClientRect().right,
        cardInnerRight:
          cardRect.right -
          Number.parseFloat(cardStyle.paddingRight) -
          Number.parseFloat(cardStyle.borderRightWidth),
      }
    })

    // Assert
    const named = /^The page, (\d+) px wide$/u.exec(measure.label)
    expect(named, `label: ${measure.label}`).not.toBeNull()
    expect(Number(named?.[1])).toBe(Math.round(measure.frameWidth))
    expect(measure.frameRight).toBeLessThanOrEqual(
      measure.cardInnerRight + ROUNDING_PX,
    )
    // Where the window allows 360 px the frame is drawn at 360 px
    if (size.width >= 768) {
      expect(measure.frameWidth).toBe(360)
    }
  })
}

test('in a laptop window 720 px high the Tab stop of the phone frame lies whole inside the window, with room for its focus ring', async ({
  page,
}) => {
  // protects=the frame's focus mark is seen whole; fails_when=the frame is 544px tall under a card that starts at 221px and its lower part lies below a 720px window
  // no_claim=the frame's height in a taller window
  // Arrange
  await openSpecimen(page, LANDING, { width: 1280, height: 720 })

  // Act
  await page.keyboard.press('Tab')
  const frame = page.getByRole('region', {
    name: /^Landing page of a made-up/u,
  })
  const box = await frame.boundingBox()

  // Assert
  await expect(frame).toBeFocused()
  expect(box?.y).toBeGreaterThanOrEqual(0)
  // The double ring of the specimen stands 5px outside the box
  expect((box?.y ?? 0) + (box?.height ?? 0) + 5).toBeLessThanOrEqual(720)
})

test('the landing page specimen has no axe violation arrived, with its menu open and with a question open', async ({
  page,
}) => {
  // protects=an accessible phone page in each state; fails_when=a state breaks contrast, a name or a label
  // no_claim=the page's copy
  // Arrange
  await openSpecimen(page, LANDING, { width: 390, height: 844 })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByText('Menu', { exact: true }).click()
  found.push(...(await violationsIn(page, 'menu open')))
  await page.getByText('Does it work offline?').click()
  found.push(...(await violationsIn(page, 'question open')))

  // Assert
  expect(found).toEqual([])
})

// ---------------------------------------------------------------------------------------------------------------------
// O12: the contrast pairs' rows
// ---------------------------------------------------------------------------------------------------------------------

/** The page of the palette specimen. */
const PALETTE = 'color-palette--shades-and-contrast'

/** The four roles of the specimen, by the name on their control. */
const ROLES = ['Ocean', 'Moss', 'Ember', 'Sand'] as const

/** How many pairs stand on each row at each window: one row of four, two by two, or one column. */
const ROWS_AT_WIDTH: Readonly<Record<number, readonly number[]>> = {
  342: [1, 1, 1, 1],
  390: [1, 1, 1, 1],
  768: [2, 2],
  1280: [4],
}

/**
 * Counts the pairs on each row of the role that is shown.
 *
 * @param page - The page.
 * @returns The number of swatches on each row, top to bottom.
 */
async function pairsPerRow(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const role = [...document.querySelectorAll('.role')].find(
      (element) => getComputedStyle(element).display !== 'none',
    )
    // A page that shows no role has no pairs to count
    if (!role) {
      throw new Error('No role is shown')
    }
    const counts = new Map<number, number>()
    // Each swatch of the role that is shown
    for (const swatch of role.querySelectorAll('.swatch')) {
      const top = Math.round(swatch.getBoundingClientRect().top)
      counts.set(top, (counts.get(top) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort(([first], [second]) => first - second)
      .map(([, count]) => count)
  })
}

// Each window gets a test of its own
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px the four contrast pairs of every role stand in rows that divide four, by mouse`, async ({
    page,
  }) => {
    // protects=no pair stands alone on a row; fails_when=the pairs stand three and one
    // no_claim=the width of a swatch
    // Arrange
    await openSpecimen(page, PALETTE, size)

    // Each role in turn
    for (const role of ROLES) {
      // Act
      await page.locator('label.pick', { hasText: role }).click()
      const rows = await pairsPerRow(page)

      // Assert
      expect(rows, `${role} at ${String(size.width)}`).toEqual(
        ROWS_AT_WIDTH[size.width],
      )
    }
  })
}

// Each window gets a test of its own
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px the choices of Role and of Text size end at one edge where the two groups stand one above the other`, async ({
    page,
  }) => {
    // protects=the column of choices has one right edge; fails_when=Role is 302px wide and Text size 239px, two edges 63px apart
    // no_claim=the width of a choice
    // Arrange
    await openSpecimen(page, PALETTE, size)

    // Act
    const groups = await page.evaluate(() =>
      [...document.querySelectorAll('.ctl > fieldset')].map((group) => {
        const box = group.getBoundingClientRect()
        return { left: Math.round(box.left), right: Math.round(box.right) }
      }),
    )

    // Assert
    const isStacked = groups[0]?.left === groups[1]?.left
    // Side by side the groups keep their own widths; one above the other they end at one edge
    if (isStacked) {
      expect(groups[0]?.right).toBe(groups[1]?.right)
    } else {
      expect(groups[1]?.left).toBeGreaterThan(groups[0]?.right ?? 0)
    }
  })
}

test('at 768 px the arrow keys walk through the four roles and each keeps its pairs two by two', async ({
  page,
}) => {
  // protects=the keyboard reaches every role and each lays out whole; fails_when=an arrow key shows a role with three pairs and one
  // no_claim=the roles' colours
  // Arrange
  await openSpecimen(page, PALETTE, { width: 768, height: 1024 })
  await page.locator('#r-ocean').focus()
  const seen: number[][] = [await pairsPerRow(page)]

  // Act
  for (let step = 0; step < ROLES.length - 1; step += 1) {
    await page.keyboard.press('ArrowRight')
    seen.push(await pairsPerRow(page))
  }

  // Assert
  expect(seen).toEqual([
    [2, 2],
    [2, 2],
    [2, 2],
    [2, 2],
  ])
  await expect(page.locator('#r-sand')).toBeChecked()
})

test('the palette specimen has no axe violation arrived, with each role shown and with the large text size', async ({
  page,
}) => {
  // protects=an accessible palette in each state; fails_when=a swatch pair or a state breaks a rule axe holds
  // no_claim=the contrast ratios the page prints
  // Arrange
  await openSpecimen(page, PALETTE, { width: 1280, height: 800 })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  // Each role after the first
  for (const role of ROLES.slice(1)) {
    await page.locator('label.pick', { hasText: role }).click()
    found.push(...(await violationsIn(page, role)))
  }
  await page.locator('label.pick', { hasText: 'Large' }).click()
  found.push(...(await violationsIn(page, 'large text')))

  // Assert
  expect(found).toEqual([])
})

test.describe(
  'the palette on a phone with a touch screen',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    })

    test('a tap on Sand shows its four pairs in one column', async ({
      page,
    }) => {
      // protects=the touch path to a role; fails_when=a tap leaves the old role or lays the pairs out three and one
      // no_claim=a swipe
      // Arrange
      await page.goto(`/specimens/${PALETTE}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      await page.locator('label.pick', { hasText: 'Sand' }).tap()
      const rows = await pairsPerRow(page)

      // Assert
      expect(rows).toEqual([1, 1, 1, 1])
      await expect(
        page.getByText('Sand: this base needs dark text'),
      ).toBeVisible()
    })
  },
)

// ---------------------------------------------------------------------------------------------------------------------
// O13: the catalogue's nested radii
// ---------------------------------------------------------------------------------------------------------------------

/** The page of the catalogue specimen. */
const CATALOGUE = 'product-listing-page--catalog'

/** The least a nested radius may be, in CSS pixels (`DESIGN.md`'s rule of concentric radii). */
const LEAST_RADIUS_PX = 2

/** One card's radii and the room between its edge and its picture. */
interface CardRadii {
  /** The card's corner radius. */
  readonly cardRadius: number
  /** The distance between the card's outer edge and its picture: the padding and the border. */
  readonly inset: number
  /** The picture's corner radius. */
  readonly pictureRadius: number
}

/**
 * Reads the radii of every card that is on the screen and holds a picture.
 *
 * @param page - The page.
 * @returns One entry for each such card.
 */
async function cardRadii(page: Page): Promise<CardRadii[]> {
  return page.evaluate(() => {
    const cards: CardRadii[] = []
    // Each card on the screen
    for (const card of document.querySelectorAll('.card')) {
      const picture = card.querySelector('.thumb')
      // A card of the page that is hidden (the other page of the list) has no box
      if (!picture || card.getClientRects().length === 0) {
        continue
      }
      const style = getComputedStyle(card)
      cards.push({
        cardRadius: Number.parseFloat(style.borderTopLeftRadius),
        inset:
          Number.parseFloat(style.paddingTop) +
          Number.parseFloat(style.borderTopWidth),
        pictureRadius: Number.parseFloat(
          getComputedStyle(picture).borderTopLeftRadius,
        ),
      })
    }
    return cards
  })
}

/**
 * Asserts that every picture's radius is its card's radius minus the inset, and never under 2px.
 *
 * @param cards - What {@link cardRadii} read.
 * @param state - The name of the state, for the message.
 */
function expectConcentric(cards: readonly CardRadii[], state: string): void {
  expect(cards.length, `${state}: cards`).toBeGreaterThan(5)
  // Each card read
  for (const card of cards) {
    expect(card.pictureRadius, state).toBe(
      Math.max(LEAST_RADIUS_PX, card.cardRadius - card.inset),
    )
    expect(card.pictureRadius, `${state}: least`).toBeGreaterThanOrEqual(
      LEAST_RADIUS_PX,
    )
  }
}

// Each window gets a test of its own
for (const size of [WINDOWS[1], WINDOWS[3]]) {
  test(`at ${String(size?.width)} px every card's picture has its card's radius minus its inset, in the grid, the list and the compact grid`, async ({
    page,
  }) => {
    // protects=concentric corners; fails_when=an 8px picture sits 8px inside a 10px card
    // no_claim=the cards' colours
    // Arrange
    await openSpecimen(
      page,
      CATALOGUE,
      size ?? WINDOWS[1] ?? { width: 390, height: 844 },
    )

    // Act
    const grid = await cardRadii(page)
    await page.locator('label.pick', { hasText: 'List' }).click()
    const list = await cardRadii(page)
    await page.locator('label.pick', { hasText: 'Compact' }).click()
    const compact = await cardRadii(page)

    // Assert
    expectConcentric(grid, 'grid')
    expectConcentric(list, 'list')
    expectConcentric(compact, 'compact list')
    // The page names the grid's card at 10px with an 8px inset: the picture is 2px, not 8px
    expect(grid[0]).toEqual({ cardRadius: 10, inset: 8, pictureRadius: 2 })
  })
}

test('by keyboard the Compact density keeps the pictures concentric with the smaller inset', async ({
  page,
}) => {
  // protects=the compact card's radii follow its smaller padding; fails_when=the compact card keeps the comfortable picture radius
  // no_claim=the card's text
  // Arrange
  await openSpecimen(page, CATALOGUE, { width: 1280, height: 800 })
  await page.locator('#d-comfy').focus()

  // Act
  await page.keyboard.press('ArrowRight')
  const compact = await cardRadii(page)

  // Assert
  await expect(page.locator('#d-compact')).toBeChecked()
  expectConcentric(compact, 'compact grid')
  expect(compact[0]).toEqual({ cardRadius: 10, inset: 6, pictureRadius: 4 })
})

test('the catalogue specimen has no axe violation arrived, as a list, compact, with a filter on and with an empty result', async ({
  page,
}) => {
  // protects=an accessible catalogue in each state; fails_when=the cards' ring or a state breaks a rule axe holds
  // no_claim=the filter's wording
  // Arrange
  await openSpecimen(page, CATALOGUE, { width: 390, height: 844 })
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.locator('label.pick', { hasText: 'List' }).click()
  found.push(...(await violationsIn(page, 'list')))
  await page.locator('label.pick', { hasText: 'Compact' }).click()
  found.push(...(await violationsIn(page, 'compact list')))
  await page.locator('label.pick', { hasText: 'In stock' }).click()
  found.push(...(await violationsIn(page, 'in stock')))
  await page.locator('label.pick', { hasText: 'Gift wrap' }).click()
  await page.locator('label.pick', { hasText: 'New' }).click()
  found.push(...(await violationsIn(page, 'empty result')))

  // Assert
  expect(found).toEqual([])
})

test.describe(
  'the catalogue on a phone with a touch screen',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    })

    test('a tap on List and then on Compact keeps every picture concentric with its card', async ({
      page,
    }) => {
      // protects=the touch path to the views; fails_when=a view leaves a picture's radius at 8px
      // no_claim=scrolling
      // Arrange
      await page.goto(`/specimens/${CATALOGUE}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      await page.locator('label.pick', { hasText: 'List' }).tap()
      await page.locator('label.pick', { hasText: 'Compact' }).tap()
      const cards = await cardRadii(page)

      // Assert
      expectConcentric(cards, 'compact list by touch')
    })
  },
)
