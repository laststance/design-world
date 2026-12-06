import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { touchGapsOf } from './chart-reading.ts'
import { recordedVariants } from './recorded-variants.ts'

/**
 * A chart's value is read by a finger as well as by a pointer (`DESIGN.md`, "Specimens: feedback, motion and states",
 * "A chart's value is read by a finger"; the visual scan of production, finding `v1-scan-S03-1`): the points of the line
 * chart showed their value on a hover and on the focus ring, and a tap sets neither, so a phone could not read the chart.
 * This file reads every chart specimen with a mouse and with a finger, and proves the read on pages wrong in one way each.
 */

/** The entries whose variants are charts: every value a chart draws has to be readable by a finger. */
const CHART_ENTRIES = [
  'bar-chart',
  'chart',
  'donut-chart',
  'line-chart',
  'pie-chart',
]

/** The time one chart specimen is given: each of its controls is read on a fresh load, in two windows. */
const MS_PER_CHART_PAGE = 120_000

/**
 * Opens a specimen's page and waits until its island runs and its faces are in.
 *
 * @param page - The browser's page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// One test for each variant of a chart entry, so that the chart that fails names itself
for (const variant of recordedVariants().filter(({ entry }) =>
  CHART_ENTRIES.includes(entry),
)) {
  test(
    `every value that a hover shows on ${variant.id} is shown by a tap on a phone, so that a finger reads the chart`,
    { tag: '@chromium' },
    async ({ browser }) => {
      // Arrange
      test.setTimeout(MS_PER_CHART_PAGE)
      const address = `/specimens/${variant.id}`

      // Act
      const gaps = await touchGapsOf(browser, async (page) => {
        await openSpecimen(page, address)
      })

      // Assert
      expect(gaps).toEqual([])
    },
  )
}

test(
  'the read of a chart reports a point whose label only a hover or the focus ring shows, and passes a point that is a choice, a card that prints its values and a control that says where its values stand',
  { tag: '@chromium' },
  async ({ browser }) => {
    // Arrange
    const markup = `
      <style>
        body { margin: 24px; font: 16px sans-serif; background: #111; color: #eee; }
        .point { position: relative; display: inline-block; width: 44px; height: 44px; margin: 8px; border: 1px solid #555; }
        .point .tip { display: none; position: absolute; top: 100%; white-space: nowrap; }
        .point input { position: absolute; inset: 0; opacity: 0; margin: 0; }
        @media (hover: hover) {
          .hover-only:hover .tip { display: block; }
        }
        .hover-only:focus-visible .tip { display: block; }
        .a-choice:hover .tip, .a-choice:has(input:checked) .tip { display: block; }
      </style>
      <section>
        <h2>Hover only</h2>
        <button class="point hover-only" type="button">One<span class="tip">Week 1: 4 paid</span></button>
      </section>
      <section>
        <h2>A choice</h2>
        <label class="point a-choice"><input type="radio" name="week"><span class="tip">Week 2: 6 paid</span></label>
      </section>
      <section>
        <h2>Printed</h2>
        <button class="point hover-only" type="button">Three<span class="tip">Week 3: 5 paid</span></button>
        <p>Week 3: 5 paid</p>
      </section>
      <section>
        <h2>Said elsewhere</h2>
        <button class="point hover-only" type="button" data-values-elsewhere="The figures stand in the table under the chart.">Four<span class="tip">Week 4: 9 paid</span></button>
      </section>
    `

    // Act
    const gaps = await touchGapsOf(browser, async (page) => {
      await page.setContent(markup)
    })

    // Assert
    expect(gaps).toEqual([
      'button.point.hover-only "OneWeek 1: 4 paid": a hover shows "Week 1: 4 paid" and a tap does not',
    ])
  },
)
