import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual review of #133 measured on `app-icons--looks` (L8 of #199): the Sizes row wrapped and left the
 * 24 px icon alone 76 px lower at 342 and 390 px, the Layers row could leave one square alone, and the icon of the Dark
 * look had no edge against its panel (`box-shadow: none`, `outline: none`). The Sizes row is one row that does not wrap,
 * the Layers row is two columns below 40rem and four from it, and every icon has a 1 px inner edge.
 */

/** The page of the specimen. */
const SPECIMEN_PAGE = '/specimens/app-icons--looks'

/** The widths the review measured, with the stage's own window: a phone window, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** The most that two edges of one row may differ, in px: what a rounded fraction of a line gives. */
const TOLERANCE = 1

/**
 * Opens the specimen page and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where the items of a list stand: the bottom of each, and how many stand on each row.
 *
 * @param page - The specimen page.
 * @param selector - The list's items, such as `.sizes > li`.
 * @returns The bottoms of the items in px from the top of the window, and the number of items on each row, from the first
 * row down.
 */
async function itemPlaces(
  page: Page,
  selector: string,
): Promise<{
  readonly bottoms: readonly number[]
  readonly rowSizes: readonly number[]
  readonly rightEdgeOfLast: number
  readonly rightEdgeOfList: number
}> {
  return page.evaluate((itemSelector) => {
    const items = Array.from(document.querySelectorAll(itemSelector))
    const boxes = items.map((item) => item.getBoundingClientRect())
    // Items whose boxes cross in height are on one row
    const rows: { top: number; bottom: number; count: number }[] = []
    // Each item joins the row it shares its height with, or starts a row
    for (const box of boxes) {
      const row = rows.find(
        (candidate) =>
          box.top < candidate.bottom - 1 && box.bottom > candidate.top + 1,
      )
      // No row crosses the item: it starts a new one
      if (row === undefined) {
        rows.push({ top: box.top, bottom: box.bottom, count: 1 })
      } else {
        row.count += 1
      }
    }
    const list = items[0]?.parentElement?.getBoundingClientRect()
    return {
      bottoms: boxes.map((box) => box.bottom),
      rowSizes: rows.map((row) => row.count),
      rightEdgeOfLast: boxes.at(-1)?.right ?? 0,
      rightEdgeOfList: list?.right ?? 0,
    }
  }, selector)
}

/**
 * Reads how much wider than its window the page is, which is how far a reader would have to scroll sideways.
 *
 * @param page - The specimen page.
 * @returns The overflow in px, `0` when the page fits.
 */
async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
}

/**
 * Reads the pixels of a row of the window, left to right, as the browser draws them, so that an edge a style gives is
 * seen as a reader sees it.
 *
 * @param page - The specimen page.
 * @param clip - The strip to read, one pixel high, in px of the window.
 * @returns The grey level (0 to 255) of each pixel of the strip.
 */
async function greysOfStrip(
  page: Page,
  clip: { x: number; y: number; width: number },
): Promise<readonly number[]> {
  const picture = await page.screenshot({
    clip: { ...clip, height: 1 },
    scale: 'css',
  })
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context?.drawImage(image, 0, 0)
    const data = context?.getImageData(0, 0, image.width, 1).data ?? []
    const greys: number[] = []
    // Each pixel is four numbers; the grey is the mean of red, green and blue
    for (let index = 0; index < data.length; index += 4) {
      greys.push(
        ((data[index] ?? 0) + (data[index + 1] ?? 0) + (data[index + 2] ?? 0)) /
          3,
      )
    }
    return greys
  }, picture.toString('base64'))
}

