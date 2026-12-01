import { expect, test } from '@playwright/test'

// A tablet: its one pointer is coarse (the screen), and it has no hover. Chromium takes both from the Blink settings it
// is launched with, so that the page matches `(any-pointer: coarse)` and not `(pointer: fine)`: the stage lays the
// window out unscaled, at its own height
test.use({
  hasTouch: true,
  launchOptions: {
    args: [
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
  ).toEqual([819, 636, 819, 576])
  expect(isSpecimenWide).toBe(true)
})

test("on a tablet of 1366 by 1024 the stage lays the window out unscaled, at the stage's full width and at its own height under the label's strip, and the whole stage is in the first screen from 1067 px high", async ({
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
  await page.setViewportSize({ width: 1366, height: 1067 })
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
  ).toEqual([660, 636, 60, 660, 576])
  expect(isWholeStageInView).toBe(true)
})
