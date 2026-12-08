import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { axeResultsOf } from './axe-results.ts'
import {
  hoverRulesOutsideMedia,
  opacityFramesAfterClick,
  ringCutsOf,
  startedTransitionsAfterClick,
  transitionOf,
} from './static-specimen-measures.ts'

// The five settings specimens are static: markup and style, with no script. Each tells the same settings window in
// another structure, so one table names them and each test below walks it. What the tests protect is what the reviews of
// #185 measured: the windows fill their cards (N11), the tabs keep four whole tabs and a cue where they are cut (N9),
// a heading that is pressed stays under the pointer (N10) and every state change moves (N22).

/** The variants, by the part of the id after `settings--`. */
const VARIANTS = [
  'disclosure',
  'list-and-detail',
  'section-menu',
  'sticky-headings',
  'tabs',
] as const

/** The name of one of the five variants. */
type Variant = (typeof VARIANTS)[number]

/**
 * Opens one settings specimen on its own page and waits until its fragment is on it.
 *
 * @param page - The page.
 * @param variant - The variant, after `settings--`.
 */
async function openSpecimen(page: Page, variant: Variant): Promise<void> {
  await page.goto(`/specimens/settings--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('.static-specimen .win').first()).toBeVisible()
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
 * Reads how much of the Rest window's card the window covers.
 *
 * @param page - The specimen page.
 * @returns The window's width over the width inside the card's padding, from 0 to 1.
 */
async function restWindowShareOfItsCard(page: Page): Promise<number> {
  return page.evaluate(() => {
    const card = document.querySelector('.cell.wide')
    const window = card?.querySelector('.win')
    // A page without the Rest card is no settings specimen
    if (!card || !window) {
      throw new Error('The Rest card has no window')
    }
    const style = getComputedStyle(card)
    const inner =
      card.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight)
    return window.getBoundingClientRect().width / inner
  })
}

/**
 * Counts the lines that each word of the window's title bars takes, for the bars that are on the screen.
 *
 * @param page - The specimen page.
 * @returns For every text node of a title bar (`.wh`) that is drawn, how many lines it takes: one for a word that is whole.
 */
async function linesOfTitleBarWords(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const counts: number[] = []
    // Each title bar of the Rest window
    for (const bar of document.querySelectorAll('.cell.wide .wh')) {
      const walker = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT)
      // Each text node of the bar, in the order of the page
      for (
        let node = walker.nextNode();
        node !== null;
        node = walker.nextNode()
      ) {
        const range = document.createRange()
        range.selectNodeContents(node)
        const lines = new Set(
          Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
        )
        // A bar that is not drawn (the detail screen before a section is chosen) has no box to count
        if (lines.size > 0 && (node.textContent ?? '').trim() !== '') {
          counts.push(lines.size)
        }
      }
    }
    return counts
  })
}

/**
 * Reads the four tabs of a row against the row's edges.
 *
 * @param page - The specimen page.
 * @param card - The selector of the card whose row to read.
 * @returns The row's scroll width and client width, and for each tab its name and how much of it lies inside the row.
 */
async function readTabRow(
  page: Page,
  card: string,
): Promise<{
  scrollWidth: number
  clientWidth: number
  tabs: { name: string; shownPx: number; widthPx: number }[]
}> {
  return page.evaluate((cardSelector) => {
    const row = document.querySelector(`${cardSelector} .tabrow`)
    // A card without a tab row is no tabs specimen
    if (!row) {
      throw new Error('No tab row')
    }
    const rowBox = row.getBoundingClientRect()
    return {
      scrollWidth: row.scrollWidth,
      clientWidth: row.clientWidth,
      tabs: Array.from(row.querySelectorAll('.tb'), (tab) => {
        const box = tab.getBoundingClientRect()
        const shownPx = Math.max(
          0,
          Math.min(box.right, rowBox.right) - Math.max(box.left, rowBox.left),
        )
        return {
          name: (tab.textContent ?? '').trim(),
          shownPx: Math.round(shownPx),
          widthPx: Math.round(box.width),
        }
      }),
    }
  }, card)
}

test.describe('on a laptop and a tablet', () => {
  // One test for each window width
  for (const width of [768, 1280]) {
    test(`at ${String(width)} px the Rest window of the tabs specimen holds four whole tabs, so that no tab is cut before the reader does anything`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, 'tabs')

      // Act
      const row = await readTabRow(page, '.cell.wide')

      // Assert
      expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)
      expect(row.tabs.map((tab) => tab.name)).toEqual([
        'Application',
        'Writing',
        'Appearance',
        'Shortcuts',
      ])
      expect(row.tabs.every((tab) => tab.shownPx === tab.widthPx)).toBe(true)
    })
  }

  // Each variant has its own tests
  for (const variant of VARIANTS) {
    test(`at 1280 px the Rest window of ${variant} covers at least 90 percent of its card, so that half the card is not left empty`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSpecimen(page, variant)

      // Act
      const share = await restWindowShareOfItsCard(page)

      // Assert
      expect(share).toBeGreaterThanOrEqual(0.9)
    })

    test(`at 1280 px no focus ring of the Rest window of ${variant} is cut by the window's edge`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSpecimen(page, variant)

      // Act
      const cuts = await ringCutsOf(page, '.cell.wide')

      // Assert
      expect(cuts).toEqual([])
    })

    test(`the hover of ${variant} answers a pointer only, so that a tap on a touch screen leaves nothing lit`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const outside = await hoverRulesOutsideMedia(page)

      // Assert
      expect(outside).toEqual([])
    })
  }

  test('the disclosure specimen has no axe violation arrived, with a section opened, with a section closed and with a switch toggled', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'disclosure')
    const found: string[] = []
    const headings = page.locator('.cell.wide .dsum')

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await headings.nth(1).click()
    await expect(page.locator('.cell.wide .dsec').nth(1)).toHaveAttribute(
      'open',
      '',
    )
    found.push(...(await violationsIn(page, 'Writing opened')))
    await headings.nth(0).click()
    await expect(page.locator('.cell.wide .dsec').nth(0)).not.toHaveAttribute(
      'open',
      '',
    )
    found.push(...(await violationsIn(page, 'Application closed')))
    await page
      .locator('.cell.wide .dsec')
      .nth(1)
      .getByRole('switch', { name: 'Roomy lines' })
      .click()
    found.push(...(await violationsIn(page, 'switch toggled')))

    // Assert
    expect(found).toEqual([])
  })

  test('the tabs specimen has no axe violation arrived, with a tab chosen and with a switch toggled', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'tabs')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page
      .locator('.cell.wide')
      .getByRole('radio', { name: 'Writing' })
      .check({ force: true })
    found.push(...(await violationsIn(page, 'Writing chosen')))
    await page
      .locator('.cell.wide')
      .getByRole('switch', { name: 'Roomy lines' })
      .click()
    found.push(...(await violationsIn(page, 'switch toggled')))

    // Assert
    expect(found).toEqual([])
  })

  test('the list and detail specimen has no axe violation arrived, with a detail screen open and with a switch toggled', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'list-and-detail')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page.locator('.cell.wide .nav').first().click()
    await expect(page.locator('.cell.wide .detail-head')).toBeVisible()
    found.push(...(await violationsIn(page, 'detail open')))
    await page
      .locator('.cell.wide')
      .getByRole('switch', { name: 'Open at login' })
      .click()
    found.push(...(await violationsIn(page, 'switch toggled')))

    // Assert
    expect(found).toEqual([])
  })

  test('the section menu specimen has no axe violation arrived, with a section chosen and with a switch toggled', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'section-menu')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page
      .locator('.cell.wide')
      .getByRole('combobox', { name: 'Section' })
      .selectOption('writing')
    found.push(...(await violationsIn(page, 'Writing chosen')))
    await page
      .locator('.cell.wide')
      .getByRole('switch', { name: 'Roomy lines' })
      .click()
    found.push(...(await violationsIn(page, 'switch toggled')))

    // Assert
    expect(found).toEqual([])
  })

  test('the sticky headings specimen has no axe violation arrived and with a switch toggled', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'sticky-headings')
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    await page
      .locator('.cell.wide')
      .getByRole('switch', { name: 'Open at login' })
      .click()
    found.push(...(await violationsIn(page, 'switch toggled')))

    // Assert
    expect(found).toEqual([])
  })

  // One test for each window width
  for (const width of [768, 1280]) {
    test(`at ${String(width)} px a heading pressed below the open section stays where it was, and the open section stays open`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openSpecimen(page, 'disclosure')
      const heading = page.locator('.cell.wide .dsum').nth(1)
      await heading.scrollIntoViewIfNeeded()
      const before = await heading.boundingBox()

      // Act
      await heading.click()
      await expect(page.locator('.cell.wide .dsec').nth(1)).toHaveAttribute(
        'open',
        '',
      )
      const after = await heading.boundingBox()

      // Assert
      expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(
        1,
      )
      await expect(page.locator('.cell.wide .dsec').nth(0)).toHaveAttribute(
        'open',
        '',
      )
    })
  }

  test('a heading reached by the keyboard and opened with Enter stays where it was on the page, with the sections above it open', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'disclosure')
    await page.locator('.cell.wide .dsum').nth(1).click()
    await expect(page.locator('.cell.wide .dsec').nth(1)).toHaveAttribute(
      'open',
      '',
    )
    // Wait for the opened section's ::details-content transition to finish before reading the heading below it
    await waitForArrivalToEnd(page)
    const heading = page.locator('.cell.wide .dsum').nth(2)
    // Where the heading stands on the page, which the browser's own scroll to a focused control does not change
    const topOnPage = async (): Promise<number> =>
      heading.evaluate(
        (element) => element.getBoundingClientRect().top + window.scrollY,
      )
    await heading.focus()
    const before = await topOnPage()

    // Act
    await page.keyboard.press('Enter')
    await expect(page.locator('.cell.wide .dsec').nth(2)).toHaveAttribute(
      'open',
      '',
    )
    const after = await topOnPage()

    // Assert
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1)
  })

  test('the tabs of the Rest window are reached with the arrow keys, and the tab that is chosen shows whole in the row', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'tabs')
    await page
      .locator('.cell.wide')
      .getByRole('radio', { name: 'Application' })
      .focus()

    // Act
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')

    // Assert
    await expect(
      page.locator('.cell.wide').getByRole('radio', { name: 'Appearance' }),
    ).toBeChecked()
    await expect(
      page.locator('.cell.wide .pane.p-appearance .ph'),
    ).toBeVisible()
  })

  test('a press on a row of the list opens its detail screen with a back button, and the list goes', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, 'list-and-detail')

    // Act
    await page.locator('.cell.wide .nav').nth(1).click()

    // Assert
    await expect(page.locator('.cell.wide .detail-head')).toBeVisible()
    await expect(page.locator('.cell.wide .pane.p-writing')).toBeVisible()
    await expect(page.locator('.cell.wide .list')).toBeHidden()
  })
})

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('at 390 px the tab row cuts its fourth tab on purpose: a part of it shows, the edge fades, and the Too many tabs card cuts another tab', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'tabs')

    // Act
    const rest = await readTabRow(page, '.cell.wide')
    const tooMany = await readTabRow(page, '.grid > .cell:nth-child(2)')
    const fade = await page
      .locator('.cell.wide .tabrow')
      .evaluate((row) => getComputedStyle(row).maskImage)

    // Assert
    expect(rest.scrollWidth).toBeGreaterThan(rest.clientWidth)
    expect(fade).toContain('linear-gradient')
    const shortcuts = rest.tabs.find((tab) => tab.name === 'Shortcuts')
    expect(shortcuts?.shownPx).toBeGreaterThanOrEqual(12)
    expect(shortcuts?.shownPx).toBeLessThan((shortcuts?.widthPx ?? 0) - 12)
    const cutInTooMany = tooMany.tabs.find(
      (tab) => tab.shownPx > 0 && tab.shownPx < tab.widthPx,
    )
    expect(cutInTooMany?.name).toBe('Appearance')
  })

  test('on a phone the tab row scrolls to the fourth tab by a swipe of the keyboard, and the tab chosen there opens its section', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'tabs')
    await page
      .locator('.cell.wide')
      .getByRole('radio', { name: 'Application' })
      .focus()

    // Act
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    const row = await readTabRow(page, '.cell.wide')

    // Assert
    await expect(
      page.locator('.cell.wide').getByRole('radio', { name: 'Shortcuts' }),
    ).toBeChecked()
    await expect(page.locator('.cell.wide .pane.p-shortcuts .ph')).toBeVisible()
    const shortcuts = row.tabs.find((tab) => tab.name === 'Shortcuts')
    expect(shortcuts?.shownPx).toBe(shortcuts?.widthPx)
  })

  test('a tap on a tab of the phone window opens its section', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'tabs')

    // Act
    await page.locator('.cell.wide .tb', { hasText: 'Writing' }).tap()

    // Assert
    await expect(page.locator('.cell.wide .pane.p-writing .ph')).toBeVisible()
  })

  test('at 390 px a heading tapped below the open section stays where it was', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'disclosure')
    const heading = page.locator('.cell.wide .dsum').nth(1)
    await heading.scrollIntoViewIfNeeded()
    const before = await heading.boundingBox()

    // Act
    await heading.tap()
    await expect(page.locator('.cell.wide .dsec').nth(1)).toHaveAttribute(
      'open',
      '',
    )
    const after = await heading.boundingBox()

    // Assert
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1)
    await expect(page.locator('.cell.wide .dsec').nth(0)).toHaveAttribute(
      'open',
      '',
    )
  })

  test('on a phone a switch is turned on by a tap and the window holds', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'tabs')
    const roomy = page
      .locator('.cell.wide .pane.p-application')
      .getByRole('switch', { name: 'Open at login' })

    // Act
    await roomy.tap()

    // Assert
    await expect(roomy).toBeChecked()
  })
})

