import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/** A phone's window, with a touch screen: a coarse pointer and no hover. */
const PHONE = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
} as const

/**
 * Opens the Presets variant on its own page and waits until its island has run.
 *
 * @param page - The page.
 */
async function openPresets(page: Page): Promise<void> {
  await page.goto('/specimens/image-well--presets')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the card of a look in the group "Looks".
 *
 * @param page - The page.
 * @param name - The look's name: `Dusk`, `Sunny`, `Quiet` or `Custom look`.
 * @returns The card, a radio.
 */
function cardOf(page: Page, name: string): Locator {
  return page.getByRole('radio', { name: new RegExp(`^${name}`, 'u') })
}

/**
 * Reads where the heading "Customize" stands, from the top of the specimen's scroller.
 *
 * @param page - The page.
 * @returns The heading's top, in pixels.
 */
async function customizeTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const heading = [...document.querySelectorAll('h3')].find(
      (candidate) => candidate.textContent === 'Customize',
    )
    return (
      (heading?.getBoundingClientRect().top ?? -1) +
      (document.querySelector('main')?.scrollTop ?? 0)
    )
  })
}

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

test.describe('the Custom look card on a phone', { tag: '@chromium' }, () => {
  test.use(PHONE)

  // protects=the words under the three looks are a look, not a bare label; fails_when="Custom look" is text with no card
  test('is a card with a thumbnail and a border, as tall as the three looks above it, and it is the one in use at the start', async ({
    page,
  }) => {
    // Arrange
    await openPresets(page)
    const custom = cardOf(page, 'Custom look')
    const dusk = cardOf(page, 'Dusk')

    // Act
    const customBox = await custom.boundingBox()
    const duskBox = await dusk.boundingBox()
    const customBorder = await custom.evaluate(
      (element) => getComputedStyle(element).borderTopWidth,
    )
    const thumbnail = await custom
      .locator('span')
      .first()
      .evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
        picture: getComputedStyle(element).backgroundImage !== 'none',
      }))

    // Assert
    await expect(custom).toBeVisible()
    await expect(custom).toHaveAttribute('aria-checked', 'true')
    expect(customBorder).toBe('1px')
    expect(customBox?.height).toBe(duskBox?.height)
    expect(customBox?.width).toBe(duskBox?.width)
    expect(thumbnail).toEqual({ width: 64, height: 48, picture: true })
    await expect(custom).toContainText('Made by the settings below')
  })

  test('is dashed and empty while a look is in use, and the heading "Customize" stays where it was', async ({
    page,
  }) => {
    // Arrange
    await openPresets(page)
    const topBefore = await customizeTop(page)

    // Act
    await cardOf(page, 'Dusk').tap()
    const topWithLook = await customizeTop(page)
    const custom = cardOf(page, 'Custom look')
    const style = await custom.evaluate(
      (element) => getComputedStyle(element).borderTopStyle,
    )
    const picture = await custom
      .locator('span')
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundImage)

    // Assert
    await expect(custom).toHaveAttribute('aria-checked', 'false')
    await expect(cardOf(page, 'Dusk')).toHaveAttribute('aria-checked', 'true')
    await expect(custom).toContainText('Change a setting below')
    expect(style).toBe('dashed')
    expect(picture).toBe('none')
    expect(Math.abs(topWithLook - topBefore)).toBeLessThanOrEqual(1)
  })

  test('takes the look back when the opacity is changed by hand, with the heading in the same place', async ({
    page,
  }) => {
    // Arrange
    await openPresets(page)
    await cardOf(page, 'Sunny').tap()
    const topWithLook = await customizeTop(page)

    // Act
    await page.getByRole('slider', { name: 'Panel opacity' }).focus()
    await page.keyboard.press('ArrowRight')

    // Assert
    await expect(cardOf(page, 'Custom look')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(cardOf(page, 'Sunny')).toHaveAttribute('aria-checked', 'false')
    expect(
      Math.abs((await customizeTop(page)) - topWithLook),
    ).toBeLessThanOrEqual(1)
  })
})

