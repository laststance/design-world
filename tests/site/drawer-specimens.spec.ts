import { expect, test } from '@playwright/test'
import type { JSHandle, Locator, Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/**
 * The three drawer specimens, each with the states its key names, in the order the key lists them: Closed and Open,
 * the three states of a row, and the one state that only this drawer has.
 */
const DRAWERS = [
  {
    id: 'drawer--overlay',
    states: [
      'Closed',
      'Open',
      'Row hover',
      'Row focus',
      'Row press',
      'Swiping',
    ],
  },
  {
    id: 'drawer--push',
    states: [
      'Closed',
      'Open',
      'Row hover',
      'Row focus',
      'Row press',
      'Narrow window',
    ],
  },
  {
    id: 'drawer--inline',
    states: [
      'Closed',
      'Open',
      'Row hover',
      'Row focus',
      'Row press',
      'Narrow window',
    ],
  },
] as const

/** The site's `--ease-out`, which the drawer's panel and its scrim run on, as a browser writes a computed curve. */
const SITE_EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'

/** The controls and the areas that take the focus from a Tab or a press. */
const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]'

/**
 * The scrim of a modal drawer or dialog: the presentational layer that dims the window with black at 60%. It has no
 * other mark: Base UI gives it no name, and takes the `aria-hidden` it has while open off it as it leaves.
 */
const SCRIM = 'div[role="presentation"].bg-black\\/60'

/** What the page records of a part of the drawer as it starts to leave. */
type LeavingRecord = Record<string, { duration: string; easing: string }>

/**
 * Opens a drawer specimen in a state and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen's id.
 * @param state - The state to start in.
 */