test.describe("in the stage's window on a phone, 342 px wide", () => {
  test.use({
    viewport: { width: 342, height: 576 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  // Each variant has its own tests
  for (const variant of VARIANTS) {
    test(`in the 342 px window of the stage no word of the title bar of ${variant} breaks inside`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const lines = await linesOfTitleBarWords(page)

      // Assert
      expect(lines.length).toBeGreaterThan(0)
      expect(lines.every((count) => count === 1)).toBe(true)
    })

    test(`in the 342 px window of the stage no focus ring of the Rest window of ${variant} is cut by the window's edge`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, variant)

      // Act
      const cuts = await ringCutsOf(page, '.cell.wide')

      // Assert
      expect(cuts).toEqual([])
    })
  }
})

test.describe('motion', () => {
  // The switch's track, its knob, a segment, a button and a row of a window: every state change of them moves
  const SHARED_TRANSITIONS = [
    {
      part: 'the track of a switch',
      selector: '.cell.wide .swt',
      pseudo: undefined,
      property: 'background-color, border-color, box-shadow',
      duration: '0.15s, 0.15s, 0.15s',
    },
    {
      part: 'the knob of a switch',
      selector: '.cell.wide .swt',
      pseudo: '::before',
      property: 'transform, background-color',
      duration: '0.2s, 0.15s',
    },
    {
      part: 'a segment',
      selector: '.cell.wide .seg',
      pseudo: undefined,
      property: 'background-color, border-color, box-shadow',
      duration: '0.15s, 0.15s, 0.15s',
    },
    {
      part: 'a button',
      selector: '.cell.wide .btn',
      pseudo: undefined,
      property: 'background-color, border-color',
      duration: '0.15s, 0.15s',
    },
    {
      part: 'a row',
      selector: '.cell.wide label.row',
      pseudo: undefined,
      property: 'background-color',
      duration: '0.15s',
    },
  ] as const

  /** What each variant moves besides the shared parts. */
  const OWN_TRANSITIONS: Record<
    Variant,
    readonly {
      part: string
      selector: string
      property: string
      duration: string
    }[]
  > = {
    disclosure: [
      {
        part: 'a heading',
        selector: '.cell.wide .dsum',
        property: 'background-color',
        duration: '0.15s',
      },
      {
        part: 'the arrow of a heading',
        selector: '.cell.wide .dsum .chev',
        property: 'transform',
        duration: '0.2s',
      },
    ],
    'list-and-detail': [
      {
        part: 'a row of the list',
        selector: '.cell.wide .nav',
        property: 'background-color',
        duration: '0.15s',
      },
    ],
    'section-menu': [],
    // The segments of this page are labels that draw a choice: they ease a filter too (the hover and press of a lit one)
    'sticky-headings': [
      {
        part: 'a segment',
        selector: '.cell.wide .seg',
        property: 'background-color, border-color, box-shadow, filter',
        duration: '0.15s, 0.15s, 0.15s, 0.15s',
      },
    ],
    tabs: [
      {
        part: 'a tab',
        selector: '.cell.wide .tb',
        property: 'background-color, color, border-bottom-color, filter',
        duration: '0.15s, 0.15s, 0.15s, 0.15s',
      },
    ],
  }

  // Each variant has its own tests
  for (const variant of VARIANTS) {
    test(`${variant} moves every part that changes state, over 150 to 200 ms and on named properties, when the reader accepts motion`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await openSpecimen(page, variant)

      // Act
      const read: Record<string, string> = {}
      // Each part that moves
      for (const part of SHARED_TRANSITIONS) {
        const transition = await transitionOf(page, part.selector, part.pseudo)
        read[part.part] = `${transition.property} | ${transition.duration}`
      }
      // Each part that moves
      for (const part of OWN_TRANSITIONS[variant]) {
        const transition = await transitionOf(page, part.selector)
        read[part.part] = `${transition.property} | ${transition.duration}`
      }

      // Assert
      const expected: Record<string, string> = {}
      // Each part that moves
      for (const part of SHARED_TRANSITIONS) {
        expected[part.part] = `${part.property} | ${part.duration}`
      }
      // Each part that moves
      for (const part of OWN_TRANSITIONS[variant]) {
        expected[part.part] = `${part.property} | ${part.duration}`
      }
      expect(read).toEqual(expected)
    })

    test(`${variant} moves nothing when the reader asks for reduced motion, and the state still shows`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, variant)
      const press = page.locator('[aria-label="Press, live"] .swt')

      // Act
      const started = await startedTransitionsAfterClick(
        page,
        '[aria-label="Press, live"] .swt',
      )

      // Assert
      expect(started).toEqual([])
      await expect(press).toBeChecked()
      const track = await transitionOf(page, '.cell.wide .swt')
      expect(track.duration).toBe('0s')
    })

    test(`a press on a switch of ${variant} starts the transitions of its track and its knob, when the reader accepts motion`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await openSpecimen(page, variant)

      // Act
      const started = await startedTransitionsAfterClick(
        page,
        '[aria-label="Press, live"] .swt',
      )

      // Assert
      expect(started).toEqual([
        'background-color',
        'border-bottom-color',
        'border-left-color',
        'border-right-color',
        'border-top-color',
        'transform',
      ])
    })
  }

  test('a tab chosen in the tabs specimen starts a change of its colour and of its line, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'tabs')

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      '.cell.wide .tb:has(input[value="writing"])',
    )

    // Assert
    expect(started).toEqual(['border-bottom-color', 'color'])
  })

  test('a heading opened in the disclosure specimen turns its arrow, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'disclosure')

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      '.cell.wide .dsec:nth-of-type(2) .dsum',
    )

    // Assert
    expect(started).toEqual(['transform'])
  })

  test('the rows of a section fade in over a dozen frames as its heading opens and fade out as it closes, when the reader accepts motion', async ({
    page,
    browserName,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'disclosure')
    const writing = '.cell.wide .dsec:nth-of-type(2) .dsum'

    // Act
    const opening = await opacityFramesAfterClick(page, writing)
    const closing = await opacityFramesAfterClick(page, writing)

    // Assert
    // Firefox runs no transition on `::details-content` yet: its sections open and close at once, as under reduced motion
    if (browserName === 'firefox') {
      expect(opening.every((opacity) => opacity === 1)).toBe(true)
      expect(closing.every((opacity) => opacity === 0)).toBe(true)
      return
    }
    expect(opening[0]).toBeLessThan(1)
    expect(opening.some((opacity) => opacity > 0 && opacity < 1)).toBe(true)
    expect(opening.at(-1)).toBe(1)
    expect(closing[0]).toBeGreaterThan(0)
    expect(closing.some((opacity) => opacity > 0 && opacity < 1)).toBe(true)
    expect(closing.at(-1)).toBe(0)
  })

  test('a heading opened in the disclosure specimen shows its rows at once when the reader asks for reduced motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'disclosure')

    // Act
    const opening = await opacityFramesAfterClick(
      page,
      '.cell.wide .dsec:nth-of-type(2) .dsum',
    )

    // Assert
    expect(opening.every((opacity) => opacity === 1)).toBe(true)
  })

  test('a segment chosen in a settings window starts a change of its ground, its edge and its line, when the reader accepts motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page, 'tabs')
    await page
      .locator('.cell.wide')
      .getByRole('radio', { name: 'Writing' })
      .check({ force: true })

    // Act
    const started = await startedTransitionsAfterClick(
      page,
      '.cell.wide .p-writing .seg:has(input:not(:checked))',
    )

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
