import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * The footer every page ends with: three columns of links under quiet headings (Browse, About, Project), then the
 * licence line under a hairline. `shell.spec.ts` holds that every page of the build has the same footer and that each
 * of its links leads somewhere; `touch.spec.ts` holds the 44px targets; this file holds what the footer looks like at
 * the three screens, and where it links.
 */

/**
 * The screens the footer is judged on, with the left edge of each of its three columns there. A phone gives the page
 * 24px at its sides and three columns of 103px, 16px apart, in one row, so that Project stands beside About; a tablet
 * and a laptop give it 32px and three columns 12rem (192px) wide, 48px apart, in one row.
 */
const SCREENS = [
  { width: 390, columnLefts: [24, 143, 263], columnsPerRow: 3 },
  { width: 768, columnLefts: [32, 272, 512], columnsPerRow: 3 },
  { width: 1280, columnLefts: [32, 272, 512], columnsPerRow: 3 },
]

/** The links of each column, as every page of the build has them while each section is live. */
const COLUMNS = [
  {
    heading: 'Browse',
    links: [
      { name: 'Decisions', href: '/decisions' },
      { name: 'Atlas', href: '/atlas' },
      { name: 'Variants', href: '/variants' },
      { name: 'Systems', href: '/systems' },
      { name: 'Galleries', href: '/galleries' },
      { name: 'Exhibitions', href: '/exhibitions' },
    ],
  },
  {
    heading: 'About',
    links: [
      { name: 'Principles', href: '/about' },
      { name: 'For agents', href: '/agents' },
      { name: 'Changelog', href: '/changelog' },
      { name: 'Licence', href: '/licence' },
    ],
  },
  {
    heading: 'Project',
    links: [
      { name: 'GitHub', href: 'https://github.com/laststance/design-world' },
      {
        name: 'Issues',
        href: 'https://github.com/laststance/design-world/issues',
      },
    ],
  },
]

/**
 * Finds one column of the footer by its heading.
 *
 * @param footer - The page's footer.
 * @param heading - The column's heading: Browse, About or Project.
 * @returns The column, as a locator.
 */
function columnOf(footer: Locator, heading: string): Locator {
  return footer.locator('.footer-column').filter({
    has: footer.page().getByRole('heading', { name: heading, exact: true }),
  })
}

