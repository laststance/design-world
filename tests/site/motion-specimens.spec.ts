import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import {
  holdThePageClock,
  pageHasAnswered,
  turnThePageClock,
} from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/**
 * Opens a specimen page and waits until its specimen runs: an action read before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 */
async function openSpecimen(page: Page, variantId: string): Promise<void> {
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the middle of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its box in the page's pixels.
 * @throws When the element has no box on the screen.
 */
async function boxOf(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no box to point at
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Presses Tab until the focus is on an element. Firefox counts a scroll container as a Tab stop of its own where
 * Chromium does not, so a test that wants one control cannot count its presses.
 *
 * @param page - The page that has the focus.
 * @param target - The element the focus has to reach.
 * @throws When the focus has not reached the element after eight presses.
 *
 * @example
 * ```ts
 * await tabTo(page, page.getByRole('button', { name: 'Start' }))
 * ```
 */
async function tabTo(page: Page, target: Locator): Promise<void> {
  // The first stops of the page may be a scroll container or a control before the target
  for (let press = 0; press < 8; press++) {
    await pressTab(page)
    // The target holds the focus once it is the page's active element
    if (
      await target.evaluate((element) => element === document.activeElement)
    ) {
      return
    }
  }
  throw new Error('Tab did not reach the element in eight presses.')
}

/** The total each figure of the count-up specimen counts up to, by the figure's id. */
const TOTALS = {
  seedlings: '1,248',
  volunteers: '38',
  rating: '4.8',
  seeds: '1,284,903',
}

test.describe('count-up, Statistics', () => {
  const PAGE = 'count-up--statistics'

  test('the figures count up from zero to their totals, keep the card at one width all the way, and a screen reader finds only the totals', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    // The count runs on the page's frames and its clock: the samples ride that clock, held once the first count is done,
    // so that they fall inside the replay's two seconds however slow the machine (#1109)
    await page.clock.install()
    await openSpecimen(page, PAGE)
    await expect(page.locator('[data-count-phase]')).toHaveAttribute(
      'data-count-phase',
      'done',
      { timeout: 5000 },
    )
    await holdThePageClock(page)
    const card = page.locator('[data-statistic="seeds"]')
    const digits = card.locator('[data-count-digits]')
    const widthAtRest = (await boxOf(card)).width

    // Act
    await page.getByRole('button', { name: 'Replay count' }).click()
    const widthsOnTheWay: number[] = []
    const seen: string[] = []
    // A sample of the count every 150 ms of the page's clock, while it runs
    for (let sample = 0; sample < 10; sample++) {
      seen.push((await digits.textContent()) ?? '')
      widthsOnTheWay.push((await boxOf(card)).width)
      await turnThePageClock(page, 150)
    }
    // The replay's two seconds run out on the page's clock
    await turnThePageClock(page, 600)

    // Assert
    expect(seen[0]).not.toBe(TOTALS.seeds)
    expect(seen.some((text) => text !== TOTALS.seeds && text !== '0')).toBe(
      true,
    )
    expect(widthsOnTheWay.every((width) => width === widthAtRest)).toBe(true)
    await expect(page.locator('[data-count-phase]')).toHaveAttribute(
      'data-count-phase',
      'done',
    )
    await expect(digits).toHaveText(TOTALS.seeds)
    await expect(card.locator('.sr-only')).toHaveText(TOTALS.seeds)
    await expect(card.locator('[data-count-digits]')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  test('every figure lands on its own total: whole numbers, a decimal and a number with commas', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)

    // Act
    await expect(page.locator('[data-count-phase]')).toHaveAttribute(
      'data-count-phase',
      'done',
      { timeout: 5000 },
    )

    // Assert
    for (const [id, total] of Object.entries(TOTALS)) {
      await expect(
        page.locator(`[data-statistic="${id}"] [data-count-digits]`),
      ).toHaveText(total)
    }
  })

  test('Replay count starts the count again from the keyboard', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    await expect(page.locator('[data-count-phase]')).toHaveAttribute(
      'data-count-phase',
      'done',
      { timeout: 5000 },
    )
    await page.getByRole('button', { name: 'Replay count' }).focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page.locator('[data-count-phase]')).toHaveAttribute(
      'data-count-phase',
      'counting',
    )
    await expect(page.locator('[data-count-phase]')).toHaveAttribute(
      'data-count-phase',
      'done',
      { timeout: 5000 },
    )
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap on Replay count starts the count again', async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await openSpecimen(page, PAGE)
      await expect(page.locator('[data-count-phase]')).toHaveAttribute(
        'data-count-phase',
        'done',
        { timeout: 5000 },
      )

      // Act
      await page.getByRole('button', { name: 'Replay count' }).tap()

      // Assert
      await expect(page.locator('[data-count-phase]')).toHaveAttribute(
        'data-count-phase',
        'counting',
      )
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the totals are there at once and Replay count changes nothing', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await openSpecimen(page, PAGE)
      const digits = page.locator(
        '[data-statistic="seeds"] [data-count-digits]',
      )
      const seenBefore = await digits.textContent()

      // Act
      await page.getByRole('button', { name: 'Replay count' }).click()
      await page.waitForTimeout(150)
      const seenAfter = await digits.textContent()

      // Assert
      expect(seenBefore).toBe(TOTALS.seeds)
      expect(seenAfter).toBe(TOTALS.seeds)
      await expect(page.locator('[data-count-phase]')).toHaveAttribute(
        'data-count-phase',
        'done',
      )
    })
  })
})

