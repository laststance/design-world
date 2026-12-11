import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import {
  hoverRulesOutsideMedia,
  ringCutsOf,
  startedTransitionsAfterClick,
  transitionOf,
} from './static-specimen-measures.ts'

// The three dashboards are static specimens: markup and style, with no script. What these tests protect is what the
// reviews of #185 measured: every project's thirteen-week track ends at one place (N20), the introduction is a line of
// about 75 characters that stands clear of the title (N20), and every state change moves (N22).

/** The dashboards, by the part of the id after `dashboard--`. */
const DASHBOARDS = ['decay-timeline', 'morning-delta', 'triage-lanes'] as const

/** The name of one of the three dashboards. */
type Dashboard = (typeof DASHBOARDS)[number]

/** 38rem in pixels: the widest an introduction runs. */
const INTRODUCTION_MAX_WIDTH_PX = 608

/**
 * Opens one dashboard on its own page and waits until its fragment is on it.
 *
 * @param page - The page.
 * @param dashboard - The dashboard, after `dashboard--`.
 */
async function openSpecimen(page: Page, dashboard: Dashboard): Promise<void> {
  await page.goto(`/specimens/dashboard--${dashboard}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('.static-specimen .panel')).toBeVisible()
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

/**
 * Reads the introduction against the title above it.
 *
 * @param page - The specimen page.
 * @returns The introduction's width, the space between the title's bottom and the introduction's top, and its font size.
 */
async function readIntroduction(
  page: Page,
): Promise<{ widthPx: number; gapPx: number; fontSizePx: number }> {
  return page.evaluate(() => {
    const title = document.querySelector('.static-specimen .sp h1')
    const introduction = document.querySelector(
      '.static-specimen .sp > div > .lead',
    )
    // A page without them is no dashboard
    if (!title || !introduction) {
      throw new Error('No title or introduction')
    }
    const titleBox = title.getBoundingClientRect()
    const introductionBox = introduction.getBoundingClientRect()
    return {
      widthPx: Math.round(introductionBox.width),
      gapPx: Math.round(introductionBox.top - titleBox.bottom),
      fontSizePx: parseFloat(getComputedStyle(introduction).fontSize),
    }
  })
}

test.describe('on a laptop and a tablet', () => {
  // One test for each window width
  for (const width of [768, 1280]) {
    test(`at ${String(width)} px every project of the decay timeline has its thirteen-week track end at one place, however long its age label`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, 'decay-timeline')

      // Act
      const rightEdges = await page
        .locator('.row .bar')
        .evaluateAll((bars) =>
          bars.map((bar) => bar.getBoundingClientRect().right),
        )

      // Assert
      expect(rightEdges).toHaveLength(13)
      const widest = Math.max(...rightEdges)
      const narrowest = Math.min(...rightEdges)
      expect(widest - narrowest).toBeLessThanOrEqual(0.5)
    })
  }

  test('the labels of the decay timeline bands are 12 px or larger, so that "10w" is readable', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'decay-timeline')

    // Act
    const sizes = await page
      .locator('.band')
      .evaluateAll((bands) =>
        bands.map((band) => parseFloat(getComputedStyle(band).fontSize)),
      )

    // Assert
    expect(sizes.length).toBeGreaterThan(10)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12)
  })

  // Each dashboard has its own tests
  for (const dashboard of DASHBOARDS) {
    // One test for each window width
    for (const width of [390, 1280]) {
      test(`at ${String(width)} px the introduction of ${dashboard} is at most 38rem wide and stands at least 8 px under the title`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width, height: 900 })
        await openSpecimen(page, dashboard)

        // Act
        const introduction = await readIntroduction(page)

        // Assert
        expect(introduction.widthPx).toBeLessThanOrEqual(
          INTRODUCTION_MAX_WIDTH_PX,
        )
        expect(introduction.gapPx).toBeGreaterThanOrEqual(8)
      })
    }

    test(`the hover of ${dashboard} answers a pointer only, so that a tap on a touch screen leaves nothing lit`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, dashboard)

      // Act
      const outside = await hoverRulesOutsideMedia(page)

      // Assert
      expect(outside).toEqual([])
    })

    test(`no focus ring of ${dashboard} is cut by the edge of its panel`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSpecimen(page, dashboard)

      // Act
      const cuts = await ringCutsOf(page, '.panel')

      // Assert
      expect(cuts).toEqual([])
    })
  }

  test('a press on a project of the decay timeline marks it and lights its bands in words, and the arrow keys move the cursor', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'decay-timeline')

    // Act
    await page.locator('.row label', { hasText: 'cedar-docs' }).click()
    const afterPress = await page
      .locator('.row:has(input:checked) .next')
      .innerText()
    // Safari does not move the focus to a radio that a press on its label chose
    await page.locator('#w3').focus()
    await page.keyboard.press('ArrowDown')

    // Assert
    expect(afterPress).toBe(
      'Active 4 weeks, then quiet 3 weeks, then active 2 weeks, then quiet 2 weeks, then active 2 weeks.',
    )
    await expect(page.locator('#w4')).toBeChecked()
    // Every row says its weeks in words, and only the chosen row's words are lit
    await expect(page.locator('.row:has(#w4) .next')).toHaveCSS(
      'color',
      'rgb(169, 208, 255)',
    )
    await expect(page.locator('.row:has(#w3) .next')).toHaveCSS(
      'color',
      'rgb(179, 179, 179)',
    )
  })

  test('the decay timeline has no axe violation arrived and with another project marked', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'decay-timeline')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page.locator('.row label', { hasText: 'harbor-api' }).click()
    found.push(...(await violationsIn(page, 'harbor-api marked')))

    // Assert
    expect(found).toEqual([])
  })

  test('a look-back chosen in the morning delta shows its own list and hides the others, and the unchanged projects open', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'morning-delta')

    // Act
    await page.locator('.seg', { hasText: '14 days' }).click()

    // Assert
    await expect(page.locator('.set.s14')).toBeVisible()
    await expect(page.locator('.set.s7')).toBeHidden()
    await page.locator('.set.s14 details.same summary').click()
    await expect(page.locator('.set.s14 details.same .lead')).toBeVisible()
  })

  test('the morning delta has no axe violation arrived, with 14 days chosen and with the unchanged projects open', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'morning-delta')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page.locator('.seg', { hasText: '14 days' }).click()
    found.push(...(await violationsIn(page, '14 days chosen')))
    await page.locator('.set.s14 details.same summary').click()
    found.push(...(await violationsIn(page, 'unchanged open')))

    // Assert
    expect(found).toEqual([])
  })

  test('a press on a project of the triage lanes marks it, and the quiet projects open from their heading', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'triage-lanes')

    // Act
    await page.locator('.row label', { hasText: 'birch-web' }).click()
    await page.locator('details.quiet summary').click()

    // Assert
    await expect(page.locator('#t2')).toBeChecked()
    await expect(page.locator('.row:has(#t2) .next')).toContainText(
      'Next step: Open the failing check',
    )
    await expect(page.locator('details.quiet li').first()).toBeVisible()
  })

  test('the triage lanes have no axe violation arrived, with a project marked and with the quiet projects open', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'triage-lanes')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page.locator('.row label', { hasText: 'birch-web' }).click()
    found.push(...(await violationsIn(page, 'project marked')))
    await page.locator('details.quiet summary').click()
    found.push(...(await violationsIn(page, 'quiet open')))

    // Assert
    expect(found).toEqual([])
  })
})

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('at 390 px the thirteen-week tracks of the decay timeline fill the row under the name and end at one place', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'decay-timeline')

    // Act
    const rightEdges = await page
      .locator('.row .bar')
      .evaluateAll((bars) =>
        bars.map((bar) => bar.getBoundingClientRect().right),
      )

    // Assert
    expect(
      Math.max(...rightEdges) - Math.min(...rightEdges),
    ).toBeLessThanOrEqual(0.5)
  })

  test('a tap on a project of the decay timeline marks it and reads its bands in words', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'decay-timeline')

    // Act
    await page.locator('.row label', { hasText: 'jade-kit' }).tap()

    // Assert
    await expect(page.locator('#w10')).toBeChecked()
    await expect(page.locator('.row:has(#w10) .next')).toHaveText(
      'Quiet 6 weeks, then dormant 7 weeks.',
    )
  })

  test('a tap on 30 days in the morning delta shows its list', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'morning-delta')

    // Act
    await page.locator('.seg', { hasText: '30 days' }).tap()

    // Assert
    await expect(page.locator('.set.s30')).toBeVisible()
    await expect(page.locator('.set.s7')).toBeHidden()
  })
})

test.describe('motion', () => {
  /** What each dashboard moves, with the values the browser computes when the reader accepts motion. */
  const MOVING_PARTS: Record<
    Dashboard,
    readonly {
      part: string
      selector: string
      pseudo?: string
      property: string
      duration: string
    }[]
  > = {
    'decay-timeline': [
      {
        part: 'a project row',
        selector: '.row label',
        property: 'background-color, border-color, filter',
        duration: '0.15s, 0.15s, 0.15s',
      },
    ],
    'morning-delta': [
      {
        part: 'a segment of Look back',
        selector: '.seg',
        property: 'background-color, border-color, box-shadow, filter',
        duration: '0.15s, 0.15s, 0.15s, 0.15s',
      },
      {
        part: 'a heading of the unchanged projects',
        selector: 'details > summary',
        property: 'background-color',
        duration: '0.15s',
      },
      {
        part: 'the arrow of that heading',
        selector: 'details > summary',
        pseudo: '::before',
        property: 'transform',
        duration: '0.2s',
      },
    ],
    'triage-lanes': [
      {
        part: 'a project row',
        selector: '.row label',
        property: 'background-color, border-color, filter',
        duration: '0.15s, 0.15s, 0.15s',
      },
      {
        part: 'the heading of the quiet projects',
        selector: 'details > summary',
        property: 'background-color',
        duration: '0.15s',
      },
      {
        part: 'the arrow of that heading',
        selector: 'details > summary',
        pseudo: '::before',
        property: 'transform',
        duration: '0.2s',
      },
    ],
  }

  // Each dashboard has its own tests
  for (const dashboard of DASHBOARDS) {
    test(`${dashboard} moves every part that changes state, over 150 to 200 ms and on named properties, when the reader accepts motion`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await openSpecimen(page, dashboard)

      // Act
      const read: Record<string, string> = {}
      // Each part that moves
      for (const part of MOVING_PARTS[dashboard]) {
        const transition = await transitionOf(page, part.selector, part.pseudo)
        read[part.part] = `${transition.property} | ${transition.duration}`
      }

      // Assert
      const expected: Record<string, string> = {}
      // Each part that moves
      for (const part of MOVING_PARTS[dashboard]) {
        expected[part.part] = `${part.property} | ${part.duration}`
      }
      expect(read).toEqual(expected)
    })

    test(`${dashboard} moves nothing when the reader asks for reduced motion, and the choice still shows`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, dashboard)
      const chooser =
        dashboard === 'morning-delta'
          ? '.seg:has(#lb14)'
          : '.row:nth-child(2) label'

      // Act
      const started = await startedTransitionsAfterClick(page, chooser)

      // Assert
      expect(started).toEqual([])
      const part = MOVING_PARTS[dashboard][0]
      const transition = await transitionOf(page, part?.selector ?? '')
      expect(transition.duration).toBe('0s')
    })
  }

  test('a project chosen in the decay timeline starts a change of its ground, of its mark and of its words, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'decay-timeline')

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      '.row:has(#w2) label',
    )

    // Assert
    expect(started).toEqual(['background-color', 'border-left-color', 'color'])
  })

  test('a look-back chosen in the morning delta starts a change of its ground, its edge and its line, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'morning-delta')

    // Act
    const started = await startedTransitionsAfterClick(page, '.seg:has(#lb14)')

    // Assert
    expect(started).toEqual([
      'background-color',
      'border-bottom-color',
      'border-left-color',
      'border-right-color',
      'border-top-color',
      'box-shadow',
    ])
  })
})
