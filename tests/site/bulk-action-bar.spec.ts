import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/** A phone's window, with a touch screen: a coarse pointer and no hover, as Page QA opens its 390 px width. */
const PHONE = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
} as const

/** The window of the stage on a phone: the frame a specimen runs in is 342 px wide. */
const STAGE_PHONE = {
  viewport: { width: 342, height: 800 },
  hasTouch: true,
  isMobile: true,
} as const

/** The six variants of the entry, by their id after `bulk-action-bar--`. */
const VARIANTS = [
  'floating-bar',
  'inspector',
  'parcel-list',
  'smart-select',
  'sticky-header',
  'toolbar-swap',
] as const

/**
 * Opens one variant on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param variant - The variant's id after `bulk-action-bar--`.
 */
async function openSpecimen(page: Page, variant: string): Promise<void> {
  await page.goto(`/specimens/bulk-action-bar--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where the first pack's row stands on the page: its top in the document, whatever the scroller has scrolled.
 *
 * @param page - The page.
 * @returns The row's top, in pixels from the top of the specimen's scroller.
 */
async function firstRowTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const row = document.querySelector('li[data-pack]')
    const scroller = document.querySelector('main')
    return (row?.getBoundingClientRect().top ?? -1) + (scroller?.scrollTop ?? 0)
  })
}

/**
 * Reads how tall the swapping row, or the sticky header, is.
 *
 * @param page - The page.
 * @returns The height of the first element with the role `group`, in pixels.
 */
async function groupHeight(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.querySelector('[role="group"]')?.getBoundingClientRect()
        .height ?? -1,
  )
}

/**
 * Presses an element the way the window's reader does: a tap on a touch screen, a click otherwise.
 *
 * @param target - The element.
 * @param isTouch - Whether the window has a touch screen.
 */
async function press(target: Locator, isTouch: boolean): Promise<void> {
  // A touch screen taps, and a mouse clicks
  if (isTouch) {
    await target.tap()
  } else {
    await target.click()
  }
}

// Each of these windows: protects=the sentence "nothing under the row moves" of the toolbar swap and the sticky header;
// fails_when=the swapped row wraps to a second line that the search row did not have; no_claim=the height of the page
for (const { label, options } of [
  { label: 'on a phone (390 px, touch)', options: PHONE },
  { label: "in the stage's 342 px window (touch)", options: STAGE_PHONE },
] as const) {
  test.describe(`the swapped row ${label}`, { tag: '@chromium' }, () => {
    test.use(options)

    // One test for each variant
    for (const variant of ['toolbar-swap', 'sticky-header'] as const) {
      test(`${variant}: the first pack's row stays within 1 px when the first pack is ticked, when more are ticked and when they are cleared`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, variant)
        const restTop = await firstRowTop(page)

        // Act
        await page.getByRole('checkbox', { name: 'Select Aster ledger' }).tap()
        const oneTop = await firstRowTop(page)
        await page.getByRole('checkbox', { name: 'Select Birch notes' }).tap()
        await page.getByRole('checkbox', { name: 'Select Cedar planner' }).tap()
        const moreTop = await firstRowTop(page)
        await page.getByRole('button', { name: /^Clear/u }).tap()
        const clearedTop = await firstRowTop(page)

        // Assert
        expect(Math.abs(oneTop - restTop)).toBeLessThanOrEqual(1)
        expect(Math.abs(moreTop - restTop)).toBeLessThanOrEqual(1)
        expect(Math.abs(clearedTop - restTop)).toBeLessThanOrEqual(1)
      })
    }
  })
}

// One window for each width
for (const width of [768, 1280] as const) {
  test.describe(
    `the swapped row at ${String(width)} px with a mouse`,
    { tag: '@desktop' },
    () => {
      test.use({ viewport: { width, height: 900 } })

      // One test for each variant
      for (const variant of ['toolbar-swap', 'sticky-header'] as const) {
        test(`${variant}: the first pack's row stays within 1 px when the first pack is ticked, when more are ticked and when they are cleared`, async ({
          page,
        }) => {
          // Arrange
          await openSpecimen(page, variant)
          const restTop = await firstRowTop(page)

          // Act
          await page
            .getByRole('checkbox', { name: 'Select Aster ledger' })
            .click()
          const oneTop = await firstRowTop(page)
          await page
            .getByRole('checkbox', { name: 'Select Birch notes' })
            .click()
          const moreTop = await firstRowTop(page)
          await page.getByRole('button', { name: /^Clear/u }).click()
          const clearedTop = await firstRowTop(page)

          // Assert
          expect(Math.abs(oneTop - restTop)).toBeLessThanOrEqual(1)
          expect(Math.abs(moreTop - restTop)).toBeLessThanOrEqual(1)
          expect(Math.abs(clearedTop - restTop)).toBeLessThanOrEqual(1)
        })
      }
    },
  )
}

test.describe('the swapped row with the keyboard', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  // protects=the swap by keyboard keeps the list where it is; fails_when=Space or Escape moves a row; no_claim=focus order
  test('toolbar swap: ticking with Space, then Escape, leaves the first pack in the same place and the focus on the box of the pack', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'toolbar-swap')
    const restTop = await firstRowTop(page)

    // Act
    await page.getByRole('checkbox', { name: 'Select Aster ledger' }).focus()
    await page.keyboard.press('Space')
    const ticked = await firstRowTop(page)
    await page.keyboard.press('Escape')
    const cleared = await firstRowTop(page)

    // Assert
    expect(Math.abs(ticked - restTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(cleared - restTop)).toBeLessThanOrEqual(1)
    await expect(
      page.getByRole('checkbox', { name: 'Select Aster ledger' }),
    ).toBeFocused()
  })

  test('sticky header: ticking with Space, then Escape, leaves the first pack in the same place', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'sticky-header')
    const restTop = await firstRowTop(page)

    // Act
    await page.getByRole('checkbox', { name: 'Select Aster ledger' }).focus()
    await page.keyboard.press('Space')
    const ticked = await firstRowTop(page)
    await page.keyboard.press('Escape')
    const cleared = await firstRowTop(page)

    // Assert
    expect(Math.abs(ticked - restTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(cleared - restTop)).toBeLessThanOrEqual(1)
  })
})

