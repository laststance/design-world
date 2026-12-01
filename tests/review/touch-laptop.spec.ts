import { expect, test } from '@playwright/test'

// A laptop with a touch screen: its primary pointer is fine (a trackpad) and a coarse one is there beside it (the
// screen). Chromium takes both from the Blink settings it is launched with, so that the page matches
// `(pointer: fine)` and `(any-pointer: coarse)` at once
test.use({
  launchOptions: {
    args: [
      '--blink-settings=availablePointerTypes=6,primaryPointerType=4,availableHoverTypes=6,primaryHoverType=4',
    ],
  },
})

test('on a laptop with a touch screen the label that lets the reader into the specimen always shows, in a strip above the specimen, which the stage still scales to its width', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/atlas/components/drawer')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  const label = operate.locator('.stage-pill')

  // Act
  const pointers = await page.evaluate(() => [
    matchMedia('(pointer: fine)').matches,
    matchMedia('(any-pointer: coarse)').matches,
  ])
  const view = await page.locator('.stage-view').boundingBox()
  const labelBox = await label.boundingBox()
  const specimen = await page.locator('iframe.stage-frame').boundingBox()
  const operateBox = await operate.boundingBox()

  // Assert
  expect(pointers).toEqual([true, true])
  // Shown with neither the pointer over the stage nor focus on it
  await expect(label).toBeVisible()
  await expect(label).toHaveCSS('opacity', '1')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-layout',
    'scaled',
  )
  // Where the label, the scaled specimen and the button that takes the press stand, from the view's top
  expect(
    view && labelBox && specimen && operateBox
      ? [
          Math.round(labelBox.y - view.y),
          Math.round(labelBox.y + labelBox.height - view.y),
          Math.round(specimen.y - view.y),
          Math.round(specimen.width),
          Math.round(specimen.height),
          Math.round(operateBox.y - view.y),
          Math.round(operateBox.height - view.height),
        ]
      : null,
  ).toEqual([8, 52, 60, 615, 346, 0, 0])
})

test('on a laptop with a touch screen at 1280 by 837 the definition, the whole stage with its strip and the copy control are in the first screen', async ({
  page,
}) => {
  // Arrange
  // Without motion the page's blocks stand in their places from the start
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 837 })

  // Act
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const boxes = await page.evaluate(() => {
    const box = (selector: string): { top: number; bottom: number } => {
      const rect = document.querySelector(selector)?.getBoundingClientRect()
      return { top: rect?.top ?? -1, bottom: rect?.bottom ?? 9999 }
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
      boxes.definition.top >= 0 && boxes.definition.bottom <= 837,
    barInView: boxes.bar.top >= 0 && boxes.bar.bottom <= 837,
    viewInView: boxes.view.top >= 0 && boxes.view.bottom <= 837,
    copyInView: boxes.copy.top >= 0 && boxes.copy.bottom <= 837,
  }).toEqual({
    definitionInView: true,
    barInView: true,
    viewInView: true,
    copyInView: true,
  })
})

test("on a laptop with a touch screen a wide, short window still shows the whole stage under the title and the definition, the label's strip and the picture under it", async ({
  page,
}) => {
  // Arrange
  // Without motion the page's blocks stand in their places from the start
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const windowSizes = [
    { width: 1600, height: 860 },
    { width: 1920, height: 900 },
  ]
  const overflowsPx: number[] = []

  // Act
  // Each window in turn: how far the stage's view reaches below the first screen
  for (const windowSize of windowSizes) {
    await page.setViewportSize(windowSize)
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-layout',
      'scaled',
    )
    const view = await page.locator('.stage-view').boundingBox()
    overflowsPx.push(
      Math.max(
        0,
        Math.round((view?.y ?? 0) + (view?.height ?? 9999) - windowSize.height),
      ),
    )
  }

  // Assert
  expect(overflowsPx).toEqual([0, 0])
})