async function openSpecimen(
  page: Page,
  address: string,
  state: 'open' | 'closed',
): Promise<void> {
  await page.goto(`/specimens/${address}?state=${state}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Gives the box of an element, which a test that measures it needs to exist.
 *
 * @param target - The element.
 * @returns Its box in the window.
 * @throws When the element has no box.
 */
async function boxOf(
  target: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await target.boundingBox()
  // An element that is not drawn has no box to press
  if (box === null) {
    throw new Error('the element has no box')
  }
  return box
}

/**
 * Reads how opaque a colour is, in the way each engine writes a computed colour (`oklab(0.99 0 0 / 0.05)`,
 * `color(srgb 1 1 1 / 0.05)`, `rgba(0, 0, 0, 0)`): a white of 5% on a dark ground is the shade a hover leaves.
 *
 * @param color - A computed colour.
 * @returns Its alpha, 1 for a colour that has none.
 *
 * @example
 * ```ts
 * alphaOf('oklab(0.999994 0.0000455678 0.0000200868 / 0.05)') // => 0.05
 * alphaOf('rgba(0, 0, 0, 0)') // => 0
 * ```
 */
function alphaOf(color: string): number {
  const found = /[/,]\s*(?<alpha>[\d.]+)\)$/u.exec(color)
  return Number(found?.groups?.alpha ?? 1)
}

/**
 * Reads a computed style of the `::after` of an element: a row's shade stands on its stretched `::after`.
 *
 * @param target - The element.
 * @param property - The CSS property.
 * @returns The computed value.
 */
async function afterStyleOf(
  target: Locator,
  property: string,
): Promise<string> {
  return target.evaluate(
    (element, name) =>
      window.getComputedStyle(element, '::after').getPropertyValue(name),
    property,
  )
}

/**
 * Reads the computed CSS filter of an element: a pressed row or button darkens with `brightness(0.82)`.
 *
 * @param target - The element.
 * @returns The computed `filter` value (`none` at rest).
 */
async function filterOf(target: Locator): Promise<string> {
  return target.evaluate((element) => window.getComputedStyle(element).filter)
}

/**
 * Reads how strong the shade of a row is: the alpha of the white that its `::after` lays over the row.
 *
 * @param target - The row's opener, or a sample of one.
 * @returns The alpha, 0 for a row with no shade.
 */
async function shadeOf(target: Locator): Promise<number> {
  return alphaOf(await afterStyleOf(target, 'background-color'))
}

/**
 * Reads the transition of an element as the browser computes it.
 *
 * @param target - The element.
 * @returns Its duration and its curve.
 */
async function transitionOf(
  target: Locator,
): Promise<{ duration: string; easing: string }> {
  return target.evaluate((element) => {
    const style = window.getComputedStyle(element)
    return {
      duration: style.transitionDuration,
      easing: style.transitionTimingFunction,
    }
  })
}

/**
 * Starts recording the transition of a modal drawer's or dialog's panel and scrim at the first frame each of them
 * leaves: Base UI gives a part `data-ending-style` for that frame, and a part has its leaving duration only then.
 *
 * @param page - The page, with the modal open.
 * @param panelSelector - The selector of the modal's panel.
 * @returns A handle to what the page recorded, by part: `panel` and `scrim`.
 */
async function recordLeaving(
  page: Page,
  panelSelector: string,
): Promise<JSHandle<LeavingRecord>> {
  return page.evaluateHandle(
    (parts) => {
      const seen: LeavingRecord = {}
      new MutationObserver(() => {
        // Each part of the drawer, once its element stands in the page
        for (const [name, selector] of Object.entries(parts)) {
          const element = document.querySelector(selector)
          // A part is recorded once, at the frame it starts to leave
          if (element?.hasAttribute('data-ending-style') && !(name in seen)) {
            const style = window.getComputedStyle(element)
            seen[name] = {
              duration: style.transitionDuration,
              easing: style.transitionTimingFunction,
            }
          }
        }
      }).observe(document.documentElement, {
        attributes: true,
        subtree: true,
        childList: true,
      })
      return seen
    },
    { panel: panelSelector, scrim: SCRIM },
  )
}

// The key of states of each drawer names every state, under the live list, and holds nothing a reader can focus
for (const { id, states } of DRAWERS) {
  test(`${id} names ${states.join(', ')} in a States key with a sentence for each`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id, 'closed')

    // Act
    const key = page.getByRole('region', { name: 'States' })

    // Assert
    await expect(key).toBeVisible()
    await expect(key.getByRole('heading', { level: 3 })).toHaveText([...states])
    await expect(key.locator('li > div:not([aria-hidden]) > p')).toHaveCount(
      states.length,
    )
  })

  test(`Tab from the last row of ${id} never lands in its States key, and every sample of the key is hidden from assistive technology`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, id, 'closed')
    const key = page.locator('section[aria-labelledby="states-heading"]')

    // Act
    await page.locator('#file-launch-checklist').focus()
    await pressTab(page)

    // Assert
    await expect(key.locator(FOCUSABLE)).toHaveCount(0)
    await expect(key.locator('li > div[aria-hidden="true"]')).toHaveCount(
      states.length,
    )
    await expect(key.locator(':focus')).toHaveCount(0)
  })

  // One test for each window the drawers are shown in
  for (const { width, height } of [
    { width: 390, height: 844 },
    { width: 1024, height: 576 },
  ]) {
    test(`the States key of ${id} stands under the last row and leaves the open drawer and the first row in a ${String(width)} by ${String(height)} window`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await openSpecimen(page, id, 'open')

      // Act
      const lastRow = await boxOf(page.locator('#file-launch-checklist'))
      const heading = await boxOf(page.locator('#states-heading'))

      // Assert
      expect(heading.y).toBeGreaterThanOrEqual(lastRow.y + lastRow.height)
      await expect(page.locator('#file-quarterly-plan')).toBeInViewport()
      await expect(page.locator('[data-specimen-overlay]')).toBeInViewport({
        ratio: 1,
      })
    })
  }
}

test('the overlay drawer arrives closed with its States key in view, and its key holds a pinned Open sample', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/specimens/drawer--overlay')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Assert
  // The drawer arrived open and covered the States key at 1280 px (#525): it is one press on a row away
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'States' })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Open', exact: true }),
  ).toBeVisible()
})

test('the overlay drawer brings its panel and its scrim in over 300 ms on the site ease-out curve', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'drawer--overlay', 'open')

  // Act
  const panel = await transitionOf(page.locator('[role="dialog"]'))
  const scrim = await transitionOf(page.locator(SCRIM))

  // Assert
  expect(panel).toEqual({ duration: '0.3s', easing: SITE_EASE_OUT })
  expect(scrim).toEqual({ duration: '0.3s', easing: SITE_EASE_OUT })
})

test('the overlay drawer takes its panel and its scrim out over 150 ms on the same curve as they came in', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'drawer--overlay', 'open')
  const leaving = await recordLeaving(page, '[role="dialog"]')

  // Act
  await page.getByRole('button', { name: 'Close' }).click()

  // Assert
  await expect
    .poll(async () => Object.keys(await leaving.jsonValue()).sort())
    .toEqual(['panel', 'scrim'])
  expect(await leaving.jsonValue()).toEqual({
    panel: { duration: '0.15s', easing: SITE_EASE_OUT },
    scrim: { duration: '0.15s', easing: SITE_EASE_OUT },
  })
})

test('a reader who asked for less motion gets the overlay drawer with no transition on its panel or its scrim', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSpecimen(page, 'drawer--overlay', 'open')

  // Act
  const panel = await transitionOf(page.locator('[role="dialog"]'))
  const scrim = await transitionOf(page.locator(SCRIM))

  // Assert
  expect(panel.duration).toBe('0s')
  expect(scrim.duration).toBe('0s')
})

test('the confirmation dialog shares the scrim of the drawer: it comes in over 300 ms and goes out over 150 ms on the same curve', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'modal--confirm', 'open')
  const scrim = page.locator(SCRIM)
  const comingIn = await transitionOf(scrim)
  const leaving = await recordLeaving(page, '[role="alertdialog"]')

  // Act
  await page.getByRole('button', { name: 'Cancel' }).click()

  // Assert
  expect(comingIn).toEqual({ duration: '0.3s', easing: SITE_EASE_OUT })
  await expect
    .poll(async () => Object.keys(await leaving.jsonValue()).includes('scrim'))
    .toBe(true)
  expect((await leaving.jsonValue()).scrim).toEqual({
    duration: '0.15s',
    easing: SITE_EASE_OUT,
  })
})

test('the push drawer takes 300 ms to open and 150 ms to close, on the site ease-out curve', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'drawer--push', 'open')
  const panel = page.locator('[data-specimen-overlay]')

  // Act
  const opening = await transitionOf(panel)
  await page.getByRole('button', { name: 'Close' }).click()

  // Assert
  expect(opening).toEqual({ duration: '0.3s', easing: SITE_EASE_OUT })
  await expect
    .poll(async () => transitionOf(panel))
    .toEqual({
      duration: '0.15s',
      easing: SITE_EASE_OUT,
    })
})

// A hover needs a pointer that hovers, so the phone and the tablet leave these out
test.describe(
  'the feedback of the drawers rows and of the quiet Close button',
  { tag: '@desktop' },
  () => {
    // One test for each drawer
    for (const { id } of DRAWERS) {
      test(`a row of ${id} shows a hand, a lighter shade under the pointer and a stronger one under a press, across its whole width`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, id, 'closed')
        const opener = page.locator('#file-budget-sheet')
        const rowItem = page.locator('li', { has: opener })
        const row = await boxOf(rowItem)
        // The far end of the row, where the row has no words: the stretched button is the target there too
        const endOfRow = {
          x: row.x + row.width - 8,
          y: row.y + row.height / 2,
        }
        await page.mouse.move(0, 0)
        const rest = await shadeOf(opener)

        // Act
        await page.mouse.move(endOfRow.x, endOfRow.y)

        // Assert
        expect(rest).toBe(0)
        await expect.poll(async () => shadeOf(opener)).toBeCloseTo(0.05, 2)
        expect(await afterStyleOf(opener, 'cursor')).toBe('pointer')
        expect(await filterOf(rowItem)).toBe('none')
        await page.mouse.down()
        await expect
          .poll(async () => filterOf(rowItem))
          .toBe('brightness(0.82)')
      })

      test(`a press on a row of ${id} shows its stronger shade at once for a reader who asked for less motion`, async ({
        page,
      }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openSpecimen(page, id, 'closed')
        const opener = page.locator('#file-budget-sheet')
        const rowItem = page.locator('li', { has: opener })
        const row = await boxOf(rowItem)

        // Act
        await page.mouse.move(row.x + row.width - 8, row.y + row.height / 2)
        await page.mouse.down()

        // Assert
        expect(await filterOf(rowItem)).toBe('brightness(0.82)')
        expect((await transitionOf(rowItem)).duration).toBe('0s')
        expect(await afterStyleOf(opener, 'transition-duration')).toBe('0s')
      })

      test(`the shade of a row of ${id} eases over 150 ms for a reader who welcomes motion`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, id, 'closed')
        const opener = page.locator('#file-budget-sheet')

        // Act
        const duration = await afterStyleOf(opener, 'transition-duration')
        const property = await afterStyleOf(opener, 'transition-property')

        // Assert
        expect(duration).toBe('0.15s')
        expect(property).toContain('background-color')
      })

      test(`the Close button of ${id} takes a stronger shade under a press than under the pointer, and eases both over 150 ms`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, id, 'open')
        const close = page.getByRole('button', { name: 'Close' })
        await page.mouse.move(0, 0)
        const rest = alphaOf(
          await close.evaluate(
            (element) => window.getComputedStyle(element).backgroundColor,
          ),
        )

        // Act
        await close.hover()
        await expect
          .poll(async () =>
            alphaOf(
              await close.evaluate(
                (element) => window.getComputedStyle(element).backgroundColor,
              ),
            ),
          )
          .toBeCloseTo(0.1, 2)
        expect(await filterOf(close)).toBe('none')
        await page.mouse.down()

        // Assert
        expect(rest).toBeCloseTo(0.05, 2)
        await expect.poll(async () => filterOf(close)).toBe('brightness(0.82)')
        expect((await transitionOf(close)).duration).toBe('0.15s')
        expect(
          await close.evaluate(
            (element) => window.getComputedStyle(element).transitionProperty,
          ),
        ).toContain('filter')
      })
    }

    test('the pinned samples of Row hover, Row press and Row focus look like a live row under the pointer, under a press and with the keyboard on it', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, 'drawer--push', 'closed')
      const opener = page.locator('#file-budget-sheet')
      const rowItem = page.locator('li', { has: opener })
      const row = await boxOf(rowItem)
      const sample = (id: string): Locator =>
        page.locator(`[data-sample="${id}"]`)

      // Act
      await opener.focus()
      await pressTab(page, 'back')
      await pressTab(page)
      const liveFocus = {
        width: await afterStyleOf(opener, 'outline-width'),
        color: await afterStyleOf(opener, 'outline-color'),
      }
      await page.mouse.move(row.x + row.width - 8, row.y + row.height / 2)
      const liveHover = await shadeOf(opener)
      const liveHoverFilter = await filterOf(rowItem)
      await page.mouse.down()
      const livePress = await shadeOf(opener)
      const livePressFilter = await filterOf(rowItem)

      // Assert
      expect(liveHover).toBeCloseTo(0.05, 2)
      expect(liveHoverFilter).toBe('none')
      expect(livePress).toBeCloseTo(0.05, 2)
      expect(livePressFilter).toBe('brightness(0.82)')
      expect(await shadeOf(sample('row-hover'))).toBeCloseTo(liveHover, 2)
      expect(await filterOf(sample('row-hover'))).toBe(liveHoverFilter)
      expect(await shadeOf(sample('row-press'))).toBeCloseTo(livePress, 2)
      expect(await filterOf(sample('row-press'))).toBe(livePressFilter)
      expect(await shadeOf(sample('row-focus'))).toBe(0)
      expect({
        width: await afterStyleOf(sample('row-focus'), 'outline-width'),
        color: await afterStyleOf(sample('row-focus'), 'outline-color'),
      }).toEqual(liveFocus)
      expect(liveFocus.width).toBe('2px')
    })
  },
)