// A phone's window and the stage's window
for (const { label, options } of [
  { label: 'on a phone (390 px, touch)', options: PHONE },
  { label: "in the stage's 342 px window (touch)", options: STAGE_PHONE },
] as const) {
  test.describe(
    `the question that Delete asks ${label}`,
    { tag: '@chromium' },
    () => {
      test.use(options)

      // One test for each variant whose swapped row holds the question
      for (const variant of ['toolbar-swap', 'smart-select'] as const) {
        // protects=nothing moves while Delete asks either; fails_when=the question wraps, or the status line drops its button
        test(`${variant}: the first pack's row stays within 1 px while Delete asks its question and after Cancel`, async ({
          page,
        }) => {
          // Arrange
          await openSpecimen(page, variant)
          await page
            .getByRole('checkbox', { name: 'Select Aster ledger' })
            .tap()
          const tickedTop = await firstRowTop(page)

          // Act
          await page.getByRole('button', { name: 'Delete 1 pack' }).tap()
          const askingTop = await firstRowTop(page)
          await page.getByRole('button', { name: 'Cancel' }).tap()
          const cancelledTop = await firstRowTop(page)

          // Assert
          expect(Math.abs(askingTop - tickedTop)).toBeLessThanOrEqual(1)
          expect(Math.abs(cancelledTop - tickedTop)).toBeLessThanOrEqual(1)
        })
      }
    },
  )
}

test.describe(
  'the toolbar swap on a phone, row height',
  { tag: '@chromium' },
  () => {
    test.use(PHONE)

    // protects=a swapped row as tall as the search row in every state it has; fails_when=a state wraps to a third line
    test('is 114 px at rest, with one pack ticked, with a search chip and while Delete asks its question', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'toolbar-swap')
      await page.getByRole('searchbox', { name: 'Search packs' }).fill('aster')

      // Act
      const rest = await groupHeight(page)
      await page.getByRole('checkbox', { name: 'Select Aster ledger' }).tap()
      const ticked = await groupHeight(page)
      await page.getByRole('button', { name: 'Delete 1 pack' }).tap()
      const asking = await groupHeight(page)

      // Assert
      expect([rest, ticked, asking]).toEqual([114, 114, 114])
      await expect(
        page.getByText('Delete 1 pack?', { exact: true }),
      ).toBeVisible()
      await expect(
        page.getByText('This takes 1 pack out of the list.'),
      ).toBeVisible()
    })

    test('keeps the chip that names the search on one line, cut with an ellipsis when it is longer than the room', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'toolbar-swap')
      await page.getByRole('searchbox', { name: 'Search packs' }).fill('a')
      await page.getByRole('checkbox', { name: 'Select all packs' }).tap()

      // Act
      const chip = page.getByText(/^In "a"/u)
      const box = await chip.boundingBox()

      // Assert
      await expect(chip).toBeVisible()
      expect(box?.height).toBeLessThanOrEqual(20)
      expect(await groupHeight(page)).toBe(114)
    })
  },
)

test.describe('the sticky header on a phone', { tag: '@chromium' }, () => {
  test.use(STAGE_PHONE)

  // protects=the header's one line in the stage's window; fails_when=the actions wrap to a second line
  test('has the same 56 px height at rest and with packs ticked, with the actions as icons that keep their names', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'sticky-header')
    const rest = await groupHeight(page)

    // Act
    await page.getByRole('checkbox', { name: 'Select Aster ledger' }).tap()
    const ticked = await groupHeight(page)

    // Assert
    expect([rest, ticked]).toEqual([56, 56])
    // Each button in turn
    for (const name of ['Copy to…', 'Delete 1 pack', 'Clear']) {
      const button = page.getByRole('button', { name, exact: true })
      await expect(button).toBeVisible()
      const box = await button.boundingBox()
      expect(box?.width).toBeGreaterThanOrEqual(44)
      expect(box?.height).toBeGreaterThanOrEqual(44)
    }
  })
})

test.describe(
  'the swapped row with a mouse at 1280 px',
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    test('toolbar swap: the count, the actions and the cross stand in one line of 58 px, and the words of the actions show', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'toolbar-swap')

      // Act
      await page.getByRole('checkbox', { name: 'Select Aster ledger' }).click()
      const height = await groupHeight(page)

      // Assert
      expect(height).toBe(58)
      await expect(page.getByText('1 selected')).toBeVisible()
      await expect(
        page.getByRole('button', { name: 'Copy to…' }),
      ).toContainText('Copy to…')
      await expect(
        page.getByRole('button', { name: 'Delete 1 pack' }),
      ).toContainText('Delete 1 pack')
    })

    test('inspector: the Delete button shows its rose border instead of a plain white border (#395)', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'inspector')
      await page.getByRole('option', { name: /Aster ledger/u }).click()

      // Act
      const borderRgb = await page
        .getByRole('button', { name: 'Delete 1 pack' })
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

    test('sticky header: Clear shows its word and its key, and Copy to… and Delete show their words', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'sticky-header')

      // Act
      await page.getByRole('checkbox', { name: 'Select Aster ledger' }).click()

      // Assert
      await expect(page.getByRole('button', { name: 'Clear' })).toContainText(
        'Clear',
      )
      await expect(page.getByRole('button', { name: 'Clear' })).toContainText(
        'Esc',
      )
      await expect(
        page.getByRole('button', { name: 'Copy to…' }),
      ).toContainText('Copy to…')
      await expect(
        page.getByRole('button', { name: 'Delete 1 pack' }),
      ).toContainText('Delete 1 pack')
    })
  },
)