test.describe('flip-clock, Timer', () => {
  const PAGE = 'flip-clock--timer'
  const FLAPS = '[role="timer"] [data-card] > span.z-10'

  test('Start runs the clock down a second at a time, and a card whose digit changes folds and is at rest again afterwards', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    // The tick and the fold are timers of the page: held from the start, the clock is turned to each moment read (#1109)
    await page.clock.install()
    await openSpecimen(page, PAGE)
    await holdThePageClock(page)
    await expect(page.locator('[role="timer"] .sr-only')).toHaveText(
      '3 minutes',
    )
    await expect(page.locator(FLAPS)).toHaveCount(0)

    // Act
    await page.getByRole('button', { name: 'Start' }).click()
    // The first tick comes a second after Start, and the fold of the card whose digit changes begins with it
    await turnThePageClock(page, 1000)

    // Assert
    await expect(page.locator('[role="timer"] .sr-only')).toHaveText(
      '2 minutes 59 seconds',
    )
    // The fold stands on the held clock until the clock is turned past its 600 ms
    await expect(page.locator(FLAPS)).not.toHaveCount(0)
    // The clock ticks every 1000 ms and a fold lasts 600 ms, so the cards are at rest for the last 400 ms of each second
    await turnThePageClock(page, 700)
    await expect(page.locator(FLAPS)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  })

  test('Pause from the keyboard stops the clock where it is and says where, and Start carries on', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    // The clock ticks on an interval of the page: held, it stands at the tick the press must land in however slow the
    // machine between the read and the press (#1109)
    await page.clock.install()
    await openSpecimen(page, PAGE)
    await holdThePageClock(page)
    await page.getByRole('button', { name: 'Start' }).click()
    await turnThePageClock(page, 1000)
    await expect(page.locator('[role="timer"] .sr-only')).toHaveText(
      '2 minutes 59 seconds',
    )
    await page.getByRole('button', { name: 'Pause' }).focus()

    // Act
    await page.keyboard.press('Space')

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      'Paused at 2 minutes 59 seconds.',
    )
    // A second and more of the page's clock passes, and a paused clock stays where it stopped
    await turnThePageClock(page, 1300)
    await expect(page.locator('[role="timer"] .sr-only')).toHaveText(
      '2 minutes 59 seconds',
    )
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible()
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('taps add a minute and put the clock back to three minutes', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await openSpecimen(page, PAGE)

      // Act
      await page.getByRole('button', { name: '+1 minute' }).tap()
      const afterAdd = await page
        .locator('[role="timer"] .sr-only')
        .textContent()
      await page.getByRole('button', { name: 'Reset' }).tap()

      // Assert
      expect(afterAdd).toBe('4 minutes')
      await expect(page.locator('[role="timer"] .sr-only')).toHaveText(
        '3 minutes',
      )
      await expect(page.getByRole('status')).toHaveText(
        'Timer reset to 3 minutes.',
      )
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    // protects=under reduced motion a new digit replaces the old at once and no flap shows at any sample; fails_when=a
    // flap shows, or the timer's words disagree with its tick; no_claim=the flap's motion when motion is welcome
    test('each new digit replaces the old one at once, with no flap at any moment', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      // The timer ticks on an interval of the page: the samples ride the page's clock, held from the start, so that the
      // words are read at one tick however slow the machine (a loaded Mac's samples outlasted two seconds, #1109)
      await page.clock.install()
      await openSpecimen(page, PAGE)
      await holdThePageClock(page)
      const flapCounts: number[] = []

      // Act
      await page.getByRole('button', { name: 'Start' }).click()
      // A sample every 100 ms of the page's clock across the first tick and the fold that would follow it
      for (let sample = 0; sample < 16; sample++) {
        flapCounts.push(await page.locator(FLAPS).count())
        await turnThePageClock(page, 100)
      }

      // Assert
      await expect(page.locator('[role="timer"] .sr-only')).toHaveText(
        '2 minutes 59 seconds',
      )
      expect(flapCounts.every((count) => count === 0)).toBe(true)
    })
  })
})

