import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Entries whose first variant runs in the stage: two whose specimen is far taller than its window and two that fit it
 * exactly (app screens that scroll inside themselves), so that the sign is judged on both kinds.
 */
const ENTRIES = [
  '/atlas/layout/anchor-positioning',
  '/atlas/color/apca',
  '/atlas/components/chip',
  '/atlas/motion/additive-animation',
]

/** The screens the stage is read at: a phone (a touch screen, a mobile window), a tablet and a laptop. */
const SCREENS = [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet', width: 768, height: 1024, isPhone: false },
  { name: 'a laptop', width: 1280, height: 800, isPhone: false },
]

/**
 * Opens an entry and waits until its specimen runs in the stage.
 *
 * @param page - The browser's page.
 * @param address - The entry's address.
 */
async function openStage(page: Page, address: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(address)
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
}

/**
 * Reads whether the view says that more lies below, and whether the frame's document is in fact taller than its window.
 *
 * @param page - The browser's page, with a stage whose specimen runs.
 * @returns The mark, and the fact it should follow.
 */
async function markAndFact(
  page: Page,
): Promise<{ readonly isMarked: boolean; readonly isTaller: boolean }> {
  return page.evaluate(() => {
    const view = document.querySelector('.stage-view')
    const frame =
      document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
    const root = frame?.contentDocument?.documentElement
    return {
      isMarked: view?.hasAttribute('data-more-below') ?? false,
      isTaller:
        root === undefined
          ? false
          : root.scrollTop + root.clientHeight < root.scrollHeight - 1,
    }
  })
}

// Each screen the stage is read at, a test of its own so that the width that fails names itself
for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: screen.isPhone,
      isMobile: screen.isPhone,
    })

    test(`at ${String(screen.width)} px the view says it is a part exactly while its specimen has more below, and a specimen that fits its window says nothing`, async ({
      page,
    }) => {
      // Arrange
      const facts: Record<string, boolean> = {}

      // Act
      // Each entry: the mark comes a moment after the frame is ready, and agrees with the frame's own document
      for (const address of ENTRIES) {
        await openStage(page, address)
        await expect
          .poll(async () => {
            const { isMarked, isTaller } = await markAndFact(page)
            return isMarked === isTaller
          })
          .toBe(true)
        facts[address] = (await markAndFact(page)).isTaller
      }

      // Assert
      // A tall specimen and one that fits were both judged, and each by what its document holds
      expect(facts).toEqual({
        '/atlas/layout/anchor-positioning': true,
        '/atlas/color/apca': true,
        '/atlas/components/chip': false,
        '/atlas/motion/additive-animation': false,
      })
    })
  })
}

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('the fade is a picture 64 px high at the view’s lower edge that takes no press', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-more-below', '')

    // Act
    const fade = await view.evaluate((element) => {
      const style = getComputedStyle(element, '::after')
      return {
        position: style.position,
        height: style.height,
        bottom: style.bottom,
        pointerEvents: style.pointerEvents,
        content: style.content,
      }
    })

    // Assert
    expect(fade).toEqual({
      position: 'absolute',
      height: '64px',
      bottom: '0px',
      pointerEvents: 'none',
      content: '""',
    })
  })

  test('a reader inside the specimen who presses End takes the fade off at the end, and Home puts it back', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-more-below', '')
    await page.getByRole('button', { name: 'Operate the specimen' }).click()
    await expect(view).toHaveAttribute('data-entered', '')

    // Act
    await page.keyboard.press('End')
    await expect(view).not.toHaveAttribute('data-more-below')
    const atTheEnd = await view.evaluate((element) =>
      element.hasAttribute('data-more-below'),
    )
    await page.keyboard.press('Home')
    await expect(view).toHaveAttribute('data-more-below', '')

    // Assert
    expect(atTheEnd).toBe(false)
  })

  test('the accessibility tree has no fade over it: the tree is the whole of the variant’s page', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-more-below',
      '',
    )

    // Act
    await page.getByRole('button', { name: 'Accessibility tree' }).click()
    const visibility = await page
      .locator('.stage-view')
      .evaluate((element) => getComputedStyle(element, '::after').visibility)

    // Assert
    expect(visibility).toBe('hidden')
  })
})