test.describe('the inspector on a phone', { tag: '@chromium' }, () => {
  test.use(PHONE)

  // protects=the result of a tap is where the finger is; fails_when=the panel is thousands of pixels down the screen
  test('shows the panel with Copy to… and Delete inside the window after a tap on a pack', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector')

    // Act
    await page.getByRole('option', { name: /Aster ledger/u }).tap()

    // Assert
    await expect(page.getByRole('button', { name: 'Copy to…' })).toBeInViewport(
      { ratio: 1 },
    )
    await expect(
      page.getByRole('button', { name: 'Delete 1 pack' }),
    ).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('region', { name: 'Selection' })).toContainText(
      'Aster ledger',
    )
  })

  test('keeps the panel in the window and at most half as high as it with four packs selected, and scrolls inside itself', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector')
    await page.getByRole('button', { name: 'Tap adds to selection' }).tap()

    // Act
    for (const name of [
      'Aster ledger',
      'Birch notes',
      'Cedar planner',
      'Dune sketches',
    ]) {
      await page.getByRole('option', { name: new RegExp(name, 'u') }).tap()
    }
    const sheet = page.getByRole('region', { name: 'Selection' })
    const box = await sheet.boundingBox()

    // Assert
    await expect(sheet).toContainText('4 packs selected')
    expect(box?.height).toBeLessThanOrEqual(422)
    expect(box?.y).toBeGreaterThanOrEqual(0)
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844)
    await expect(
      page.getByRole('button', { name: 'Delete 4 packs' }),
    ).toBeInViewport()
  })

  test('says Nothing selected in the sheet after Clear, and the sheet is still at the foot of the window', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector')
    await page.getByRole('option', { name: /Aster ledger/u }).tap()

    // Act
    await page.getByRole('button', { name: /^Clear/u }).tap()

    // Assert
    const sheet = page.getByRole('region', { name: 'Selection' })
    await expect(sheet).toContainText('Nothing selected')
    await expect(sheet).toBeInViewport({ ratio: 1 })
  })
})

// One window for each width
for (const width of [768, 1280] as const) {
  test.describe(
    `the inspector at ${String(width)} px with a mouse`,
    { tag: '@desktop' },
    () => {
      test.use({ viewport: { width, height: 900 } })

      test('keeps the panel beside the list, in the flow of the page, from 768 px', async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, 'inspector')

        // Act
        await page.getByRole('option', { name: /Aster ledger/u }).click()
        const list = await page
          .getByRole('listbox', { name: 'Packs' })
          .boundingBox()
        const sheet = page.getByRole('region', { name: 'Selection' })
        const panel = await sheet.boundingBox()
        const position = await sheet.evaluate(
          (element) => getComputedStyle(element).position,
        )

        // Assert
        expect(position).toBe('static')
        expect(panel?.x).toBeGreaterThanOrEqual(
          (list?.x ?? 0) + (list?.width ?? 0),
        )
        await expect(sheet).toContainText('Aster ledger')
      })
    },
  )
}

test.describe('the inspector with the keyboard', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('selects with the arrows and Space, shows the panel for two packs, and Escape puts the selection away', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector')
    await page.getByRole('option', { name: /Aster ledger/u }).focus()

    // Act
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')
    const sheet = page.getByRole('region', { name: 'Selection' })
    const two = await sheet.textContent()
    await page.keyboard.press('Escape')

    // Assert
    expect(two).toContain('2 packs selected')
    await expect(sheet).toContainText('Nothing selected')
  })

  // protects=the key names only what the page has; fails_when=it names a check box again
  test('names no check box state in its key, has no check box, and names the 16 states the page has', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector')

    // Act
    const names = await page
      .locator('section[aria-labelledby="states-heading"] h3')
      .allTextContents()

    // Assert
    await expect(page.getByRole('checkbox')).toHaveCount(0)
    expect(names).toEqual([
      'Row under the pointer',
      'Row focus',
      'Selected row',
      'Click with a modifier',
      'Tap adds to the selection',
      'Panel with nothing selected',
      'Panel with one pack',
      'Panel with several',
      'Delete asks again',
      'Panel as a sheet on a phone',
      'Context menu',
      'Action hover',
      'Action focus',
      'Action press',
      'Locked pack skipped',
      'Empty list',
    ])
  })
})

// One test for each variant
for (const variant of VARIANTS) {
  test.describe(`the intro of ${variant}`, { tag: '@desktop' }, () => {
    test.use({ viewport: { width: 1280, height: 900 } })

    // protects=a sentence of at most 70 characters a line, 16 px, with room under the title; fails_when=it runs the width
    test('is at most 38 rem wide, in 16 px type and at least 8 px under the title', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const measure = await page.evaluate(() => {
        const title = document.querySelector('h1')
        const lead = title?.nextElementSibling
        const leadBox = lead?.getBoundingClientRect()
        const titleBox = title?.getBoundingClientRect()
        return {
          width: Math.round(leadBox?.width ?? -1),
          gap: Math.round((leadBox?.top ?? 0) - (titleBox?.bottom ?? 0)),
          font: lead ? getComputedStyle(lead).fontSize : '',
        }
      })

      // Assert
      expect(measure).toEqual({ width: 608, gap: 8, font: '16px' })
    })
  })
}