// Each screen alone, so that a failure names the width it broke at
for (const { width, columnLefts, columnsPerRow } of SCREENS) {
  test.describe(`${String(width)} px wide`, () => {
    test.use({ viewport: { width, height: 900 } })

    test(`at ${String(width)}px the footer has the columns Browse, About and Project, each link in its column with its address, and the licence line whole`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      const footer = page.locator('footer')

      // Act
      const columns = []
      // Each column is read for its heading, and for the words and the address of each link under it
      for (const column of COLUMNS) {
        const links = columnOf(footer, column.heading).getByRole('link')
        columns.push({
          heading: column.heading,
          links: await links.evaluateAll((anchors) =>
            anchors.map((anchor) => ({
              name: anchor.textContent.trim(),
              href: anchor.getAttribute('href') ?? '',
            })),
          ),
        })
      }

      // Assert
      expect(columns).toEqual(COLUMNS)
      await expect(
        footer.getByText('Design World · content CC BY 4.0 · code MIT', {
          exact: true,
        }),
      ).toBeVisible()
      await expect(
        footer.getByRole('link', { name: 'GitHub' }),
      ).toHaveAttribute('href', 'https://github.com/laststance/design-world')
    })

    test(`at ${String(width)}px the columns start at the page's side, ${String(columnLefts[0])}px, and stand ${String(columnsPerRow)} to a row, each at ${columnLefts.join(', ')}px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      const footer = page.locator('footer')

      // Act
      const places = await footer
        .locator('.footer-column')
        .evaluateAll((columns) =>
          columns.map((column) => ({
            left: Math.round(column.getBoundingClientRect().left),
            firstLinkLeft: Math.round(
              column.querySelector('a')?.getBoundingClientRect().left ?? -1,
            ),
            top: Math.round(column.getBoundingClientRect().top),
          })),
        )

      // Assert
      expect(places.map(({ left }) => left)).toEqual(columnLefts)
      // The words of each column start where the column does
      expect(places.map(({ firstLinkLeft }) => firstLinkLeft)).toEqual(
        columnLefts,
      )
      // As many columns as the screen takes stand at the height of the first, and the others under them
      expect(places.filter(({ top }) => top === places[0]?.top)).toHaveLength(
        columnsPerRow,
      )
    })

    test(`at ${String(width)}px a heading is 13px grey, a link 14px a shade lighter, and the licence line 13px grey, with a hairline over it`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      const footer = page.locator('footer')

      // Act
      const type = await footer.evaluate((element) => {
        const styleOf = (selector: string): CSSStyleDeclaration => {
          const found = element.querySelector(selector)
          return found === null
            ? getComputedStyle(element)
            : getComputedStyle(found)
        }
        const heading = styleOf('.footer-heading')
        const link = styleOf('.footer-links a')
        const base = styleOf('.footer-base')
        return {
          heading: [heading.fontSize, heading.fontWeight, heading.color],
          link: [link.fontSize, link.fontWeight, link.color],
          base: [base.fontSize, base.color],
          hairline: [base.borderTopWidth, base.borderTopColor],
        }
      })

      // Assert
      expect(type).toEqual({
        heading: ['13px', '400', 'rgb(140, 140, 140)'],
        link: ['14px', '400', 'rgb(182, 182, 182)'],
        base: ['13px', 'rgb(140, 140, 140)'],
        hairline: ['1px', 'rgb(38, 38, 38)'],
      })
    })

    // protects=a reader meets each address of the site once in the footer, with Project beside About on a phone;
    // fails_when=the About section is listed in Browse and again as Principles, or Project drops under a column;
    // no_claim=the words of the links are judged by a reader
    test(`at ${String(width)}px no internal address stands twice in the footer and the columns share one row`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      const footer = page.locator('footer')

      // Act
      const addresses = await footer
        .getByRole('link')
        .evaluateAll((anchors) =>
          anchors
            .map((anchor) => anchor.getAttribute('href') ?? '')
            .filter((href) => href.startsWith('/')),
        )
      const tops = await footer
        .locator('.footer-column')
        .evaluateAll((columns) =>
          columns.map((column) =>
            Math.round(column.getBoundingClientRect().top),
          ),
        )

      // Assert
      expect(new Set(addresses).size).toBe(addresses.length)
      expect(new Set(tops).size).toBe(1)
    })

    test(`at ${String(width)}px the footer ends the page, is no fixed bar, and the page does not scroll sideways`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')

      // Act
      const frame = await page.evaluate(() => {
        const footer = document.querySelector('footer')
        const box = footer?.getBoundingClientRect()
        return {
          position: footer === null ? '' : getComputedStyle(footer).position,
          gapBelowPx: box
            ? Math.abs(
                Math.round(
                  document.documentElement.scrollHeight -
                    (box.bottom + scrollY),
                ),
              )
            : -1,
          sidewaysPx:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        }
      })

      // Assert
      expect(frame).toEqual({
        position: 'static',
        gapBelowPx: 0,
        sidewaysPx: 0,
      })
    })

    test(`at ${String(width)}px the footer passes axe`, async ({ page }) => {
      // Arrange
      await page.goto('/')
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn. Only
      // what is on the screen is waited for: Firefox leaves a colour transition of a hidden link running for good.
      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.effect instanceof KeyframeEffect &&
                animation.effect.target?.checkVisibility() === true &&
                // An animation that a scroll drives (a row of the page tree under its names) never ends on a clock
                !(animation.timeline && 'source' in animation.timeline),
            )
            .map(async (animation) => animation.finished),
        )
      })

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })
  })
}

test.describe('with a mouse and a keyboard, in a laptop window', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    hasTouch: false,
    isMobile: false,
  })

  test('a link of the footer turns white and its underline shows under the pointer, so that the change is no colour alone', async ({
    page,
  }) => {
    // Arrange
    // The look is read as it stands: for this reader no colour eases in over a moment
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const link = page.locator('footer').getByRole('link', { name: 'Licence' })
    // The line under the words is always drawn (`text-decoration-line`), and its colour is what arrives: clear at rest
    const lookOf = async (): Promise<string[]> =>
      link.evaluate((anchor) => {
        const style = getComputedStyle(anchor)
        return [
          style.color,
          style.textDecorationLine,
          style.textDecorationColor,
        ]
      })
    const before = await lookOf()

    // Act
    await link.hover()
    const under = await lookOf()

    // Assert
    expect(before).toEqual([
      'rgb(182, 182, 182)',
      'underline',
      'rgba(0, 0, 0, 0)',
    ])
    expect(under).toEqual([
      'rgb(255, 255, 255)',
      'underline',
      'rgb(255, 255, 255)',
    ])
  })

  test('the keyboard reaches each link of the footer, and the focus mark shows on it', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    const link = page.locator('footer').getByRole('link', { name: 'Licence' })

    // Act
    // The keyboard goes to the link before it and back, so that the browser knows the keyboard is in use
    await link.focus()
    await pressTab(page, 'back')
    await pressTab(page)
    const mark = await link.evaluate((anchor) => {
      const style = getComputedStyle(anchor)
      return [style.outlineStyle, style.outlineWidth, style.outlineColor]
    })

    // Assert
    await expect(link).toBeFocused()
    expect(mark).toEqual(['solid', '2px', 'rgb(255, 255, 255)'])
  })
})

test.describe('on a phone with a touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // protects=the footer of a phone stays a short block under the page (a fifth of the window's height and a half): its
  // three columns share a row, so that no column stands alone in a row of its own; fails_when=the columns stack in rows
  // again and the footer grows to 664px, as it did when Project stood under Browse; no_claim=the footer's look is judged
  // by a reader, and a fine pointer's smaller rows are not measured
  test('the footer is at most 480px high at 390px, with each column in the one row', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    const footer = page.locator('footer')

    // Act
    const height = await footer.evaluate((element) =>
      Math.round(element.getBoundingClientRect().height),
    )
    const rows = await footer
      .locator('.footer-column')
      .evaluateAll(
        (columns) =>
          new Set(
            columns.map((column) =>
              Math.round(column.getBoundingClientRect().top),
            ),
          ).size,
      )

    // Assert
    expect(height).toBeLessThanOrEqual(480)
    expect(rows).toBe(1)
  })
})
