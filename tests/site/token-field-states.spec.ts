import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The token field's read-only box is as tall as what it holds (the design review of the pull request of #1038, #1039,
 * #1041 and #1045, #1058): at 342 and 390px its empty read-only field wrapped onto a line of its own under the token,
 * and the box held an empty band 64px tall.
 */

/** The specimen page of the token field's states. */
const TOKEN_STATES = '/specimens/token-field--states'

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`the token field's read-only box holds its token and its field on one line, as tall as the taller of them, at ${String(width)}px (#1058)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, TOKEN_STATES)
    const box = page.locator('.tf').filter({
      has: page.getByRole('textbox', { name: 'Recipients, read-only' }),
    })

    // Act
    const parts = await box.evaluate((element) => {
      const outer = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      const insideHeight =
        outer.height -
        Number.parseFloat(style.paddingTop) -
        Number.parseFloat(style.paddingBottom) -
        Number.parseFloat(style.borderTopWidth) -
        Number.parseFloat(style.borderBottomWidth)
      const children = [...element.children].map((child) =>
        child.getBoundingClientRect(),
      )
      return {
        insideHeight,
        middles: children.map((child) =>
          Math.round(child.top + child.height / 2),
        ),
        tallest: Math.max(...children.map((child) => child.height)),
      }
    })

    // Assert
    expect(parts.middles).toHaveLength(2)
    // The token and the field stand on one line, their middles within a pixel
    expect(
      Math.abs((parts.middles[0] ?? 0) - (parts.middles[1] ?? 0)),
    ).toBeLessThanOrEqual(1)
    // The box's inside is as tall as the taller of the two, with no band below them
    expect(Math.abs(parts.insideHeight - parts.tallest)).toBeLessThanOrEqual(1)
  })
}