test.describe('cursor-spotlight, Card grid', () => {
  const PAGE = 'cursor-spotlight--card-grid'
  const CARD = '[data-live-cards] [data-spotlight-card="seed-swaps"]'

  test('the light stands under a mouse inside a card and goes out when the mouse leaves', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const card = page.locator(CARD)
    const box = await boxOf(card)

    // Act
    await page.mouse.move(box.x + 60, box.y + 50)
    await page.mouse.move(box.x + 80, box.y + 40)

    // Assert
    await expect(card).toHaveAttribute('data-pointer', '')
    expect(
      await card.evaluate((frame) => frame.style.getPropertyValue('--x')),
    ).toBe('80px')
    expect(
      await card.evaluate((frame) => frame.style.getPropertyValue('--y')),
    ).toBe('40px')
    await page.mouse.move(2, 2)
    await expect(card).not.toHaveAttribute('data-pointer', '')
  })

  test('at the left edge of a card the light sits on the edge, so that the border lights on that side', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const card = page.locator(CARD)
    const box = await boxOf(card)

    // Act
    await page.mouse.move(box.x + 1, box.y + 60)
    await page.mouse.move(box.x + 1, box.y + 62)
    // The read waits for the page's answer to the move: the light's place on the card (#1081)
    await pageHasAnswered(page)

    // Assert
    expect(
      await card.evaluate((frame) => frame.style.getPropertyValue('--x')),
    ).toBe('1px')
  })

  test('the keyboard reaches each card, draws an outline round the whole card and opens it with Enter', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)

    // Act
    await tabTo(page, page.locator(`${CARD} button`))
    const frameOutline = await page.locator(CARD).evaluate((frame) => {
      const style = getComputedStyle(frame)
      return `${style.outlineStyle} ${style.outlineWidth}`
    })
    await page.keyboard.press('Enter')

    // Assert
    expect(frameOutline).toBe('solid 2px')
    await expect(page.getByRole('status')).toHaveText('Opened Seed swaps.')
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap opens the card and lights nothing, because a finger has no hover', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await openSpecimen(page, PAGE)
      const card = page.locator(CARD)

      // Act
      await card.getByRole('button', { name: 'Open seed swaps' }).tap()

      // Assert
      await expect(page.getByRole('status')).toHaveText('Opened Seed swaps.')
      await expect(card).not.toHaveAttribute('data-pointer', '')
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the light stays at the middle of the top edge and does not follow the mouse', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await openSpecimen(page, PAGE)
      const card = page.locator(CARD)
      const box = await boxOf(card)

      // Act
      await page.mouse.move(box.x + 30, box.y + 30)
      await page.mouse.move(box.x + 100, box.y + 100)

      // Assert
      await expect(card).toHaveAttribute('data-pointer', '')
      expect(
        await card.evaluate((frame) => frame.style.getPropertyValue('--y')),
      ).toBe('0px')
      expect(
        Number.parseFloat(
          await card.evaluate((frame) => frame.style.getPropertyValue('--x')),
        ),
      ).toBeCloseTo(box.width / 2, 0)
    })
  })
})

