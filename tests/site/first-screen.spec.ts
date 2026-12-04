import { expect, test } from '@playwright/test'

import { pressTab } from './tab-key.ts'

test(
  'at 1280 by 720 the definition, the whole stage and the copy control are in the first screen, the stage at least 614 px wide',
  { tag: '@desktop' },
  async ({ page }) => {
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
  },
)

test(
  'at 1280 by 720 the stage scales the 1024 by 576 window to its width',
  { tag: '@desktop' },
  async ({ page }) => {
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
  },
)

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

// A tablet's window and a phone's, each a test of its own, so that the width that fails names itself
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
    // The page scrolls by its own call: an iPhone and an iPad have no mouse wheel (mobile WebKit takes none)
    await page.evaluate(() => {
      scrollBy(0, 1200)
    })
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

test('nothing around the fixed copy control holds it away from the screen, in older browsers neither', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })

  // Act
  await page.goto('/atlas/components/drawer')
  const holders = await page
    .locator('.first-screen-prompt > .copy-control')
    .evaluate((control) => {
      const found: string[] = []
      // Whatever makes an element the one that fixed elements inside it are placed by; a size container did so before
      // Safari 18.4, Chrome 129 and Firefox 133
      const properties = [
        'containerType',
        'contain',
        'transform',
        'translate',
        'rotate',
        'scale',
        'perspective',
        'filter',
        'backdropFilter',
        'willChange',
      ] as const
      // Each ancestor of the control is looked at, since any one of them could be what fixed elements are placed by
      for (
        let element = control.parentElement;
        element !== null;
        element = element.parentElement
      ) {
        const style = getComputedStyle(element)
        // Each property is read on its own, so that a finding names the one that holds the control
        for (const property of properties) {
          // Any value but the initial one makes the element what fixed elements inside it are placed by
          if (!['none', 'normal', 'auto', ''].includes(style[property])) {
            found.push(
              `${element.tagName} ${element.className}: ${property} ${style[property]}`,
            )
          }
        }
      }
      return found
    })

  // Assert
  expect(holders).toEqual([])
})

// A phone, a tablet, and a laptop's window beside the sidebar: wherever the copy control is fixed to the screen
for (const windowSize of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1100, height: 700 },
]) {
  test(`at ${windowSize.width} px the page ends above the fixed copy control: its last links lie free`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(windowSize)
    await page.goto('/atlas/components/drawer')

    // Act
    await page.evaluate(() => {
      scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: 'instant',
      })
    })
    // The page's Next card, whichever entry follows Drawer in the order of the area
    const nextCard = page.getByRole('link', { name: /^Next /u })
    const card = await nextCard.boundingBox()
    const control = await page
      .locator('.first-screen-prompt > .copy-control')
      .boundingBox()

    // Assert
    await expect(nextCard).toBeInViewport({ ratio: 1 })
    expect((card?.y ?? 0) + (card?.height ?? 0)).toBeLessThanOrEqual(
      control?.y ?? 0,
    )
  })
}

// Two sizes at which a control used to come to rest behind the copy control
for (const windowSize of [
  { width: 1100, height: 700 },
  { width: 320, height: 568 },
]) {
  test(`at ${windowSize.width} by ${windowSize.height} the keyboard never goes to a control that lies wholly behind the copy control or the top bar`, async ({
    page,
  }) => {
    // Arrange
    // Without motion the page has scrolled to the control by the time it is looked for
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(windowSize)
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    const stops = new Set<string>()
    const hidden: string[] = []

    // Act
    for (let press = 0; press < 45; press += 1) {
      await pressTab(page)
      const stop = await page.evaluate(() => {
        const element = document.activeElement
        // Focus on the page itself, or on nothing, has left the controls: there is no stop to judge
        if (element === null || element === document.body) {
          return null
        }
        const { left, top, width, height } = element.getBoundingClientRect()
        const isSeen = [0.1, 0.5, 0.9].some((part) => {
          const hit = document.elementFromPoint(
            left + width * part,
            top + height * part,
          )
          return (
            hit !== null && (element.contains(hit) || hit.contains(element))
          )
        })
        return { words: element.textContent.trim(), isSeen }
      })
      stops.add(stop?.words ?? '')
      // A control that none of the three points shows is taken to lie behind the copy control or the top bar
      if (stop?.isSeen === false) {
        hidden.push(stop.words)
      }
    }

    // Assert
    expect(stops.size).toBeGreaterThan(15)
    expect(hidden).toEqual([])
  })
}

test('between a tablet and a wide window the stage and the Prompt stand below each other, from 1264 px on beside each other', async ({
  page,
}) => {
  // Arrange
  const placed: string[] = []
  await page.goto('/atlas/components/drawer')

  // Act
  for (const width of [1000, 1100, 1263, 1264, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const stage = await page.locator('.stage').boundingBox()
    const prompt = await page
      .locator('[data-variant-part="drawer--overlay"].first-screen-prompt-text')
      .boundingBox()
    const isBeside =
      (prompt?.x ?? 0) >= (stage?.x ?? 0) + (stage?.width ?? Infinity)
    placed.push(`${width}: ${isBeside ? 'beside' : 'below'}`)
  }

  // Assert
  expect(placed).toEqual([
    '1000: below',
    '1100: below',
    '1263: below',
    '1264: beside',
    '1440: beside',
  ])
})