test.describe(
  'the heading "Customize" in the stage\'s 342 px window',
  { tag: '@chromium' },
  () => {
    test.use({
      viewport: { width: 342, height: 800 },
      hasTouch: true,
      isMobile: true,
    })

    // protects=nothing moves under a finger that changes a setting; fails_when=the card's words wrap in one state only
    test('stays where it was when a look is pressed and when the opacity is changed by hand', async ({
      page,
    }) => {
      // Arrange
      await openPresets(page)
      const topAtStart = await customizeTop(page)

      // Act
      await cardOf(page, 'Quiet').tap()
      const topWithLook = await customizeTop(page)
      await page.getByRole('slider', { name: 'Panel opacity' }).focus()
      await page.keyboard.press('ArrowRight')
      const topCustomAgain = await customizeTop(page)

      // Assert
      expect(Math.abs(topWithLook - topAtStart)).toBeLessThanOrEqual(1)
      expect(Math.abs(topCustomAgain - topAtStart)).toBeLessThanOrEqual(1)
    })
  },
)

test.describe(
  'the Custom look card with a mouse and with the keyboard',
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('does nothing when it is pressed, since it is made by the settings and never chosen', async ({
      page,
    }) => {
      // Arrange
      await openPresets(page)
      await cardOf(page, 'Quiet').click()

      // Act
      await cardOf(page, 'Custom look').click({ force: true })

      // Assert
      await expect(cardOf(page, 'Quiet')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(cardOf(page, 'Custom look')).toBeDisabled()
    })

    test('is skipped by the arrow keys, which go round the three looks and never stop on it', async ({
      page,
    }) => {
      // Arrange
      await openPresets(page)
      await cardOf(page, 'Dusk').focus()
      const stops: string[] = []

      // Act
      for (let press = 0; press < 5; press++) {
        await page.keyboard.press('ArrowDown')
        stops.push(
          await page.evaluate(
            () => document.activeElement?.textContent?.slice(0, 4) ?? '',
          ),
        )
      }

      // Assert
      expect(stops).toEqual(['Sunn', 'Quie', 'Dusk', 'Sunn', 'Quie'])
    })

    test('is checked again after an arrow key moves the opacity, and the key of states names it as the fourth card', async ({
      page,
    }) => {
      // Arrange
      await openPresets(page)
      await cardOf(page, 'Dusk').click()

      // Act
      await page.getByRole('slider', { name: 'Panel opacity' }).focus()
      await page.keyboard.press('ArrowLeft')

      // Assert
      await expect(cardOf(page, 'Custom look')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(
        page.getByRole('heading', { name: 'Custom look', level: 3 }),
      ).toBeVisible()
    })
  },
)

test.describe(
  'axe, in every state of the Presets variant',
  { tag: '@chromium' },
  () => {
    test.use(PHONE)

    test('has no axe violation arrived with the custom look, with a look chosen and with the look made custom again', async ({
      page,
    }) => {
      // Arrange
      await openPresets(page)
      const found: string[] = []

      // Act
      found.push(...(await violationsIn(page, 'custom look')))
      await cardOf(page, 'Dusk').tap()
      found.push(...(await violationsIn(page, 'look chosen')))
      await page.getByRole('slider', { name: 'Panel opacity' }).focus()
      await page.keyboard.press('ArrowRight')
      found.push(...(await violationsIn(page, 'custom again')))

      // Assert
      expect(found).toEqual([])
    })
  },
)

// One window for each width
for (const { width, height } of [
  { width: 342, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
] as const) {
  test.describe(
    `at ${String(width)} px`,
    { tag: width <= 390 ? '@chromium' : '@desktop' },
    () => {
      test.use({
        viewport: { width, height },
        hasTouch: width <= 390,
        isMobile: width <= 390,
      })

      test('the four looks do not make the page scroll sideways, and none of the four is cut', async ({
        page,
      }) => {
        // Arrange
        await openPresets(page)

        // Act
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )
        const cards = await page.getByRole('radio').evaluateAll((elements) =>
          elements.map((element) => {
            const box = element.getBoundingClientRect()
            return box.right <= window.innerWidth + 0.5 && box.left >= -0.5
          }),
        )

        // Assert
        expect(overflow).toBeLessThanOrEqual(0)
        expect(cards.slice(0, 4)).toEqual([true, true, true, true])
      })
    },
  )
}