test.describe('stacking-cards, Deck', () => {
  const PAGE = 'stacking-cards--deck'
  const READOUT = '[data-stack-readout]'

  test('scrolling in the box sticks each card in turn and covers the one before it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const scroller = page.getByRole('region', {
      name: /Cards of a seed-saving/,
    })
    await expect(page.locator(READOUT)).toHaveText('Card 1 of 4 is on top.')

    // Act
    // The scroll is made by the box's own call: an iPhone and an iPad have no mouse wheel (mobile WebKit takes none)
    await scroller.evaluate((element) => {
      element.scrollBy({ top: 450, behavior: 'instant' })
    })

    // Assert
    await expect(page.locator(READOUT)).toHaveText('Card 2 of 4 is on top.')
    await expect(page.locator('[data-stack-card="gather"]')).toHaveAttribute(
      'data-card-status',
      'covered',
    )
    await expect(page.locator('[data-stack-card="sort"]')).toHaveAttribute(
      'data-card-status',
      'stuck',
    )
    await expect(page.locator('[data-stack-card="swap"]')).toHaveAttribute(
      'data-card-status',
      'arriving',
    )
    await scroller.evaluate((element) => {
      element.scrollBy({ top: 500, behavior: 'instant' })
    })
    await expect(page.locator(READOUT)).toHaveText('Card 4 of 4 is on top.')
  })

  test('each covered card keeps its title strip in view, one step lower than the one before', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const scroller = page.getByRole('region', {
      name: /Cards of a seed-saving/,
    })

    // Act
    await scroller.evaluate((element) => {
      element.scrollTo({ top: element.scrollHeight, behavior: 'instant' })
    })
    await expect(page.locator(READOUT)).toHaveText('Card 4 of 4 is on top.')
    const tops = await page
      .locator('[data-stack-card]')
      .evaluateAll((cards) =>
        cards.map((card) => Math.round(card.getBoundingClientRect().top)),
      )
    const base = Math.round(
      (await scroller.evaluate(
        (element) => element.getBoundingClientRect().top,
      )) + 1,
    )

    // Assert
    expect(tops.map((top) => top - base)).toEqual([12, 52, 92, 132])
  })

  test('the keyboard reaches the box with Tab, shows an outline round it, and scrolls it with End and Home', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const scroller = page.getByRole('region', {
      name: /Cards of a seed-saving/,
    })

    // Act
    await tabTo(page, scroller)
    await page.keyboard.press('End')

    // Assert
    await expect(scroller).toBeFocused()
    expect(
      await scroller.evaluate(
        (element) => getComputedStyle(element).outlineStyle,
      ),
    ).toBe('solid')
    await expect(page.locator(READOUT)).toHaveText('Card 4 of 4 is on top.')
    await page.keyboard.press('Home')
    await expect(page.locator(READOUT)).toHaveText('Card 1 of 4 is on top.')
  })

  test('Back to the first card scrolls the box back to its start', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const scroller = page.getByRole('region', {
      name: /Cards of a seed-saving/,
    })
    await scroller.evaluate((element) => {
      element.scrollTo({ top: 700, behavior: 'instant' })
    })
    await expect(page.locator(READOUT)).toHaveText('Card 3 of 4 is on top.')

    // Act
    await page.getByRole('button', { name: 'Back to the first card' }).click()

    // Assert
    await expect
      .poll(async () => scroller.evaluate((element) => element.scrollTop), {
        timeout: 3000,
      })
      .toBe(0)
    await expect(page.locator(READOUT)).toHaveText('Card 1 of 4 is on top.')
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap on Back to the first card takes the box back to its start', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await openSpecimen(page, PAGE)
      const scroller = page.getByRole('region', {
        name: /Cards of a seed-saving/,
      })
      await scroller.evaluate((element) => {
        element.scrollTo({ top: 700, behavior: 'instant' })
      })
      await expect(page.locator(READOUT)).toHaveText('Card 3 of 4 is on top.')

      // Act
      await page.getByRole('button', { name: 'Back to the first card' }).tap()

      // Assert
      await expect
        .poll(async () => scroller.evaluate((element) => element.scrollTop), {
          timeout: 3000,
        })
        .toBe(0)
      await expect(page.locator(READOUT)).toHaveText('Card 1 of 4 is on top.')
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('Back to the first card jumps to the start at once instead of scrolling', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await openSpecimen(page, PAGE)
      const scroller = page.getByRole('region', {
        name: /Cards of a seed-saving/,
      })
      await scroller.evaluate((element) => {
        element.scrollTo({ top: 700, behavior: 'instant' })
      })
      await expect(page.locator(READOUT)).toHaveText('Card 3 of 4 is on top.')

      // Act
      await page.getByRole('button', { name: 'Back to the first card' }).click()
      const scrollTopAtOnce = await scroller.evaluate(
        (element) => element.scrollTop,
      )

      // Assert
      expect(scrollTopAtOnce).toBe(0)
    })
  })
})

