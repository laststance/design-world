import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pageHasAnswered } from './page-clock.ts'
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

/** The width of the range's thumb in CSS px (`--range-thumb` in `theme.css`), which the pointer has to be put on. */
const RANGE_THUMB_PX = 20

/** The time a control takes to fade its shade or give, with a margin: a hint is 150ms (`--dur-hint`). */
const FEEDBACK_SETTLED_MS = 300

/**
 * Finds where a pointer lies on a control's own part that a reader grips: the middle of a select, and the thumb of a
 * range, which stands where its value puts it along the track.
 *
 * @param control - A drawn select or range.
 * @returns The point in the window, where a press lands on the control and on its thumb.
 */
async function gripOf(control: Locator): Promise<{ x: number; y: number }> {
  const box = await control.boundingBox()
  // A control that is not drawn has no box to press
  if (box === null) {
    throw new Error('the control has no box')
  }
  // A range's thumb stands where its value puts it along the track; a select is pressed in its middle
  const thumbFraction = await control.evaluate((element) =>
    element instanceof HTMLInputElement
      ? (Number(element.value) - Number(element.min)) /
        (Number(element.max) - Number(element.min))
      : null,
  )
  return {
    x:
      thumbFraction === null
        ? box.x + box.width / 2
        : box.x +
          RANGE_THUMB_PX / 2 +
          (box.width - RANGE_THUMB_PX) * thumbFraction,
    y: box.y + box.height / 2,
  }
}

/**
 * Takes the control's picture three times: with the pointer away, over it, and with the button held on it. Then it lets
 * go, takes the pointer away and takes the picture once more, to show that the control comes back to what it was.
 *
 * @param page - The page that shows the control.
 * @param control - A drawn select or range.
 * @returns The four pictures, as the bytes of PNG files.
 */
async function picturesOfAPress(
  page: Page,
  control: Locator,
): Promise<{ rest: Buffer; hover: Buffer; press: Buffer; restAgain: Buffer }> {
  await control.scrollIntoViewIfNeeded()
  const grip = await gripOf(control)
  await page.mouse.move(2, 2)
  await page.waitForTimeout(FEEDBACK_SETTLED_MS)
  // The picture waits for the page's answer to the move away: the control at rest (#1081)
  await pageHasAnswered(page)
  const rest = await control.screenshot()
  await page.mouse.move(grip.x, grip.y)
  await page.waitForTimeout(FEEDBACK_SETTLED_MS)
  // The picture waits for the page's answer to the move: the control under the pointer (#1081)
  await pageHasAnswered(page)
  const hover = await control.screenshot()
  await page.mouse.down()
  await page.waitForTimeout(FEEDBACK_SETTLED_MS)
  const press = await control.screenshot()
  await page.mouse.up()
  // A select opens its list under a press, and Escape shuts it
  await page.keyboard.press('Escape')
  await control.evaluate((element) => {
    element.blur()
  })
  await page.mouse.move(2, 2)
  await page.waitForTimeout(FEEDBACK_SETTLED_MS)
  // The picture waits for the page's answer to the move away: the control at rest again (#1081)
  await pageHasAnswered(page)
  const restAgain = await control.screenshot()
  return { rest, hover, press, restAgain }
}

// A card: protects = a reader's pointer is answered by the drawn select and range, as it is by every pill (the review's
// H2-9: rest, hover and press were the same pixels in the three engines); fails_when = the control looks the same under a
// hovering pointer as at rest, or the same pressed as hovered, or does not come back to its rest when the pointer leaves;
// no_claim = the shade's value and the give's size (`feedback-rules.test.ts` reads the rules), and a touch screen, which has
// no hover.
for (const { address, kinds } of PAGES.slice(1)) {
  // Each kind of control the page has, a test of its own so that the control that fails names itself
  for (const kind of kinds) {
    test(
      `the ${kind} of ${address} looks different under a hovering pointer than at rest and different pressed than hovered, and comes back to rest when the pointer leaves`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openWhole(page, address)
        const control = page
          .locator(kind === 'select' ? 'select' : 'input[type="range"]')
          .first()

        // Act
        const pictures = await picturesOfAPress(page, control)

        // Assert
        expect(pictures.hover.equals(pictures.rest)).toBe(false)
        expect(pictures.press.equals(pictures.hover)).toBe(false)
        expect(pictures.restAgain.equals(pictures.rest)).toBe(true)
      },
    )
  }
}

// A card: protects = a held press on a drawn select darkens it in every engine, whether the engine keeps the select's `:active`
// (WebKit, Firefox) or hands the press to the browser's own picker and ends it (Chromium: the review's FD6, `filter: none`
// and `:active` false for as long as the button was held); fails_when = a held press shows no shade in one engine; no_claim =
// the value of the shade (`feedback-rules.test.ts`), and the picker itself, which the page cannot be photographed with.
test(
  'a held press on the drawn select darkens it to 0.82, in the engine that keeps :active and in the one that gives the press to its own picker',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openWhole(page, '/exhibitions/easing-twelve-curves')
    const control = page.locator('select.drawn-select').first()
    await control.scrollIntoViewIfNeeded()
    const grip = await gripOf(control)
    await page.mouse.move(grip.x, grip.y)
    await page.waitForTimeout(FEEDBACK_SETTLED_MS)
    const filterOfControl = async (): Promise<string> =>
      control.evaluate((element) => getComputedStyle(element).filter)
    const filterUnderPointer = await filterOfControl()

    // Act
    await page.mouse.down()
    await page.waitForTimeout(FEEDBACK_SETTLED_MS)
    const filterWhileHeld = await filterOfControl()
    await page.mouse.up()
    // The picker a press opens is shut again, and the select comes back to what it was
    await page.keyboard.press('Escape')
    await control.evaluate((element) => {
      element.blur()
    })
    await page.mouse.move(2, 2)
    await page.waitForTimeout(FEEDBACK_SETTLED_MS)
    const filterAtRest = await filterOfControl()

    // Assert
    expect(filterUnderPointer).toBe('none')
    expect(filterWhileHeld).toBe('brightness(0.82)')
    expect(filterAtRest).toBe('none')
  },
)

// A card: protects = the give of a pressed range stands only where motion is welcome, and its shade for every reader (the
// give is a scale of the thumb, which `prefers-reduced-motion: reduce` must not move); fails_when = the pressed range looks
// the same with and without a preference for reduced motion (no give), or the range at rest differs between the two; no_claim
// = the size of the give, which `feedback-rules.test.ts` holds.
test(
  'a pressed range gives under the thumb only for a reader who has not asked for less motion, and looks the same at rest for both',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openWhole(page, '/exhibitions/liquid-glass-layer-by-layer')
    const control = page.locator('input[type="range"]').first()

    // Act
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const withoutMotion = await picturesOfAPress(page, control)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const withMotion = await picturesOfAPress(page, control)

    // Assert
    expect(withMotion.rest.equals(withoutMotion.rest)).toBe(true)
    expect(withMotion.press.equals(withoutMotion.press)).toBe(false)
  },
)

test('the drawn select of an exhibition has the corners of a field, 14px, where a pill is round', async ({
  page,
}) => {
  // Arrange
  await openWhole(page, '/exhibitions/easing-twelve-curves')

  // Act
  const radii = await page
    .locator('select')
    .evaluateAll((selects) =>
      selects.map((select) => getComputedStyle(select).borderTopLeftRadius),
    )

  // Assert
  expect(radii.length).toBeGreaterThan(0)
  expect(radii.filter((radius) => radius !== '14px')).toEqual([])
})