// The bar of the floating bar: it leaves with the transition it enters with
for (const { label, reducedMotion } of [
  { label: 'with motion allowed', reducedMotion: 'no-preference' },
  { label: 'with reduced motion', reducedMotion: 'reduce' },
] as const) {
  test.describe(`the floating bar's exit ${label}`, { tag: '@desktop' }, () => {
    test.use({ viewport: { width: 1280, height: 900 }, reducedMotion })

    /** Ticks the first pack and waits until the bar is on the page and has stopped entering. */
    async function openWithBar(page: Page): Promise<Locator> {
      await openSpecimen(page, 'floating-bar')
      await page.getByRole('checkbox', { name: 'Select Aster ledger' }).click()
      const bar = page.getByRole('region', {
        name: 'Actions for the ticked packs',
      })
      await expect(bar).toBeVisible()
      await expect(bar).toHaveCSS('opacity', '1')
      return bar
    }

    /**
     * Presses the cross and asks the bar for what it is a number of frames later: its node, whether it leaves, and the
     * fade it runs, read from its own timeline (the length of its opacity transition and the opacity it goes to), so that
     * the answer does not depend on how far a slow machine has drawn the fade by then. The read comes a task after the
     * press, once React has drawn the click (it does so in a microtask of the press); with no frame, the fade has just
     * begun.
     *
     * @param page - The specimen's page, with its bar on it.
     * @param frames - How many frames of the page to wait before the read.
     * @returns What the bar is then.
     */
    async function barAfterClear(
      page: Page,
      frames: number,
    ): Promise<{
      present: boolean
      isLeaving: boolean
      fadeMs: number
      fadesTo: string
    }> {
      return page.evaluate(async (framesToWait) => {
        const cross = document.querySelector<HTMLElement>(
          'button[aria-label="Clear selection"]',
        )
        cross?.click()
        // A task of the page's own, which no held clock stops, so that React has drawn the click
        await new Promise<void>((resolve) => {
          const channel = new MessageChannel()
          channel.port1.onmessage = (): void => {
            resolve()
          }
          channel.port2.postMessage(null)
        })
        // Each frame the read waits for
        for (let frame = 0; frame < framesToWait; frame += 1) {
          await new Promise((resolve) => requestAnimationFrame(resolve))
        }
        const bar = document.querySelector<HTMLElement>(
          '[aria-label="Actions for the ticked packs"][role="region"]',
        )
        const fade = bar
          ?.getAnimations()
          .find(
            (animation) =>
              animation instanceof CSSTransition &&
              animation.transitionProperty === 'opacity',
          )
        const keyframes =
          fade?.effect instanceof KeyframeEffect
            ? fade.effect.getKeyframes()
            : []
        return {
          present: bar !== null,
          isLeaving: bar?.hasAttribute('data-leaving') ?? false,
          fadeMs: Number(fade?.effect?.getTiming().duration ?? 0),
          fadesTo: String(keyframes.at(-1)?.opacity ?? ''),
        }
      }, frames)
    }

    // The exit has its own tests with motion allowed, and the instant removal has its own with motion reduced
    if (reducedMotion === 'no-preference') {
      // protects=a popup leaves as it enters; fails_when=the bar is taken off the page in one frame
      test('keeps the bar on the page, leaving, one frame after the cross is pressed, and takes it off once its 150 ms have run', async ({
        page,
      }) => {
        // Arrange
        // The bar leaves on a timer of 150 ms, which the test holds and turns: read on the wall's clock two frames after
        // the press, a loaded runner drew them past the 150 ms and the bar was gone (WebKit, daily run 49811879104). The
        // fade runs on the browser's own clock, so it is read a task after the press, where it has just begun
        await page.clock.install()
        const bar = await openWithBar(page)
        await expect(bar).toHaveCSS('transition-duration', '0.15s')
        await holdThePageClock(page)

        // Act
        const atThePress = await barAfterClear(page, 0)
        await turnThePageClock(page, 16)
        const afterOneFrame = await bar.getAttribute('data-leaving')
        await turnThePageClock(page, 150)

        // Assert
        expect(atThePress.present).toBe(true)
        expect(atThePress.isLeaving).toBe(true)
        expect(atThePress.fadeMs).toBe(150)
        expect(atThePress.fadesTo).toBe('0')
        expect(afterOneFrame).toBe('')
        await expect(bar).toHaveCount(0)
      })

      test('leaves with Escape, too, and cannot be pressed while it leaves', async ({
        page,
      }) => {
        // Arrange
        // The bar leaves on a timer of 150 ms, which the test holds and turns: read on the wall's clock, the exit ended
        // between two reads of a loaded runner, and the bar was gone before its `inert` was read (#637)
        await page.clock.install()
        const bar = await openWithBar(page)
        await holdThePageClock(page)

        // Act
        await page.keyboard.press('Escape')

        // Assert
        await expect(bar).toHaveAttribute('data-leaving', '')
        await expect(bar).toHaveAttribute('inert', '')
        await turnThePageClock(page, 150)
        await expect(bar).toHaveCount(0)
      })

      test('brings the same bar back, no longer leaving, when a pack is ticked again while it leaves', async ({
        page,
      }) => {
        // Arrange
        const bar = await openWithBar(page)

        // Act
        await page.evaluate(() => {
          document
            .querySelector<HTMLElement>('button[aria-label="Clear selection"]')
            ?.click()
          document
            .querySelector<HTMLElement>(
              '[role="checkbox"][aria-label="Select Birch notes"]',
            )
            ?.click()
        })

        // Assert
        await expect(bar).not.toHaveAttribute('data-leaving')
        await expect(bar).toHaveCount(1)
        await expect(bar).toContainText('1 selected')
      })
    } else {
      // protects=reduced motion moves nothing; fails_when=the bar still stands one frame after the cross
      test('takes the bar off the page at once when the cross is pressed', async ({
        page,
      }) => {
        // Arrange
        const bar = await openWithBar(page)
        await expect(bar).toHaveCSS('transition-duration', '0s')

        // Act
        const afterOneFrame = await barAfterClear(page, 2)

        // Assert
        expect(afterOneFrame.present).toBe(false)
        await expect(bar).toHaveCount(0)
      })
    }
  })
}

test.describe(
  'the floating bar on a touch screen',
  { tag: '@chromium' },
  () => {
    test.use(PHONE)

    test('leaves with a fade when the cross is tapped, and is gone afterwards', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'floating-bar')
      await page.getByRole('checkbox', { name: 'Select Aster ledger' }).tap()
      const bar = page.getByRole('region', {
        name: 'Actions for the ticked packs',
      })
      await expect(bar).toBeVisible()

      // Act
      await page.getByRole('button', { name: 'Clear selection' }).tap()

      // Assert
      await expect(bar).toHaveCount(0)
      await expect(page.getByText('Selection cleared.')).toBeVisible()
    })
  },
)

