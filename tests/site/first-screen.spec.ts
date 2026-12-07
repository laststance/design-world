import { expect, test } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { definitionExtraPx } from './entry-definition.ts'
import { waitForScrollToSettle } from './scroll-settled.ts'
import { pressTab } from './tab-key.ts'

test(
  'at 1280 by 800 the definition and the stage are in the first screen, the stage 936 px wide and its view starting under the definition',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    // The figures are of the page at rest: its blocks stand 28px lower until they have risen
    await waitForArrivalToEnd(page)
    const extraDefinitionPx = await definitionExtraPx(page)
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
      }
    })

    // Assert
    expect({
      definitionInView:
        boxes.definition.top >= 0 && boxes.definition.bottom <= 800,
      barInView: boxes.bar.top >= 0 && boxes.bar.bottom <= 800,
      viewStartsUnderDefinition: boxes.view.top > boxes.definition.bottom,
      // 320px for a definition of two lines; each line the machine's letters add moves the view down by as much
      viewTopAtMost: boxes.view.top <= 320 + extraDefinitionPx,
      viewWidth: Math.round(boxes.view.width),
    }).toEqual({
      definitionInView: true,
      barInView: true,
      viewStartsUnderDefinition: true,
      viewTopAtMost: true,
      viewWidth: 936,
    })
  },
)

test(
  'at 1280 by 800 the stage scales the 1024 by 576 window to its width, which is the whole column',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-layout',
      'scaled',
    )
    const frameBox = await page.locator('iframe.stage-frame').boundingBox()
    const viewBox = await page.locator('.stage-view').boundingBox()

    // Assert
    // 936 by 526.5 (0.914 of 1024 by 576): the heights rounded down, so that a hair of drift cannot tip a half
    expect([
      Math.round(frameBox?.width ?? 0),
      Math.floor(frameBox?.height ?? 0),
      Math.floor(viewBox?.height ?? 0),
    ]).toEqual([936, 526, 526])
  },
)

test('the scale follows the stage when the window is resized, and stops at 1: the stage is never wider than its window', async ({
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
    .toBe(1024)
})

// A tablet's window and a phone's, each a test of its own, so that the width that fails names itself
for (const windowSize of [
  { width: 720, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`at ${windowSize.width} px nothing on the entry page is fixed to the screen and nothing scrolls sideways`, async ({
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
    const fixedElements = await page.evaluate(() =>
      [...document.querySelectorAll('[data-entry-page], [data-entry-page] *')]
        .filter((element) => getComputedStyle(element).position === 'fixed')
        .map((element) => `${element.tagName} ${element.className}`),
    )
    const sidewaysOverflowPx = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )

    // Assert
    expect([fixedElements, sidewaysOverflowPx]).toEqual([[], 0])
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

// Two sizes at which a control could come to rest behind the top bar
for (const windowSize of [
  { width: 1100, height: 700 },
  { width: 320, height: 568 },
]) {
  test(`at ${windowSize.width} by ${windowSize.height} the keyboard never goes to a control that lies wholly behind the top bar`, async ({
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
      // The control is judged where the page comes to rest: WebKit on Linux eases the scroll to it
      await waitForScrollToSettle(page)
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
      // A control that none of the three points shows is taken to lie behind the top bar
      if (stop?.isSeen === false) {
        hidden.push(stop.words)
      }
    }

    // Assert
    expect(stops.size).toBeGreaterThan(15)
    expect(hidden).toEqual([])
  })
}

test('between a tablet and a wide window the stage and Used for stand below each other, from a column of 1156 px on (a window of 1500 px) beside each other', async ({
  page,
}) => {
  // Arrange
  const placed: string[] = []
  await page.goto('/atlas/components/drawer')

  // Act
  for (const width of [1000, 1100, 1263, 1280, 1499, 1500, 1600]) {
    await page.setViewportSize({ width, height: 800 })
    const stage = await page.locator('.stage').boundingBox()
    const usedFor = await page
      .locator('.first-screen-side .entry-used-for')
      .boundingBox()
    const isBeside =
      (usedFor?.x ?? 0) >= (stage?.x ?? 0) + (stage?.width ?? Infinity)
    placed.push(`${width}: ${isBeside ? 'beside' : 'below'}`)
  }

  // Assert
  expect(placed).toEqual([
    '1000: below',
    '1100: below',
    '1263: below',
    '1280: below',
    '1499: below',
    '1500: beside',
    '1600: beside',
  ])
})

test('the extra height of an entry definition is read for two lines and for three, and a definition of four lines fails the read', async ({
  page,
}) => {
  // Arrange
  // The lines are set apart by line breaks and a fixed line height, so that no machine's letters decide how many there are
  const definitionOf = (lines: number): string =>
    `<div id="blume-content"><article><h1>Drawer</h1><p style="margin: 0; line-height: 28.05px; white-space: pre">${Array.from({ length: lines }, (_, index) => `line ${String(index + 1)}`).join('\n')}</p></article></div>`

  // Act
  await page.setContent(definitionOf(2))
  const twoLines = await definitionExtraPx(page)
  await page.setContent(definitionOf(3))
  const threeLines = await definitionExtraPx(page)
  await page.setContent(definitionOf(4))
  const fourLines = definitionExtraPx(page)

  // Assert
  expect(twoLines).toBe(0)
  expect(threeLines).toBe(28)
  await expect(fourLines).rejects.toThrow()
})
