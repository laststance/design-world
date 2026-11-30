import { expect, test } from '@playwright/test'

test('at 1280 by 720 the definition, the whole stage and the copy control are in the first screen, the stage at least 614 px wide', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const boxes = await page.evaluate(() => {
    const box = (
      selector: string,
    ): { top: number; bottom: number; width: number } => {
      const rect = document.querySelector(selector)?.getBoundingClientRect()
      return {
        top: rect?.top ?? -1,
        bottom: rect?.bottom ?? 9999,
        width: rect?.width ?? 0,
      }
    }
    return {
      definition: box('#blume-content article > h1 + p'),
      bar: box('.stage-bar'),
      view: box('.stage-view'),
      copy: box('.copy-control[data-tone="primary"] .copy-button'),
    }
  })

  // Assert
  expect({
    definitionInView:
      boxes.definition.top >= 0 && boxes.definition.bottom <= 720,
    barInView: boxes.bar.top >= 0 && boxes.bar.bottom <= 720,
    viewInView: boxes.view.top >= 0 && boxes.view.bottom <= 720,
    copyInView: boxes.copy.top >= 0 && boxes.copy.bottom <= 720,
    stageWideEnough: boxes.view.width >= 614,
  }).toEqual({
    definitionInView: true,
    barInView: true,
    viewInView: true,
    copyInView: true,
    stageWideEnough: true,
  })
})

test('at 1280 by 720 the stage scales the 1024 by 576 window to its width', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-layout',
    'scaled',
  )
  const frameBox = await page.locator('iframe.stage-frame').boundingBox()
  const viewBox = await page.locator('.stage-view').boundingBox()

  // Assert
  expect([
    Math.round(frameBox?.width ?? 0),
    Math.round(frameBox?.height ?? 0),
    Math.round(viewBox?.height ?? 0),
  ]).toEqual([615, 346, 346])
})

test('the scale follows the stage when the window is resized', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.setViewportSize({ width: 1440, height: 900 })

  // Assert
  await expect
    .poll(async () =>
      Math.round(
        (await page.locator('iframe.stage-frame').boundingBox())?.width ?? 0,
      ),
    )
    .toBe(710)
})

for (const windowSize of [
  { width: 720, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`at ${windowSize.width} px the copy control is fixed to the bottom of the screen and nothing scrolls sideways`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(windowSize)
    await page.goto('/atlas/components/drawer')

    // Act
    await page.mouse.wheel(0, 1200)
    const copy = page.locator('.copy-control[data-tone="primary"]')
    const copyBox = await copy.locator('.copy-button').boundingBox()
    const sidewaysOverflowPx = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )

    // Assert
    await expect(copy).toHaveCSS('position', 'fixed')
    await expect(copy.locator('.copy-button')).toBeInViewport()
    expect([
      Math.round((copyBox?.y ?? 0) + (copyBox?.height ?? 0)),
      sidewaysOverflowPx,
    ]).toEqual([windowSize.height - 16, 0])
  })
}

test('at 390 px the stage does not scale the window: the frame takes the stage width, so no control is shrunk', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })

  // Act
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-layout',
    'unscaled',
  )
  const frameBox = await page.locator('iframe.stage-frame').boundingBox()

  // Assert
  expect([
    Math.round(frameBox?.width ?? 0),
    Math.round(frameBox?.height ?? 0),
  ]).toEqual([342, 576])
})