/** Where the floating bar's cross stands, read against the rows of the bar. */
interface CrossPlace {
  /** The cross's box, in whole CSS pixels of the window: left, top, width and height. */
  readonly box: readonly number[]
  /** Where the cross stands among the rows: its row's place, whether it ends it, and how many parts share it. */
  readonly words: string
}

/**
 * Lists the parts of the floating bar as they stand in its rows: its children, and the children of a part that lays
 * them out in the bar's own row (`display: contents`).
 *
 * @param bar - The bar.
 * @returns The parts' boxes.
 */
async function barParts(
  bar: Locator,
): Promise<{ bottom: number; right: number }[]> {
  return bar.evaluate((region) =>
    [...region.children]
      .flatMap((child) =>
        getComputedStyle(child).display === 'contents'
          ? [...child.children]
          : [child],
      )
      .map((part) => {
        const box = part.getBoundingClientRect()
        return { bottom: Math.round(box.bottom), right: box.right }
      }),
  )
}

/**
 * Reads an element's box in the window.
 *
 * @param locator - The element.
 * @returns Its box.
 * @throws When the element has no box.
 */
async function boxOf(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  // An element with no box is a mistake of the test
  if (box === null) {
    throw new Error('The element has no box.')
  }
  return box
}

/**
 * Reads where the floating bar's cross stands: its box, and its row among the bar's rows. The bar sets each part at the
 * foot of its row, so the parts of one row share their foot, and the first row has the highest.
 *
 * @param page - The page, with the bar on it and done entering.
 * @returns The cross's box and words that place it.
 */
async function crossPlace(page: Page): Promise<CrossPlace> {
  const bar = page.getByRole('region', { name: 'Actions for the ticked packs' })
  const parts = await barParts(bar)
  const cross = await boxOf(
    bar.getByRole('button', { name: 'Clear selection' }),
  )
  const crossBottom = Math.round(cross.y + cross.height)
  const firstRowBottom = Math.min(...parts.map((part) => part.bottom))
  const itsRow = parts.filter(
    (part) => Math.abs(part.bottom - crossBottom) <= 1,
  )
  const endsItsRow = itsRow.every(
    (part) => part.right <= cross.x + cross.width + 0.5,
  )
  const row = Math.abs(crossBottom - firstRowBottom) <= 1 ? 'first' : 'a later'
  return {
    box: [cross.x, cross.y, cross.width, cross.height].map((length) =>
      Math.round(length),
    ),
    words: `${row} row, ${endsItsRow ? 'at its end' : 'not at its end'}, beside ${String(itsRow.length - 1)}`,
  }
}

/**
 * Waits until the floating bar has done entering: its fade and its rise end together, on its own timeline.
 *
 * @param page - The page, with packs ticked.
 */
async function barHasEntered(page: Page): Promise<void> {
  const bar = page.getByRole('region', { name: 'Actions for the ticked packs' })
  await expect(bar).toBeVisible()
  await bar.evaluate(async (region) => {
    await Promise.all(region.getAnimations().map(async (run) => run.finished))
  })
}

/**
 * Reads the three points of an element where a reader's second press lands at its sides and its middle: a pixel inside
 * its left edge, its centre and a pixel inside its right edge, each at the height of its centre.
 *
 * @param locator - The element.
 * @returns The three points in the window, left to right.
 */
async function pointsAcross(
  locator: Locator,
): Promise<{ x: number; y: number }[]> {
  const box = await boxOf(locator)
  const middle = box.y + box.height / 2
  return [
    { x: box.x + 1, y: middle },
    { x: box.x + box.width / 2, y: middle },
    { x: box.x + box.width - 1, y: middle },
  ]
}

/** What the line above the list says while Delete asks about three packs, before an answer. */
const ASKED_ABOUT_THREE = 'Delete 3 packs? Confirm or cancel.'

// protects=a reader who knows the floating bulk action bar by its count, its actions and its cross in one bar (#1079); fails_when=the cross drops to a row of its own, or a row other than the first, at 342, 390, 481 to 640, 768 or 1280 px, or moves when Delete asks, or a second press at the left edge, the centre or the right edge of where Delete stood confirms the delete or answers nothing (from 30rem to about 540 px the question's words pushed the cells to a second row); no_claim=the touch target, which the touch screen's test holds
test.describe(
  "the floating bar's cross with a mouse",
  { tag: '@desktop' },
  () => {
    // A phone's stage and a phone, where the bar has two rows, the widths from 30rem where the question's note is wider than
    // its room, and a tablet and a laptop, where the bar has one row
    for (const { width, beside } of [
      { width: 342, beside: 1 },
      { width: 390, beside: 1 },
      { width: 481, beside: 3 },
      { width: 500, beside: 3 },
      { width: 520, beside: 3 },
      { width: 560, beside: 3 },
      { width: 600, beside: 3 },
      { width: 640, beside: 3 },
      { width: 768, beside: 3 },
      { width: 1280, beside: 3 },
    ]) {
      test(`at ${String(width)} px the cross ends the bar's first row and stays where it stood while Delete asks, and a second press at either edge or the centre of where Delete stood answers Cancel (#1079)`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width, height: 900 })
        await openSpecimen(page, 'floating-bar')
        // The first three packs, none of them locked
        for (const name of ['Aster ledger', 'Birch notes', 'Cedar planner']) {
          await page.getByRole('checkbox', { name: `Select ${name}` }).click()
        }
        await barHasEntered(page)
        const ticked = await crossPlace(page)
        const deleteButton = page.getByRole('button', {
          name: 'Delete 3 packs',
        })
        const whereDeleteStood = await pointsAcross(deleteButton)
        const status = page.getByRole('status')
        const asking: CrossPlace[] = []
        const answers: (string | null)[] = []

        // Act
        // Delete asks again before each second press: a pixel inside its left edge, at its centre, a pixel inside its right edge
        for (const point of whereDeleteStood) {
          await deleteButton.click()
          await expect(
            page.getByRole('button', { name: 'Cancel' }),
          ).toBeFocused()
          asking.push(await crossPlace(page))
          await page.mouse.click(point.x, point.y)
          // React writes its answer to a press in the press's own event, so the line says it once the press is done
          const answer = await status.textContent()
          answers.push(answer)
          // A press that took the packs away, or that answered nothing, leaves no Delete to ask again
          if (answer !== 'Delete cancelled.') {
            break
          }
        }

        // Assert
        expect(answers).toEqual([
          'Delete cancelled.',
          'Delete cancelled.',
          'Delete cancelled.',
        ])
        expect(ticked.words).toBe(
          `first row, at its end, beside ${String(beside)}`,
        )
        expect(asking.map(({ words }) => words)).toEqual([
          `first row, at its end, beside ${String(beside)}`,
          `first row, at its end, beside ${String(beside)}`,
          `first row, at its end, beside ${String(beside)}`,
        ])
        expect(asking.map(({ box }) => box)).toEqual([
          ticked.box,
          ticked.box,
          ticked.box,
        ])
      })
    }
  },
)