// Each width the review measured gets its own window and its own tests
for (const width of WIDTHS) {
  test.describe(`in a window ${String(width)}px wide`, () => {
    test.use({ viewport: { width, height: 844 } })

    test(`the four sizes stand on one row with one bottom, and none leaves the list, at ${String(width)}px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page)

      // Act
      const places = await itemPlaces(page, '.sizes > li')

      // Assert
      expect(places.rowSizes).toEqual([4])
      expect(
        Math.max(...places.bottoms) - Math.min(...places.bottoms),
      ).toBeLessThanOrEqual(TOLERANCE)
      expect(places.rightEdgeOfLast).toBeLessThanOrEqual(
        places.rightEdgeOfList + TOLERANCE,
      )
    })

    test(`the four layers stand two and two below 640px and four in a row from it, never three and one, at ${String(width)}px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page)

      // Act
      const places = await itemPlaces(page, '.layers > li')

      // Assert
      expect(places.rowSizes).toEqual(width < 640 ? [2, 2] : [4])
    })

    test(`the two icons of Simple and of Too much detail each stand on one row, and the page has no sideways scroll, at ${String(width)}px`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page)

      // Act
      const pairs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.pair')).map((pair) => {
          const bottoms = Array.from(pair.children).map(
            (icon) => icon.getBoundingClientRect().bottom,
          )
          return Math.max(...bottoms) - Math.min(...bottoms)
        }),
      )

      // Assert
      expect(pairs).toEqual([0, 0])
      expect(await sidewaysOverflow(page)).toBe(0)
    })
  })
}

test.describe('across the widths between the ones the review measured', () => {
  test('the layers never stand three and one, and the sizes never leave one alone, at any width from 320px to 1280px', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const widths = [320, 360, 430, 520, 600, 639, 640, 700, 900, 1024, 1280]
    const rows: Record<
      string,
      { layers: readonly number[]; sizes: readonly number[] }
    > = {}

    // Act
    // The window is made wider step by step, and the rows are read at each step
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 })
      rows[String(width)] = {
        layers: (await itemPlaces(page, '.layers > li')).rowSizes,
        sizes: (await itemPlaces(page, '.sizes > li')).rowSizes,
      }
    }

    // Assert
    expect(rows).toEqual({
      '320': { layers: [2, 2], sizes: [4] },
      '360': { layers: [2, 2], sizes: [4] },
      '430': { layers: [2, 2], sizes: [4] },
      '520': { layers: [2, 2], sizes: [4] },
      '600': { layers: [2, 2], sizes: [4] },
      '639': { layers: [2, 2], sizes: [4] },
      '640': { layers: [4], sizes: [4] },
      '700': { layers: [4], sizes: [4] },
      '900': { layers: [4], sizes: [4] },
      '1024': { layers: [4], sizes: [4] },
      '1280': { layers: [4], sizes: [4] },
    })
  })
})

/**
 * Finds where the left side of a rounded icon is straight: the icon's left edge, and a row a quarter of the way down it.
 *
 * @param icon - The icon.
 * @returns The icon's left edge and the row, in px of the window, rounded.
 * @throws When the icon has no box on the screen.
 */
async function leftEdgeOf(
  icon: Locator,
): Promise<{ readonly left: number; readonly rowY: number }> {
  const box = await icon.boundingBox()
  // An icon with no box is not on the screen
  if (box === null) {
    throw new Error('The icon has no box on the screen.')
  }
  return {
    left: Math.round(box.x),
    rowY: Math.round(box.y + box.height * 0.25),
  }
}

