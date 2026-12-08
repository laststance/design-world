import { expect, test } from '@playwright/test'

import { definitionExtraPx } from './entry-definition.ts'

// A tablet: its one pointer is coarse (the screen), and it has no hover. Chromium takes both from the Blink settings it
// is launched with, so that the page matches `(any-pointer: coarse)` and not `(pointer: fine)`: the stage lays the
// window out unscaled, at its own height
test.use({
  hasTouch: true,
  launchOptions: {
    args: [
      '--enable-features=CDPScreenshotNewSurface,SkipListAccountsWithoutGaiaCookies,OverlayScrollbar:mode/overlay',
      '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
    ],
  },
})

test('on a tablet a wide, short window keeps the stage at its full width, since an unscaled window is no shorter on a narrower stage: the Push variant keeps its panel beside the list', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1600, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--push')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const pointers = await page.evaluate(() => [
    matchMedia('(pointer: fine)').matches,
    matchMedia('(any-pointer: coarse)').matches,
  ])
  const view = await page.locator('.stage-view').boundingBox()
  const specimen = await page.locator('iframe.stage-frame').boundingBox()
  // The width from which the Push variant opens its panel beside the list instead of under it
  const isSpecimenWide = await page
    .locator('iframe.stage-frame')
    .contentFrame()
    .locator('html')
    .evaluate(() => matchMedia('(min-width: 768px)').matches)

  // Assert
  expect(pointers).toEqual([false, true])
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-layout',
    'unscaled',
  )
  // The view's width and height, and the running specimen's, which lays out at the view's width
  expect(
    view && specimen
      ? [
          Math.round(view.width),
          Math.round(view.height),
          Math.round(specimen.width),
          Math.round(specimen.height),
        ]
      : null,
  ).toEqual([880, 636, 880, 576])
  expect(isSpecimenWide).toBe(true)
})

test('on a tablet the strip offers "Leave the specimen" while the reader is inside the specimen, a target at least 44 px each way in the place of the label, which leaves the specimen with focus on "Operate the specimen"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1366, height: 1024 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await operate.tap()
  await expect(view).toHaveAttribute('data-entered', '')
  const leave = page.getByRole('button', { name: 'Leave the specimen' })
  await expect(leave).toBeVisible()
  const viewBox = await view.boundingBox()
  const leaveBox = await leave.boundingBox()
  const labelBox = await leave.locator('.stage-pill').boundingBox()

  // Act
  await leave.tap()

  // Assert
  // Where the button, the whole strip above the specimen, and its label stand from the view's top, and whether the
  // button is 44 px wide or more
  expect(
    viewBox && leaveBox && labelBox
      ? [
          Math.round(leaveBox.y - viewBox.y),
          Math.round(leaveBox.y + leaveBox.height - viewBox.y),
          Math.round(labelBox.y - viewBox.y),
          Math.round(labelBox.y + labelBox.height - viewBox.y),
          leaveBox.width >= 44,
        ]
      : null,
  ).toEqual([0, 60, 8, 52, true])
  await expect(operate).toBeFocused()
  await expect(view).not.toHaveAttribute('data-entered')
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('on a tablet a tap on the words beside "Leave the specimen" leaves the specimen as a tap on the button does: its click does not let the reader back in through "Operate the specimen", which takes its place', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1366, height: 1024 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await operate.tap()
  await expect(view).toHaveAttribute('data-entered', '')
  const words = view.getByText('or press outside it', { exact: true })
  await expect(words).toBeVisible()
  const wordsBox = await words.boundingBox()

  // Act
  // A finger on the middle of the words, whatever takes the press there
  await page.touchscreen.tap(
    (wordsBox?.x ?? 0) + (wordsBox?.width ?? 0) / 2,
    (wordsBox?.y ?? 0) + (wordsBox?.height ?? 0) / 2,
  )

  // Assert
  // A tap that let the reader back in would leave focus in the frame, never on "Operate the specimen"
  await expect(operate).toBeFocused()
  await expect(view).not.toHaveAttribute('data-entered')
})

test("on a tablet of 1366 by 1024 the stage lays the window out unscaled, at the stage's full width and at its own height under the label's strip, and the whole stage is in the first screen from 977 px high", async ({
  page,
}) => {
  // Arrange
  // Without motion the page's blocks stand in their places from the start
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1366, height: 1024 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  const view = await page.locator('.stage-view').boundingBox()
  const specimen = await page.locator('iframe.stage-frame').boundingBox()
  // 977px is the window for a definition of two lines; each line the machine's letters add takes the stage down by as much
  await page.setViewportSize({
    width: 1366,
    height: 977 + (await definitionExtraPx(page)),
  })
  const isWholeStageInView = await page
    .locator('.stage-view')
    .evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return rect.top >= 0 && rect.bottom <= innerHeight
    })

  // Assert
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-layout',
    'unscaled',
  )
  // The view's width and height, where the running specimen starts below its top, and the specimen's own size
  expect(
    view && specimen
      ? [
          Math.round(view.width),
          Math.round(view.height),
          Math.round(specimen.y - view.y),
          Math.round(specimen.width),
          Math.round(specimen.height),
        ]
      : null,
  ).toEqual([1022, 636, 60, 1022, 576])
  expect(isWholeStageInView).toBe(true)
})

test('on a touch tablet of 768px or 844px the top bar search field hides the keyboard shortcut hint', async ({
  page,
}) => {
  // Arrange
  const hints: string[] = []

  // Act
  // Measure both tablet portrait (768px) and phone landscape (844px)
  for (const [width, height] of [
    [768, 1024],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const hint = await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .evaluate((field) => getComputedStyle(field, '::after').content)
    hints.push(hint)
  }

  // Assert
  expect(hints).toEqual(['none', 'none'])
})

test('on a touch screen tapping Blume heading anchors leaves no sticky hover mark lit', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('/about')
  const anchor = page.locator('a.blume-heading-anchor').first()
  await expect(anchor).toBeVisible()

  // Act
  await anchor.tap()
  const session = await page.context().newCDPSession(page)
  await session.send('DOM.enable')
  await session.send('CSS.enable')
  const { root } = await session.send('DOM.getDocument', { depth: 0 })
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: 'a.blume-heading-anchor',
  })
  await session.send('CSS.forcePseudoState', {
    nodeId,
    forcedPseudoClasses: ['hover'],
  })
  const afterOpacity = await anchor.evaluate(
    (element) => getComputedStyle(element, '::after').opacity,
  )

  // Assert
  expect(afterOpacity).toBe('0')
})
