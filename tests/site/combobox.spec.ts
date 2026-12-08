import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

/** How the list was drawn on one frame of a sample: whether it was in the page, how opaque, and what its first row said. */
interface ListLook {
  readonly visibility: string
  readonly opacity: number
  readonly firstRow: string
}

/**
 * Opens the Create inline combobox on its own page and waits until its island has run.
 *
 * @param page - The page.
 */
async function openCreateInline(page: Page): Promise<void> {
  await page.goto('/specimens/combobox--create-inline')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Looks at the combobox's list at every picture of the film of its transitions while the test does something.
 *
 * The film is read from the transitions' own timeline ({@link filmOfTransitionsWhile}), not from the frames the machine
 * drew: a loaded machine stalls for a few hundred milliseconds right after the first frame of the fade, and a film of the
 * frames it drew then holds one picture of a fade that has four.
 *
 * @param page - The page.
 * @param action - What the test does while the page is looked at.
 * @returns One look for each picture in which the list is in the page.
 */
async function listFramesWhile(
  page: Page,
  action: () => Promise<void>,
): Promise<ListLook[]> {
  // The list is in the page the whole time: it is closed by a mark, not removed
  const pictures = await filmOfTransitionsWhile(
    page,
    '[role="listbox"]',
    action,
  )
  return pictures.flatMap((picture) =>
    picture.map(({ visibility, opacity, firstOption }) => ({
      visibility,
      opacity,
      firstRow: firstOption,
    })),
  )
}

/**
 * Lists the opacities, strictly between 0 and 1, that the list was drawn with across a sample.
 *
 * @param frames - The frames of a sample.
 * @returns The distinct in-between opacities, to two decimals.
 */
function inBetweenOpacities(frames: readonly ListLook[]): number[] {
  return [
    ...new Set(
      frames
        .map((frame) => Math.round(frame.opacity * 100) / 100)
        .filter((opacity) => opacity > 0 && opacity < 1),
    ),
  ]
}

/** How a Base UI popup was drawn on one frame of a sample: how opaque and how high. */
interface PopupLook {
  readonly opacity: number
  readonly heightPx: number
}

/**
 * Looks at the picker's popup at every picture of the film of its transitions while the test does something. The popup is
 * a Base UI one, which is out of the page while it is closed, so a picture holds a look only while it is in the page.
 *
 * The film is read from the transitions' own timeline ({@link filmOfTransitionsWhile}), not from the frames the machine
 * drew: a loaded machine stalls for a few hundred milliseconds right after the first frame of the fade, and a film of the
 * frames it drew then holds one picture of a fade that has four.
 *
 * @param page - The page.
 * @param action - What the test does while the page is looked at.
 * @returns One look for each picture in which the popup was in the page.
 */
async function popupFramesWhile(
  page: Page,
  action: () => Promise<void>,
): Promise<PopupLook[]> {
  // The popup is the Base UI element that holds the list: the list inside it takes its opacity and its scale
  const pictures = await filmOfTransitionsWhile(
    page,
    '[data-specimen-overlay]',
    action,
  )
  return pictures.flatMap((picture) =>
    picture.map(({ opacity, heightPx }) => ({ opacity, heightPx })),
  )
}

/**
 * Lists the opacities, strictly between 0 and 1, that a popup was drawn with across a sample.
 *
 * @param frames - The frames of a sample.
 * @returns The distinct in-between opacities, to two decimals.
 */
function inBetweenPopupOpacities(frames: readonly PopupLook[]): number[] {
  return [
    ...new Set(
      frames
        .map((frame) => Math.round(frame.opacity * 100) / 100)
        .filter((opacity) => opacity > 0 && opacity < 1),
    ),
  ]
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  // The transitions that the last change started end first: a layer that is part way through a fade is a colour axe would judge
  await page.evaluate(async () => {
    // Two frames first, so that a transition that the change has to start is running when the animations are asked for
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map(async (animation) => animation.finished),
    )
  })
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

test.describe('with a mouse and a keyboard, on a laptop', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    hasTouch: false,
    isMobile: false,
  })

  test('the Create inline list fades in from 95 % of its size on a click and fades out on Escape, and is still in the page one frame after Escape', async ({
    page,
  }) => {
    // Arrange
    await openCreateInline(page)
    const field = page.getByRole('combobox', { name: 'Category' })

    // Act
    const entering = await listFramesWhile(page, async () => {
      await field.click()
    })
    await expect(field).toHaveAttribute('aria-expanded', 'true')
    await page.waitForTimeout(300)
    const leaving = await listFramesWhile(page, async () => {
      await page.keyboard.press('Escape')
    })
    await page.waitForTimeout(300)

    // Assert
    expect(inBetweenOpacities(entering).length).toBeGreaterThanOrEqual(2)
    expect(inBetweenOpacities(leaving).length).toBeGreaterThanOrEqual(2)
    // The first frame that the list is fading is still drawn, not removed
    expect(leaving.find((frame) => frame.opacity < 1)?.visibility).toBe(
      'visible',
    )
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(field).toHaveAttribute('aria-expanded', 'false')
  })

  test('the Create inline list fades out with the rows it showed when Enter creates a category, not with the rows of the list after it', async ({
    page,
  }) => {
    // Arrange
    await openCreateInline(page)
    const field = page.getByRole('combobox', { name: 'Category' })
    await field.fill('Health')
    await expect(
      page.getByRole('option', { name: 'Create "Health"' }),
    ).toBeVisible()
    // The list has finished fading in, so that the fade out starts from a list that is all there
    await page.waitForTimeout(300)

    // Act
    const leaving = await listFramesWhile(page, async () => {
      await page.keyboard.press('Enter')
    })

    // Assert
    const fadingFrames = leaving.filter(
      (frame) => frame.opacity > 0 && frame.opacity < 1,
    )
    expect(fadingFrames.length).toBeGreaterThanOrEqual(2)
    expect(new Set(fadingFrames.map((frame) => frame.firstRow))).toEqual(
      new Set(['+Create "Health"']),
    )
    await expect(field).toHaveValue('Health')
  })

  test('the Create inline list shows and goes at once under reduced motion, with no frame in between', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openCreateInline(page)
    const field = page.getByRole('combobox', { name: 'Category' })

    // Act
    const entering = await listFramesWhile(page, async () => {
      await field.click()
    })
    await expect(field).toHaveAttribute('aria-expanded', 'true')
    await page.waitForTimeout(200)
    const leaving = await listFramesWhile(page, async () => {
      await page.keyboard.press('Escape')
    })

    // Assert
    expect(inBetweenOpacities(entering)).toEqual([])
    expect(inBetweenOpacities(leaving)).toEqual([])
    expect(leaving.at(-1)?.visibility).toBe('hidden')
    expect(
      leaving
        .filter((frame) => frame.opacity === 0)
        .map((frame) => frame.visibility),
    ).not.toContain('visible')
  })

  test('the Picker footer popup fades in from 95 % of its size with a box that does not grow, and fades out on Escape, as the other popups do', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/specimens/combobox--picker-footer')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const trigger = page.getByRole('combobox', { name: 'Active category' })

    // Act
    const entering = await popupFramesWhile(page, async () => {
      await trigger.click()
    })
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.waitForTimeout(400)
    const leaving = await popupFramesWhile(page, async () => {
      await page.keyboard.press('Escape')
    })

    // Assert
    expect(inBetweenPopupOpacities(entering).length).toBeGreaterThanOrEqual(2)
    expect(inBetweenPopupOpacities(leaving).length).toBeGreaterThanOrEqual(2)
    // The popup is as high on its first frame as on its last: its box does not grow while it fades in
    // (a frame in which the popup is in the page and not yet laid out has no height, and counts for nothing)
    const heights = entering
      .map((frame) => frame.heightPx)
      .filter((height) => height > 0)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)
  })

  test('the Picker footer popup shows and goes at once under reduced motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/specimens/combobox--picker-footer')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const trigger = page.getByRole('combobox', { name: 'Active category' })

    // Act
    const entering = await popupFramesWhile(page, async () => {
      await trigger.click()
    })
    await expect(page.getByRole('listbox')).toBeVisible()

    // Assert
    expect(inBetweenPopupOpacities(entering)).toEqual([])
  })

  test('the arrow keys move the highlight in the Create inline list and Enter takes the row, and a press on a row of the list takes it', async ({
    page,
  }) => {
    // Arrange
    await openCreateInline(page)
    const field = page.getByRole('combobox', { name: 'Category' })

    // Act
    await field.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    const afterKeys = await field.inputValue()
    await field.click()
    await page.getByRole('option', { name: 'General' }).click()

    // Assert
    expect(afterKeys).toBe('Errands')
    await expect(field).toHaveValue('General')
  })

  test('the Create inline combobox has no axe violation arrived, with its list open, with a new name typed, after the category is created and after Escape', async ({
    page,
  }) => {
    // Arrange
    await openCreateInline(page)
    const field = page.getByRole('combobox', { name: 'Category' })
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await field.click()
    await expect(page.getByRole('listbox')).toBeVisible()
    found.push(...(await violationsIn(page, 'list open')))
    await field.fill('Health')
    await expect(
      page.getByRole('option', { name: 'Create "Health"' }),
    ).toBeVisible()
    found.push(...(await violationsIn(page, 'new name typed')))
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toBeHidden()
    found.push(...(await violationsIn(page, 'category created')))
    await field.click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toBeHidden()
    found.push(...(await violationsIn(page, 'after Escape')))

    // Assert
    expect(found).toEqual([])
  })
})