test.describe('back-to-top, Article', () => {
  const PAGE = 'back-to-top--article'
  const BUTTON = '[data-back-to-top-button]'

  test('the button is not on the page at the top, appears after one screen of scrolling, and a mouse press returns to the start with focus on the title', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const scroller = page.getByRole('region', { name: 'Article, scrollable' })
    await expect(page.locator(BUTTON)).toHaveCount(0)

    // Act
    // The scroll is made by the box's own call: an iPhone and an iPad have no mouse wheel (mobile WebKit takes none)
    await scroller.evaluate((element) => {
      element.scrollBy({ top: 300, behavior: 'instant' })
    })
    await page.waitForTimeout(200)
    const countBeforeOneScreen = await page.locator(BUTTON).count()
    await scroller.evaluate((element) => {
      element.scrollBy({ top: 400, behavior: 'instant' })
    })
    await expect(
      page.getByRole('button', { name: 'Back to top' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Back to top' }).click()

    // Assert
    expect(countBeforeOneScreen).toBe(0)
    await expect
      .poll(async () => scroller.evaluate((element) => element.scrollTop), {
        timeout: 3000,
      })
      .toBe(0)
    await expect(
      page.getByRole('heading', { name: 'A year of keeping a meadow' }),
    ).toBeFocused()
    await expect(page.locator(BUTTON)).toHaveCount(0)
  })

  test('the keyboard scrolls the box with End, then Tab lands on the button only once it is shown, and Enter returns to the start', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)
    const scroller = page.getByRole('region', { name: 'Article, scrollable' })

    // Act
    await tabTo(page, scroller)
    await expect(scroller).toBeFocused()
    // End takes the box to the end of the article, past the one screen the button waits for
    await page.keyboard.press('End')
    await expect(page.locator(BUTTON)).toHaveCount(1)
    await pressTab(page)
    await expect(
      page.getByRole('button', { name: 'Back to top' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')

    // Assert
    await expect(
      page.getByRole('heading', { name: 'A year of keeping a meadow' }),
    ).toBeFocused()
    await expect
      .poll(async () => scroller.evaluate((element) => element.scrollTop), {
        timeout: 3000,
      })
      .toBe(0)
  })

  test('Tab from the top of the article does not stop on a hidden button', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, PAGE)

    // Act
    await tabTo(page, page.getByRole('region', { name: 'Article, scrollable' }))
    await pressTab(page)
    const focusedTag = await page.evaluate(
      () => document.activeElement?.tagName,
    )

    // Assert
    expect(focusedTag).not.toBe('BUTTON')
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    test('a tap on the button returns to the start of the article', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 390, height: 844 })
      await openSpecimen(page, PAGE)
      const scroller = page.getByRole('region', { name: 'Article, scrollable' })
      await scroller.evaluate((element) => {
        element.scrollTo({ top: 900, behavior: 'instant' })
      })
      await expect(page.locator(BUTTON)).toHaveCount(1)
      const size = await boxOf(page.locator(BUTTON))

      // Act
      await page.getByRole('button', { name: 'Back to top' }).tap()

      // Assert
      expect(size.width).toBeGreaterThanOrEqual(44)
      expect(size.height).toBeGreaterThanOrEqual(44)
      await expect
        .poll(async () => scroller.evaluate((element) => element.scrollTop), {
          timeout: 3000,
        })
        .toBe(0)
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the jump to the start is instant: the box is at its top the moment the button is pressed', async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await openSpecimen(page, PAGE)
      const scroller = page.getByRole('region', { name: 'Article, scrollable' })
      await scroller.evaluate((element) => {
        element.scrollTo({ top: 900, behavior: 'instant' })
      })
      await expect(page.locator(BUTTON)).toHaveCount(1)

      // Act
      await page.getByRole('button', { name: 'Back to top' }).click()
      const scrollTopAtOnce = await scroller.evaluate(
        (element) => element.scrollTop,
      )

      // Assert
      expect(scrollTopAtOnce).toBe(0)
    })
  })
})
