import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/**
 * The pages whose own `select` and `input[type=range]` the site draws itself, each with the kinds of control it has:
 * the Variants index's Area list and the three exhibitions' pieces (`theme.css`: `select.pill`, `select.drawn-select`,
 * `input.drawn-range`).
 */
const PAGES = [
  { address: '/variants', kinds: ['select'] },
  { address: '/exhibitions/easing-twelve-curves', kinds: ['range', 'select'] },
  { address: '/exhibitions/five-ways-to-wait', kinds: ['range'] },
  { address: '/exhibitions/liquid-glass-layer-by-layer', kinds: ['range'] },
] as const

/**
 * Opens a page and waits until it is whole: its islands run and an exhibition's pieces are on it. A control that is not
 * there yet is no control to look at.
 *
 * @param page - The browser's page.
 * @param address - The address to open.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  await expect(
    page.locator('[data-exhibition-piece]:not(:has([data-piece]))'),
  ).toHaveCount(0)
}

// One test for each page, so that a page that fails says which
for (const { address, kinds } of PAGES) {
  test(`every select and range of ${address} has no native look and keeps the inner ring of the focus mark when the keyboard reaches it`, async ({
    page,
  }) => {
    // Arrange
    await openWhole(page, address)
    const controls = page.locator('select, input[type="range"]')
    const count = await controls.count()
    const found: { kind: string; state: Record<string, string> }[] = []

    // Act
    // Each control in turn: the focus goes to it, back one stop and on again, so that the keyboard is what brought it
    for (let index = 0; index < count; index += 1) {
      const control = controls.nth(index)
      await control.focus()
      await pressTab(page, 'back')
      await pressTab(page)
      found.push(
        await control.evaluate((element) => {
          const style = getComputedStyle(element)
          return {
            kind: element instanceof HTMLSelectElement ? 'select' : 'range',
            state: {
              focused: String(element === document.activeElement),
              appearance: style.appearance,
              shadow: style.boxShadow,
              outline: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`,
            },
          }
        }),
      )
    }

    // Assert
    // A page whose controls did not load would pass on nothing
    expect(count).toBeGreaterThan(0)
    expect([...new Set(found.map(({ kind }) => kind))].toSorted()).toEqual(
      [...kinds].toSorted(),
    )
    // The inner ring is the black shadow, and WebKit clears it from a control that keeps its native look
    expect(found.map(({ state }) => state)).toEqual(
      found.map(() => ({
        focused: 'true',
        appearance: 'none',
        shadow: 'rgb(0, 0, 0) 0px 0px 0px 2px',
        outline: '2px solid rgb(255, 255, 255)',
      })),
    )
  })
}

// The exhibitions' pieces size their controls themselves; the Variants index's list is the pill's own 36px
for (const { address } of PAGES.slice(1)) {
  test(`every select and range of ${address} stays 44px high, so that a finger lands on it`, async ({
    page,
  }) => {
    // Arrange
    await openWhole(page, address)
    const controls = page.locator('select, input[type="range"]')

    // Act
    const heights = await controls.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().height),
    )

    // Assert
    expect(heights.length).toBeGreaterThan(0)
    expect(heights.filter((height) => height !== 44)).toEqual([])
  })
}
