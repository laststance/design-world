import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual scan of production found on the specimen pages `abbreviation--first-use` to
 * `color-palette--states` (round 2 of version 1, slice S01) and could be fixed on the page alone. Each test takes the
 * measure the scan took and wants it to come out right; the rules that the scan's other findings stand under have their
 * own specs (`specimen-fit.spec.ts`, `specimen-arrival.spec.ts`).
 */

/** The window widths a specimen holds in: the stage's own window on a phone, a phone, a tablet and a laptop. */
const WINDOW_WIDTHS: readonly number[] = [342, 390, 768, 1280]

/** The height of every window: tall enough for a phone held upright. */
const WINDOW_HEIGHT_PX = 844

/**
 * Opens a specimen page in a window of one width.
 *
 * @param page - The browser's page.
 * @param address - The specimen's address.
 * @param width - The window's width, in px.
 */
async function openAt(
  page: Page,
  address: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
  await openSpecimen(page, address)
}

test('the stacked bar chart draws the solid part of each bar, so that the bars stand on the axis and the legend tells the two parts apart', async ({
  page,
}) => {
  // Arrange
  await openAt(page, '/specimens/bar-chart--states', 1280)

  // Act
  const paint = await page.evaluate(() => {
    const look = (selector: string): { color: string; image: string } => {
      const element = document.querySelector(selector)
      const style = element === null ? null : getComputedStyle(element)
      return {
        color: style?.backgroundColor ?? 'missing',
        image: style?.backgroundImage ?? 'missing',
      }
    }
    return {
      solidPart: look('.stack .seg.k-solid'),
      hatchedPart: look('.stack .seg.k-hatch'),
      solidSwatch: look('.leg .sw.k-solid'),
      hatchedSwatch: look('.leg .sw.k-hatch'),
    }
  })

  // Assert
  expect(paint.solidPart).toEqual({
    color: 'rgb(124, 183, 255)',
    image: 'none',
  })
  expect(paint.hatchedPart.image).toContain('repeating-linear-gradient')
  expect(paint.solidSwatch).toEqual({
    color: 'rgb(124, 183, 255)',
    image: 'none',
  })
  expect(paint.hatchedSwatch.image).toContain('repeating-linear-gradient')
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on a bar of the hover chart shows its value and no other', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/bar-chart--states')
    const bars = page.locator(
      'fieldset:has(legend:text-is("Inspect a month")) label.col',
    )

    // Act
    await bars.nth(1).tap()

    // Assert
    await expect(bars.nth(1).locator('.val')).toBeVisible()
    await expect(bars.nth(0).locator('.val')).toBeHidden()
    await expect(bars.nth(2).locator('.val')).toBeHidden()
  })

  test('a tap on an item of a bottom bar moves its current mark to the item', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/bottom-navigation--states')
    const bar = page.getByRole('navigation', { name: 'Main, with badges' })

    // Act
    await bar.getByRole('link', { name: 'Files' }).tap()

    // Assert
    await expect(bar.locator('a[aria-current="page"]')).toHaveCount(1)
    await expect(bar.getByRole('link', { name: /Files/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})

test('the arrow keys move the value of the hover chart from bar to bar', async ({
  page,
}) => {
  // Arrange
  await openAt(page, '/specimens/bar-chart--states', 1280)
  const bars = page.locator(
    'fieldset:has(legend:text-is("Inspect a month")) label.col',
  )
  await page.locator('#hb-jan').focus()

  // Act
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(bars.nth(1).locator('.val')).toBeVisible()
  await expect(bars.nth(1).locator('.val')).toHaveText('18')
})

test('the collapsed breadcrumb trail reads on one line: Home, the dots and Notes stand level', async ({
  page,
}) => {
  // Arrange
  await openAt(page, '/specimens/breadcrumbs--states', 1280)

  // Act
  const places = await page.evaluate(() => {
    const trail = document.querySelector(
      'nav[aria-label="Breadcrumb, collapsed"]',
    )
    const centre = (selector: string): number => {
      const box = trail?.querySelector(selector)?.getBoundingClientRect()
      return box === undefined ? -1 : Math.round(box.top + box.height / 2)
    }
    return {
      home: centre('li:first-child a'),
      dots: centre('li.more > button.dots'),
      notes: centre('li:last-child [aria-current]'),
      moreHeight: Math.round(
        trail?.querySelector('li.more')?.getBoundingClientRect().height ?? -1,
      ),
    }
  })

  // Assert
  expect(places.dots).toBe(places.home)
  expect(places.notes).toBe(places.home)
  expect(places.moreHeight).toBe(44)
})

test('a breadcrumb trail that wraps at 390px ends its line with a separator and never begins one with it', async ({
  page,
}) => {
  // Arrange
  await openAt(page, '/specimens/breadcrumbs--states', 390)

  // Act
  const trail = await page.evaluate(() => {
    const items = Array.from(
      document.querySelectorAll('nav[aria-label="Breadcrumb, full"] ol > li'),
    )
    return {
      lineOfEach: items.map((item) =>
        Math.round(item.getBoundingClientRect().top),
      ),
      beforeEach: items.map(
        (item) => getComputedStyle(item, '::before').content,
      ),
      afterEach: items.map((item) => getComputedStyle(item, '::after').content),
    }
  })

  // Assert
  expect(trail.lineOfEach[3]).toBeGreaterThan(trail.lineOfEach[2] ?? 0)
  expect(
    trail.afterEach.slice(0, 3).map((content) => content.startsWith('"/"')),
  ).toEqual([true, true, true])
  expect(trail.afterEach[3]).not.toContain('/')
  // No item begins with a separator
  for (const content of trail.beforeEach) {
    expect(content).not.toContain('/')
  }
})

// One test of each kind for each width a specimen holds in
for (const width of WINDOW_WIDTHS) {
  test(`the related pane of the expanded window keeps the words of its empty state whole, "Nothing related" where the drawing holds them on one line beside the note pane's and "None" in a narrower drawing, at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/adaptive-layout--desktop', width)

    // Act
    const found = await page.evaluate(() => {
      const labels = Array.from(
        document.querySelectorAll('.support .empty'),
      ).filter((label) => label.getClientRects().length > 0)
      const shownWords: string[] = []
      const brokenWords: string[] = []
      // Each shown label is read word by word, in each of its texts that shows
      for (const label of labels) {
        const words: string[] = []
        const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
        // Each text of the label: the long words and the short one, one of which is hidden
        for (
          let text = walker.nextNode();
          text !== null;
          text = walker.nextNode()
        ) {
          // Each word's boxes must stand on one line
          for (const word of (text.textContent ?? '').matchAll(/\S+/gu)) {
            const range = document.createRange()
            range.setStart(text, word.index)
            range.setEnd(text, word.index + word[0].length)
            const boxes = Array.from(range.getClientRects())
            // A word of a hidden text takes no box
            if (boxes.length === 0) {
              continue
            }
            words.push(word[0])
            const lineTops = new Set(boxes.map((box) => Math.round(box.top)))
            // A word whose boxes stand on two lines has broken inside itself
            if (lineTops.size > 1) {
              brokenWords.push(word[0])
            }
          }
        }
        shownWords.push(words.join(' '))
      }
      return { shownWords, brokenWords }
    })

    // Assert
    // The live drawing and the held "Nothing open" one: the drawing is under 26.25rem in a phone's window, and a held one
    // is at every width (#524)
    expect(found.shownWords).toEqual(
      width < 768 ? ['None', 'None'] : ['Nothing related', 'None'],
    )
    expect(found.brokenWords).toEqual([])
  })

  test(`the title of the sales chart's vertical axis stands clear of its tick numbers at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/chart--sales-three-ways', width)

    // Act
    const found = await page.evaluate(() => {
      const touching: string[] = []
      const charts = Array.from(document.querySelectorAll('svg.svg'))
      // Each chart is read on its own
      for (const chart of charts) {
        const title = Array.from(
          chart.querySelectorAll('text.axis-title'),
        ).find((text) => text.textContent.trim() === 'Loaves sold')
        const titleBox = title?.getBoundingClientRect()
        // A chart with no such title has nothing to clear
        if (titleBox === undefined) {
          continue
        }
        // Each tick number is compared with the title
        for (const tick of chart.querySelectorAll('text.tick')) {
          const box = tick.getBoundingClientRect()
          const isTouching =
            box.left < titleBox.right &&
            box.right > titleBox.left &&
            box.top < titleBox.bottom &&
            box.bottom > titleBox.top
          // A tick number whose box meets the title's has the title printed over it
          if (isTouching) {
            touching.push(tick.textContent.trim())
          }
        }
      }
      return { charts: charts.length, touching }
    })

    // Assert
    expect(found.charts).toBe(5)
    expect(found.touching).toEqual([])
  })

  test(`the two plan cards of the billing bar stand as tall as each other at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/choice-cards--billing-period-bar', width)

    // Act
    const heights = await page
      .getByRole('radiogroup', { name: 'Billing period' })
      .getByRole('radio')
      .evaluateAll((cards) =>
        cards.map((card) => Math.round(card.getBoundingClientRect().height)),
      )

    // Assert
    expect(heights).toHaveLength(2)
    expect(heights[0]).toBe(heights[1])
  })
}

test('the tooltip held on Saturday leaves the Saturday bar, its number and the line it follows uncovered', async ({
  page,
}) => {
  // Arrange
  await openAt(page, '/specimens/chart--sales-three-ways', 1280)

  // Act
  const covered = await page.evaluate(() => {
    const names: string[] = []
    const overlaps = (tip: Element, other: Element): boolean => {
      const a = tip.getBoundingClientRect()
      const b = other.getBoundingClientRect()
      return (
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top
      )
    }
    // The two key samples that hold the peak tooltip on
    for (const id of ['sp-s-hover', 'sp-s-focus']) {
      const section = document.querySelector(`section[aria-labelledby="${id}"]`)
      const tip = section?.querySelector('.col.peak .tip rect')
      const subjects = section?.querySelectorAll(
        '.col.peak .bar-a, .col.peak .val, .col.peak .dot-a, .col.peak .dot-b, text.end',
      )
      // The sample must exist, or the measure would pass on nothing
      if (tip === undefined || tip === null || subjects === undefined) {
        names.push(`${id}: no tooltip`)
        continue
      }
      // Each thing the sample is about must stay clear of the tooltip
      for (const subject of subjects) {
        // A subject the tooltip's box meets is covered by it
        if (overlaps(tip, subject)) {
          names.push(
            `${id}: ${subject.getAttribute('class') ?? subject.tagName}`,
          )
        }
      }
    }
    return names
  })

  // Assert
  expect(covered).toEqual([])
})

test('the brand accent colours the upload progress bar, which the default accent leaves in the browser colour', async ({
  page,
}) => {
  // Arrange
  await openAt(page, '/specimens/accent-color--states', 1280)
  const defaultBar = page.locator('.theme-default progress')
  const brandBar = page.locator('.theme-brand progress')

  // Act
  const defaultPicture = await defaultBar.screenshot()
  const brandPicture = await brandBar.screenshot()

  // Assert
  expect(brandPicture.equals(defaultPicture)).toBe(false)
})

// The five specimens that share the done-list frame
for (const address of [
  'applied-filters--filter-chips',
  'applied-filters--period-navigator',
  'applied-filters--preset-bar',
  'applied-filters--two-selects',
  'applied-filters--view-menu',
]) {
  test(`the done list of ${address} and the key of states under it end on one right edge at 1280px`, async ({
    page,
  }) => {
    // Arrange
    await openAt(page, `/specimens/${address}`, 1280)

    // Act
    const edges = await page.evaluate(() => ({
      list: Math.round(
        document
          .querySelector('section[aria-label="Done list"]')
          ?.getBoundingClientRect().right ?? -1,
      ),
      key: Math.round(
        document
          .querySelector('section[aria-labelledby="states-heading"]')
          ?.getBoundingClientRect().right ?? -2,
      ),
    }))

    // Assert
    expect(edges.list).toBe(edges.key)
  })
}

test('a setting whose choices stack in one column puts its name above them, and keeps the name beside them while they stand in one row', async ({
  page,
}) => {
  // Arrange
  const places = async (
    width: number,
  ): Promise<{
    isStacked: boolean
    isNameAbove: boolean
    isNameBeside: boolean
  }> => {
    await openAt(page, '/specimens/action-button--phone', width)
    return page.evaluate(() => {
      const group = document.querySelector('[role="radiogroup"]')
      const name = group?.previousElementSibling
      const groupBox = group?.getBoundingClientRect()
      const nameBox = name?.getBoundingClientRect()
      // A page without the group has nothing to measure
      if (groupBox === undefined || nameBox === undefined) {
        return { isStacked: false, isNameAbove: false, isNameBeside: false }
      }
      return {
        isStacked: group?.hasAttribute('data-stacked') === true,
        isNameAbove: nameBox.bottom <= groupBox.top + 1,
        isNameBeside: nameBox.right <= groupBox.left + 1,
      }
    })
  }

  // Act
  const onPhone = await places(390)
  const onLaptop = await places(1280)

  // Assert
  expect(onPhone).toEqual({
    isStacked: true,
    isNameAbove: true,
    isNameBeside: false,
  })
  expect(onLaptop.isStacked).toBe(false)
  expect(onLaptop.isNameBeside).toBe(true)
})

test.describe('the working bottom bars', () => {
  test('a click on an item moves the current mark of its bar and leaves the other bars alone', async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/bottom-navigation--states', 1280)
    const bar = page.getByRole('navigation', { name: 'Main, 3 items' })
    const otherBar = page.getByRole('navigation', { name: 'Main, 5 items' })

    // Act
    await bar.getByRole('link', { name: 'Tasks' }).click()

    // Assert
    await expect(bar.getByRole('link', { name: 'Tasks' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(bar.getByRole('link', { name: 'Home' })).not.toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(otherBar.getByRole('link', { name: 'Files' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  test('the Enter key on a focused item moves the current mark to it', async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/bottom-navigation--states', 1280)
    const bar = page.getByRole('navigation', { name: 'Main, 5 items' })
    await bar.getByRole('link', { name: 'Team' }).focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(bar.getByRole('link', { name: 'Team' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(bar.getByRole('link', { name: 'Files' })).not.toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  test('a press changes the title of the drawn screen to the name of the item and keeps the page at its top', async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/bottom-navigation--states', 1280)
    const bar = page.getByRole('navigation', { name: 'Main, 3 items' })

    // Act
    await bar.getByRole('link', { name: 'Files' }).click()

    // Assert
    await expect(
      page
        .getByRole('region', { name: '3 items' })
        .locator('[aria-hidden="true"] p'),
    ).toHaveText('Files')
    await expect(page).toHaveURL(/\/specimens\/bottom-navigation--states$/)
  })

  test('an end item’s keyboard focus ring is inset with rounded corners matching the phone frame so its curve never clips it', async ({
    page,
  }) => {
    // Arrange
    await openAt(page, '/specimens/bottom-navigation--states', 390)
    const bar = page.getByRole('navigation', { name: 'Main, 3 items' })
    const home = bar.getByRole('link', { name: 'Home' })

    // Act
    // Trigger keyboard focus-visible: one Tab stop on and back onto the first end item
    await home.focus()
    await pressTab(page)
    await pressTab(page, 'back')
    const styles = await home.evaluate((link) => {
      const style = getComputedStyle(link)
      return {
        borderBottomLeftRadius: Number.parseFloat(style.borderBottomLeftRadius),
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
        outlineOffset: Number.parseFloat(style.outlineOffset),
      }
    })

    // Assert
    expect(styles).toEqual({
      borderBottomLeftRadius: 6,
      outlineStyle: 'solid',
      outlineWidth: 2,
      outlineOffset: -3,
    })
  })
})