test.describe('in a laptop window, with a mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test(
    'the Dark look draws a 1px inner edge on its icon, and a lighter line shows between the panel and the dark top of the icon',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await page.getByRole('radio', { name: 'Dark' }).check()
      const big = page.locator('.ic.big')
      const { left, rowY } = await leftEdgeOf(big)

      // Act
      const edge = await big.evaluate((icon) => {
        const style = getComputedStyle(icon, '::after')
        return {
          boxShadow: style.boxShadow,
          content: style.content,
          position: style.position,
        }
      })
      const greys = await greysOfStrip(page, {
        x: left - 4,
        y: rowY,
        width: 12,
      })

      // Assert
      expect(edge.boxShadow).toContain('255, 255, 255, 0.12')
      expect(edge.boxShadow).toContain('0px 0px 0px 1px')
      expect(edge.boxShadow).toContain('inset')
      expect(edge.content).toBe('""')
      expect(edge.position).toBe('absolute')
      // The panel is #0a0a0a (grey 10); the first pixels inside the icon hold the edge, brighter than the dark fill under it
      expect(greys.at(0)).toBe(10)
      const edgeGrey = Math.max(greys.at(4) ?? 0, greys.at(5) ?? 0)
      const fillGrey = greys.at(9) ?? 255
      expect(edgeGrey - fillGrey).toBeGreaterThanOrEqual(15)
    },
  )

  test(
    "every icon of the page draws the edge, whatever its size, look and mask: the big icon, the layers' result, the sizes and the pairs",
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)

      // Act
      const shadows = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.ic')).map(
          (icon) => getComputedStyle(icon, '::after').boxShadow,
        ),
      )
      await page.getByRole('radio', { name: 'Circle' }).check()
      const radius = await page
        .locator('.ic.big')
        .evaluate(
          (icon) => getComputedStyle(icon, '::after').borderTopLeftRadius,
        )

      // Assert
      expect(shadows).toHaveLength(10)
      expect(
        shadows.every((shadow) => shadow.includes('255, 255, 255, 0.12')),
      ).toBe(true)
      expect(radius).toBe('50%')
    },
  )

  test(
    'a click on each radio and on the box changes the icon, its caption and its guides, and a click never moves the rows',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const before = await itemPlaces(page, '.sizes > li')

      // Act
      await page.getByRole('radio', { name: 'Dark' }).click()
      await expect(page.getByText('Dark look', { exact: true })).toBeVisible()
      await page.getByRole('radio', { name: 'Tinted' }).click()
      await expect(page.getByText('Tinted look', { exact: true })).toBeVisible()
      await page.getByRole('radio', { name: 'Circle' }).click()
      await expect(
        page.getByText('Mask: circle, as on watches and headsets.'),
      ).toBeVisible()
      await page
        .getByRole('checkbox', { name: 'Show the grid and centre area' })
        .click()
      await expect(page.getByText('Guides on:')).toBeVisible()
      const after = await itemPlaces(page, '.sizes > li')

      // Assert
      expect(after.bottoms).toEqual(before.bottoms)
      expect(after.rowSizes).toEqual([4])
    },
  )
})

test.describe('with a keyboard in a laptop window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test(
    'the arrow keys move between the Look radios and the Mask radios, and Space on the check box shows the guides',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await page.getByRole('radio', { name: 'Default' }).focus()

      // Act
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('radio', { name: 'Tinted' })).toBeChecked()
      await pressTab(page)
      await expect(
        page.getByRole('radio', { name: 'Rounded square' }),
      ).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('radio', { name: 'Circle' })).toBeChecked()
      await pressTab(page)
      await expect(
        page.getByRole('checkbox', { name: 'Show the grid and centre area' }),
      ).toBeFocused()
      await page.keyboard.press('Space')

      // Assert
      await expect(
        page.getByRole('checkbox', { name: 'Show the grid and centre area' }),
      ).toBeChecked()
      await expect(page.getByText('Tinted look', { exact: true })).toBeVisible()
      await expect(
        page.getByText('Mask: circle, as on watches and headsets.'),
      ).toBeVisible()
      await expect(page.getByText('Guides on:')).toBeVisible()
    },
  )

  test(
    'no state of the page has an accessibility violation: default, dark, tinted, circle and guides',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const violations: Record<string, string[]> = {}
      const scan = async (state: string): Promise<void> => {
        const results = await axeResultsOf(page)
        violations[state] = results.violations.map((violation) => violation.id)
      }

      // Act
      await scan('default')
      await page.getByRole('radio', { name: 'Dark' }).check()
      await scan('dark')
      await page.getByRole('radio', { name: 'Tinted' }).check()
      await scan('tinted')
      await page.getByRole('radio', { name: 'Circle' }).check()
      await scan('circle')
      await page
        .getByRole('checkbox', { name: 'Show the grid and centre area' })
        .check()
      await scan('guides')

      // Assert
      expect(violations).toEqual({
        default: [],
        dark: [],
        tinted: [],
        circle: [],
        guides: [],
      })
    },
  )
})