test.describe('with a finger, on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('a tap on the field opens the Create inline list, a tap on a row takes it, and the list is out of the page once it has faded', async ({
    page,
  }) => {
    // Arrange
    await openCreateInline(page)
    const field = page.getByRole('combobox', { name: 'Category' })

    // Act
    await field.tap()
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.getByRole('option', { name: 'Errands' }).tap()

    // Assert
    await expect(field).toHaveValue('Errands')
    await expect(page.getByRole('listbox')).toBeHidden()
  })

  test('a tap on the chevron opens the Create inline list and a second tap closes it', async ({
    page,
  }) => {
    // Arrange
    await openCreateInline(page)

    // Act
    await page.getByRole('button', { name: 'Show categories' }).tap()
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.getByRole('button', { name: 'Show categories' }).tap()

    // Assert
    await expect(page.getByRole('listbox')).toBeHidden()
  })
})

test('category manager: the confirm Delete button shows its rose border instead of a plain white border (#395)', async ({
  page,
}) => {
  // Arrange
  await page.goto('/specimens/combobox--picker-footer')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.getByRole('combobox', { name: 'Active category' }).click()
  await page.getByRole('option', { name: 'Manage categories…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Manage categories' })
  await expect(dialog).toBeVisible()
  await dialog
    .getByRole('button', { name: /^Delete /u })
    .first()
    .click()

  // Act
  const borderRgb = await dialog
    .getByRole('button', { name: /^Delete /u })
    .first()
    .evaluate((button) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1
      canvas.height = 1
      const ctx = canvas.getContext('2d')
      // Return transparent if canvas context is unavailable
      if (ctx === null) {
        return [0, 0, 0, 0]
      }
      ctx.fillStyle = getComputedStyle(button).borderTopColor
      ctx.fillRect(0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1).data]
    })

  // Assert
  const [red = 0, green = 0, blue = 0, alpha = 0] = borderRgb
  expect(alpha).toBeGreaterThan(100)
  expect(red).toBeGreaterThan(200)
  expect(red - green).toBeGreaterThan(80)
  expect(red - blue).toBeGreaterThan(50)
})