// protects=a reader with a finger, who presses the cross at the end of the bar's first row (#1079); fails_when=the cross is under 44 by 44 px, drops to a row of its own, or moves when Delete asks, or a second tap at the left edge, the centre or the right edge of where Delete stood confirms the delete; no_claim=a mouse, which the test above holds
for (const { label, options } of [
  { label: 'on a phone (390 px, touch)', options: PHONE },
  { label: "in the stage's 342 px window (touch)", options: STAGE_PHONE },
] as const) {
  test.describe(
    `the floating bar's cross ${label}`,
    { tag: '@chromium' },
    () => {
      test.use(options)

      test('the cross is a 44 by 44 px target at the end of the first row, beside the count, and stays where it stood while Delete asks, and a second tap at either edge or the centre of where Delete stood answers Cancel (#1079)', async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page, 'floating-bar')
        // The first three packs, none of them locked
        for (const name of ['Aster ledger', 'Birch notes', 'Cedar planner']) {
          await page.getByRole('checkbox', { name: `Select ${name}` }).tap()
        }
        await barHasEntered(page)
        const ticked = await crossPlace(page)
        const deleteButton = page.getByRole('button', {
          name: 'Delete 3 packs',
        })
        const whereDeleteStood = await pointsAcross(deleteButton)
        const status = page.getByRole('status')
        const asking: CrossPlace[] = []
        const answers: (string | null)[] = []

        // Act
        // Delete asks again before each second tap: a pixel inside its left edge, at its centre, a pixel inside its right edge
        for (const point of whereDeleteStood) {
          await deleteButton.tap()
          await expect(
            page.getByRole('button', { name: 'Cancel' }),
          ).toBeFocused()
          asking.push(await crossPlace(page))
          await page.touchscreen.tap(point.x, point.y)
          await expect(status).not.toHaveText(ASKED_ABOUT_THREE)
          const answer = await status.textContent()
          answers.push(answer)
          // A tap that confirmed the delete took the packs and their Delete away: nothing is left to ask again
          if (answer !== 'Delete cancelled.') {
            break
          }
        }

        // Assert
        expect(answers).toEqual([
          'Delete cancelled.',
          'Delete cancelled.',
          'Delete cancelled.',
        ])
        expect(ticked.words).toBe('first row, at its end, beside 1')
        expect(ticked.box.slice(2)).toEqual([44, 44])
        expect(asking.map(({ words }) => words)).toEqual([
          'first row, at its end, beside 1',
          'first row, at its end, beside 1',
          'first row, at its end, beside 1',
        ])
        expect(asking.map(({ box }) => box)).toEqual([
          ticked.box,
          ticked.box,
          ticked.box,
        ])
      })
    },
  )
}

/**
 * Reads the five points of an element where a reader's second press reaches its very edges and its middle: a pixel
 * inside its left, top, bottom and right edges, each at the middle of that edge, and its centre. A corner is no such
 * point: a button's rounded corner leaves the pixel that is a pixel inside two of its edges outside the button.
 *
 * @param locator - The element.
 * @returns The five points in the window: its left edge, its top edge, its centre, its bottom edge and its right edge.
 */
async function pointsAtItsEdges(
  locator: Locator,
): Promise<{ x: number; y: number }[]> {
  const box = await boxOf(locator)
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  return [
    { x: box.x + 1, y: centre.y },
    { x: centre.x, y: box.y + 1 },
    centre,
    { x: centre.x, y: box.y + box.height - 1 },
    { x: box.x + box.width - 1, y: centre.y },
  ]
}