test.describe('on a touch phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a tap on Dark, Circle and the guides box changes the icon, and the sizes and layers keep their rows', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    await page.getByRole('radio', { name: 'Dark' }).tap()
    await page.getByRole('radio', { name: 'Circle' }).tap()
    await page
      .getByRole('checkbox', { name: 'Show the grid and centre area' })
      .tap()
    const sizes = await itemPlaces(page, '.sizes > li')
    const layers = await itemPlaces(page, '.layers > li')
    const edge = await page
      .locator('.ic.big')
      .evaluate((icon) => getComputedStyle(icon, '::after').boxShadow)

    // Assert
    await expect(page.getByText('Dark look', { exact: true })).toBeVisible()
    await expect(page.getByText('Guides on:')).toBeVisible()
    expect(sizes.rowSizes).toEqual([4])
    expect(
      Math.max(...sizes.bottoms) - Math.min(...sizes.bottoms),
    ).toBeLessThanOrEqual(TOLERANCE)
    expect(layers.rowSizes).toEqual([2, 2])
    expect(edge).toContain('255, 255, 255, 0.12')
  })

  test('no state of the page has an accessibility violation on a phone: default, dark, tinted, circle and guides', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const violations: Record<string, string[]> = {}
    const scan = async (state: string): Promise<void> => {
      const results = await axeResultsOf(page)
      violations[state] = results.violations.map((violation) => violation.id)
    }

    // Act
    await scan('default')
    await page.getByRole('radio', { name: 'Dark' }).tap()
    await scan('dark')
    await page.getByRole('radio', { name: 'Tinted' }).tap()
    await scan('tinted')
    await page.getByRole('radio', { name: 'Circle' }).tap()
    await scan('circle')
    await page
      .getByRole('checkbox', { name: 'Show the grid and centre area' })
      .tap()
    await scan('guides')

    // Assert
    expect(violations).toEqual({
      default: [],
      dark: [],
      tinted: [],
      circle: [],
      guides: [],
    })
  })
})

test.describe('the Look choices of the controls', () => {
  test('the three Look choices stand in one row, or in three rows of one width and never two and one, at any width from 320px to 1280px', async ({
    page,
  }) => {
    // protects=the Look choices (Default, Dark, Tinted) never leave one alone on a row under two others, which read as a mistake, and a stacked choice is as wide as the others (equal rows); fails_when=the choices wrap two and one (the finding: Tinted alone under Default and Dark at 390), or stack in rows of different widths; no_claim=the Mask choices, which are two and fit one row
    // Arrange
    await openSpecimen(page)
    const widths = [320, 342, 390, 430, 448, 449, 520, 768, 1024, 1280]
    const choices = page.locator('fieldset:has(#look-def) .pick')
    const shapes: Record<string, string> = {}

    // Act
    // The window is made wider step by step, and the choices are read at each step
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 })
      const { rowSizes } = await itemPlaces(
        page,
        'fieldset:has(#look-def) .pick',
      )
      const choiceWidths = await choices.evaluateAll((labels) =>
        labels.map((label) => Math.round(label.getBoundingClientRect().width)),
      )
      const hasOneWidth =
        Math.max(...choiceWidths) - Math.min(...choiceWidths) <= 1
      shapes[String(width)] =
        rowSizes.join('+') +
        (rowSizes.length === 3 && hasOneWidth ? ' of one width' : '')
    }

    // Assert
    expect(shapes).toEqual({
      '320': '1+1+1 of one width',
      '342': '1+1+1 of one width',
      '390': '1+1+1 of one width',
      '430': '1+1+1 of one width',
      '448': '1+1+1 of one width',
      '449': '3',
      '520': '3',
      '768': '3',
      '1024': '3',
      '1280': '3',
    })
  })
})
