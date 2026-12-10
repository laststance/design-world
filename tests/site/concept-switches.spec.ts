import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { recordedVariants } from './recorded-variants.ts'

/**
 * A concept's specimen is operated (`DESIGN.md`, "A concept's specimen is operated, and a drawn control works or is a
 * picture"; issue #530): a row of chips (`div.picks`) that draw hidden radios or check boxes switches the states its
 * drawing shows. The sweep of every specimen page runs axe on a page as it arrives, and a state that a press makes is
 * read nowhere else (`DESIGN.md`, "A specimen that has states ... has a spec that runs axe through
 * {@link axeResultsOf} in each of them"). This file presses each chip of every such specimen in turn and runs axe after
 * each press.
 */

/** The specimens' folder, from which a variant names its specimen's file. */
const SPECIMENS_ROOT = new URL('../../specimens/', import.meta.url)

/** The markup of a row of chips that switches a concept's drawing. */
const CHIP_ROW = 'class="picks '

/** The variants whose static specimen holds a row of chips, read from the specimens' own files. */
const SWITCHED_VARIANTS = recordedVariants().filter(
  (variant) =>
    variant.specimen.endsWith('.html') &&
    readFileSync(new URL(variant.specimen, SPECIMENS_ROOT), 'utf8').includes(
      CHIP_ROW,
    ),
)

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

test('the switched concept specimens are the forty of issue #530 or more, so that the sweep below reads them', () => {
  // Arrange
  const ids = SWITCHED_VARIANTS.map((variant) => variant.id)

  // Act
  const count = ids.length

  // Assert
  expect(count).toBeGreaterThanOrEqual(40)
  expect(ids).toContain('ascender--lines')
  expect(ids).toContain('additive-colour--states')
})

// Each switched specimen gets a test of its own, so that the pages run side by side
for (const variant of SWITCHED_VARIANTS) {
  test(`the specimen ${variant.id} has no axe violation as it arrives and after a press of each of its chips`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(`/specimens/${variant.id}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const chips = page.locator('.picks > label.pick')
    const count = await chips.count()
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    // Each chip in turn: a radio is chosen, a check box is turned over
    for (let index = 0; index < count; index += 1) {
      const chip = chips.nth(index)
      const words = (await chip.innerText()).trim()
      await chip.click()
      found.push(...(await violationsIn(page, `after ${words}`)))
    }

    // Assert
    expect(count).toBeGreaterThan(1)
    expect(found).toEqual([])
  })
}