// protects=a reader who presses Delete twice in a row in any variant of the entry, and is asked before the packs or the parcels go (#1104, #1111); fails_when=a second press a pixel inside the left, top, bottom or right edge of where Delete stood, or at its centre, confirms the delete or answers nothing, at 342, 390, 768 or 1280 px (the parcel list and the inspector drew their answers after the question's words, each as wide as its own words, and below 768 px the sticky header's answers stood 3.5 px over where its actions stood); no_claim=a finger, whose controls are 4 px taller and share their rows with a mouse's
test.describe(
  'the second press where Delete stood, with a mouse',
  { tag: '@desktop' },
  () => {
    // A phone's stage and a phone, where the actions take a line of their own or are icons, and a tablet and a laptop, where they show their words
    for (const width of [342, 390, 768, 1280]) {
      // Every variant of the entry: each asks before it deletes
      for (const variant of VARIANTS) {
        test(`${variant} at ${String(width)} px: a second press a pixel inside each edge of where Delete stood, or at its centre, answers Cancel (#1104, #1111)`, async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width, height: 900 })
          await openSpecimen(page, variant)
          // The parcel list ticks three parcels that are not held, and the inspector, which has no check box, selects three packs with its switch
          if (variant === 'parcel-list') {
            // Each parcel in turn
            for (const name of ['Parcel 2041', 'Parcel 2042', 'Parcel 2044']) {
              await page
                .getByRole('checkbox', { name: `Select ${name}` })
                .click()
            }
          } else if (variant === 'inspector') {
            await page
              .getByRole('button', { name: 'Tap adds to selection' })
              .click()
            // Each pack in turn
            for (const name of [
              /Aster ledger/u,
              /Birch notes/u,
              /Cedar planner/u,
            ]) {
              await page.getByRole('option', { name }).click()
            }
          } else {
            // The first three packs, none of them locked
            for (const name of [
              'Aster ledger',
              'Birch notes',
              'Cedar planner',
            ]) {
              await page
                .getByRole('checkbox', { name: `Select ${name}` })
                .click()
            }
          }
          // A bar that rises in is read where it comes to rest, on its own timeline
          await page.evaluate(async () => {
            await Promise.allSettled(
              document.getAnimations().map(async (run) => run.finished),
            )
          })
          const deleteButton = page.getByRole('button', {
            name: variant === 'parcel-list' ? 'Delete' : 'Delete 3 packs',
            exact: true,
          })
          // The mouse presses Delete where the reader sees it: the scroll of Playwright's own click moved Firefox's window
          // 76 px under the inspector's sheet at 390 px, away from where Delete was read
          await expect(deleteButton).toBeInViewport({ ratio: 1 })
          const deleteBox = await boxOf(deleteButton)
          const whereDeleteIs = {
            x: deleteBox.x + deleteBox.width / 2,
            y: deleteBox.y + deleteBox.height / 2,
          }
          const whereDeleteStood = await pointsAtItsEdges(deleteButton)
          const status = page.getByRole('status')
          const answers: (string | null)[] = []

          // Act
          // Delete asks again before each second press: a pixel inside its left edge, its top edge, at its centre, a pixel inside its bottom edge and its right edge
          for (const point of whereDeleteStood) {
            await page.mouse.click(whereDeleteIs.x, whereDeleteIs.y)
            await expect(
              page.getByRole('button', { name: 'Cancel' }),
            ).toBeFocused()
            await page.mouse.click(point.x, point.y)
            // React writes its answer to a press in the press's own event, so the line says it once the press is done
            const answer = await status.textContent()
            answers.push(answer)
            // A press that took the packs away, or that answered nothing, leaves no Delete to ask again
            if (answer !== 'Delete cancelled.') {
              break
            }
          }

          // Assert
          expect(answers).toEqual([
            'Delete cancelled.',
            'Delete cancelled.',
            'Delete cancelled.',
            'Delete cancelled.',
            'Delete cancelled.',
          ])
        })
      }
    }
  },
)

/** Where the entry page and the floating bar's cross stand in the window, read once a frame has been drawn. */
interface EntryPagePlace {
  /** How far the entry page is scrolled, in CSS pixels. */
  readonly scroll: number
  /** The cross's box in the window, in whole CSS pixels: left, top, width and height. */
  readonly cross: readonly number[]
}

/**
 * Reads how far the entry page is scrolled and where the floating bar's cross stands in its stage, once the page has
 * drawn two frames: WebKit brings a focused control into view a frame or more after the focus.
 *
 * @param page - The entry page, with the bar in its stage.
 * @param cross - The floating bar's cross, in the stage's frame.
 * @returns The scroll and the cross's box.
 */
async function entryPageAfterNextFrame(
  page: Page,
  cross: Locator,
): Promise<EntryPagePlace> {
  await page.evaluate(
    async () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve)
        })
      }),
  )
  const box = await boxOf(cross)
  return {
    scroll: await page.evaluate(() => window.scrollY),
    cross: [box.x, box.y, box.width, box.height].map((length) =>
      Math.round(length),
    ),
  }
}

// protects=a reader of the entry page who presses Delete in the floating bar of its stage and presses again where Delete stood (tlwp-dr-1); fails_when=the focus that Delete's question hands to Cancel scrolls the entry page, so that the bar and its cross move from under the pointer (WebKit scrolled it 35 to 38 px); no_claim=the specimen's own page, which no frame holds
test.describe(
  "the floating bar in the entry page's stage, with a mouse",
  { tag: '@desktop' },
  () => {
    // A phone's stage and a phone, and a laptop whose window ends where the stage ends
    for (const { width, height } of [
      { width: 342, height: 800 },
      { width: 390, height: 844 },
      { width: 1280, height: 720 },
    ]) {
      test(`at ${String(width)} px a press on Delete leaves the entry page and the cross where they stood, and a second press where Delete stood answers Cancel (tlwp-dr-1)`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width, height })
        await page.goto(
          '/atlas/components/bulk-action-bar?variant=bulk-action-bar--floating-bar',
        )
        const view = page.locator('.stage-view')
        await expect(view).toHaveAttribute('data-phase', 'ready')
        await page.getByRole('button', { name: 'Operate the specimen' }).click()
        await expect(view).toHaveAttribute('data-entered', '')
        const frame = page.frameLocator('iframe.stage-frame')
        // The first three packs, none of them locked
        for (const name of ['Aster ledger', 'Birch notes', 'Cedar planner']) {
          await frame.getByRole('checkbox', { name: `Select ${name}` }).click()
        }
        const bar = frame.getByRole('region', {
          name: 'Actions for the ticked packs',
        })
        await expect(bar).toBeVisible()
        await bar.evaluate(async (region) => {
          await Promise.all(
            region.getAnimations().map(async (run) => run.finished),
          )
        })
        const cross = frame.getByRole('button', { name: 'Clear selection' })
        const deleteButton = frame.getByRole('button', {
          name: 'Delete 3 packs',
        })
        // The mouse presses Delete where the reader sees it: a scroll of Playwright's before the press would bring it out
        // of the band at the frame's foot that the specimen's scroll padding keeps, and hide the scroll the press makes
        await expect(deleteButton).toBeInViewport({ ratio: 1 })
        const deleteBox = await boxOf(deleteButton)
        const centre = {
          x: deleteBox.x + deleteBox.width / 2,
          y: deleteBox.y + deleteBox.height / 2,
        }
        const before = await entryPageAfterNextFrame(page, cross)

        // Act
        await page.mouse.click(centre.x, centre.y)
        await expect(
          frame.getByRole('button', { name: 'Cancel' }),
        ).toBeFocused()
        const asking = await entryPageAfterNextFrame(page, cross)
        await page.mouse.click(centre.x, centre.y)
        // React writes its answer to a press in the press's own event, so the line says it once the press is done
        const answer = await frame.getByRole('status').textContent()

        // Assert
        expect(asking).toEqual(before)
        expect(answer).toBe('Delete cancelled.')
      })
    }
  },
)

test.describe('the parcel list bar', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('leaves with a fade, and the focus goes to the header check box once Clear is pressed with the keyboard', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'parcel-list')
    await page
      .getByRole('checkbox', { name: /^Select (?!all)/u })
      .first()
      .click()
    const bar = page.getByRole('region', {
      name: 'Actions for the ticked parcels',
    })
    await expect(bar).toBeVisible()
    await page.getByRole('button', { name: /^Clear/u }).focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(bar).toHaveCount(0)
    await expect(
      page.getByRole('checkbox', { name: 'Select all parcels' }),
    ).toBeFocused()
  })
})

test.describe('no sideways scroll', { tag: '@desktop' }, () => {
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

        // One test for each variant
        for (const variant of [
          'toolbar-swap',
          'sticky-header',
          'smart-select',
          'inspector',
        ] as const) {
          test(`${variant} with a pack selected is not wider than its window`, async ({
            page,
          }) => {
            // Arrange
            await openSpecimen(page, variant)

            // Act
            const isInspector = variant === 'inspector'
            const target = isInspector
              ? page.getByRole('option', { name: /Aster ledger/u })
              : page.getByRole('checkbox', { name: 'Select Aster ledger' })
            await press(target, width <= 390)
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            )

            // Assert
            expect(overflow).toBeLessThanOrEqual(0)
          })
        }
      },
    )
  }
})

test(
  'Tab reaches the swapped row in the order count, Copy to…, Delete, cross',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'toolbar-swap')
    await page.getByRole('checkbox', { name: 'Select Aster ledger' }).click()
    await page.getByRole('checkbox', { name: 'Select all packs' }).focus()

    // Act
    const order: string[] = []
    // Each Tab stop from the master box
    for (let stop = 0; stop < 3; stop++) {
      await pressTab(page)
      order.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute('aria-label') ??
            document.activeElement?.textContent ??
            '',
        ),
      )
    }

    // Assert
    expect(order).toEqual(['Copy to…', 'Delete 1 pack', 'Clear selection'])
  },
)

test.describe(
  'the sticky header with a mouse at 1280 px',
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 800 } })

    // protects=a reader with a mouse who meets the list's rows with no check box and reads the key (#1028); fails_when=the key names no state of a box out of sight while the rows hide theirs, or a row hides its box from the pointer or the keyboard; no_claim=the floating bar's key, which has its own test
    test("hides a row's check box until the pointer or the keyboard is on the row, and its key names both looks (v1-dr-750)", async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, 'sticky-header')
      const rows = page.locator('li[data-pack]')
      const firstBox = rows.nth(0).locator('> div').first()
      const secondBox = rows.nth(1).locator('> div').first()

      // Act
      const names = await page
        .locator('section[aria-labelledby="states-heading"] h3')
        .allTextContents()
      await expect(firstBox).toHaveCSS('opacity', '0')
      await rows.nth(0).hover()
      await expect(firstBox).toHaveCSS('opacity', '1')
      await page.mouse.move(0, 0)
      await rows
        .nth(1)
        .getByRole('checkbox')
        .evaluate((box) => {
          box.focus()
        })

      // Assert
      expect(names).toEqual(
        expect.arrayContaining([
          'Check box out of sight',
          'Check box under the pointer',
        ]),
      )
      await expect(firstBox).toHaveCSS('opacity', '0')
      await expect(secondBox).toHaveCSS('opacity', '1')
    })
  },
)

test.describe('the sticky header with a finger', { tag: '@chromium' }, () => {
  test.use(PHONE)

  // protects=a finger, which has no hover, sees every row's box at rest (#1028); fails_when=a row hides its box on a touch screen; no_claim=the stage's window, which the phone's describe above reads
  test("shows every row's check box at rest on a touch screen (v1-dr-750)", async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'sticky-header')

    // Act
    const opacities = await page
      .locator('li[data-pack] > div:first-child')
      .evaluateAll((cells) =>
        cells.map((cell) => getComputedStyle(cell).opacity),
      )

    // Assert
    expect(opacities.length).toBeGreaterThan(3)
    expect(new Set(opacities)).toEqual(new Set(['1']))
  })
})

// A laptop and a phone, where the key's column is narrowest
for (const width of [1280, 390]) {
  // protects=the key's picture of the ticked header matches the live header's one line with Clear (slice-dr-2); fails_when=the sample wraps to two rows or leaves Clear out; no_claim=the live header's own height, which the phone describe reads
  test(`the sticky header's key draws its ticked header in one line of 58 px at most, its box and its three actions (Copy to…, Delete and Clear) as icons, at ${String(width)} px (slice-dr-2)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, 'sticky-header')
    const sample = page
      .locator('section[aria-labelledby="states-heading"] li')
      .filter({
        has: page.getByRole('heading', { name: 'Header while ticked' }),
      })
      .locator('[aria-hidden="true"] > div')

    // Act
    const parts = await sample.evaluate((row) =>
      [...row.children].map((part) => {
        const box = part.getBoundingClientRect()
        return {
          middle: Math.round(box.top + box.height / 2),
          isIcon: part.querySelector('svg') !== null,
        }
      }),
    )
    const height = await sample.evaluate(
      (row) => row.getBoundingClientRect().height,
    )

    // Assert
    expect(new Set(parts.map(({ middle }) => middle)).size).toBe(1)
    expect(parts.filter(({ isIcon }) => isIcon)).toHaveLength(4)
    expect(height).toBeLessThanOrEqual(58)
  })
}
