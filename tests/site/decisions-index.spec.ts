import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { decisionStates } from './content-state.ts'
import { coloursIn, paintedRegionOf } from './painted-picture.ts'

/** Every decision as its file describes it: the index lists each one. */
const DECISIONS = decisionStates()

test('the Decisions index lists every decision once, the newest first, each with its question as a link', async ({
  page,
}) => {
  // Arrange
  const newestFirst = DECISIONS.toSorted((first, second) =>
    second.date.localeCompare(first.date),
  )

  // Act
  await page.goto('/decisions')
  const links = page.locator('[data-decisions-page]').getByRole('link')

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Decisions' }),
  ).toBeVisible()
  await expect(links).toHaveCount(DECISIONS.length)
  // The days of the rows never rise from one row to the next
  const days = await page
    .locator('[data-decisions-page] time')
    .evaluateAll((times) => times.map((time) => time.getAttribute('datetime')))
  expect(days).toEqual(newestFirst.map(({ date }) => date))
})

test('a row of the Decisions index gives the day, what the decision compares and checks, its question and its sentence', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions')
  const row = page.locator('[data-decision-id="drawer-over-or-beside"]')

  // Act
  const time = row.locator('time')

  // Assert
  await expect(time).toHaveAttribute('datetime', '2026-12-03')
  await expect(time).toHaveText('Dec 3, 2026')
  await expect(
    row.getByText('2 variants · 6 checks', { exact: true }),
  ).toBeVisible()
  await expect(
    row.getByRole('heading', {
      level: 2,
      name: 'A drawer over the page or beside it?',
    }),
  ).toBeVisible()
  await expect(
    row.getByText(
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use, so the choice follows what the reader does with the list meanwhile.',
    ),
  ).toBeVisible()
})

test('a press on a row’s sentence opens the decision: the whole row is the link’s target', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/decisions')
  const sentence = page
    .locator('[data-decision-id="drawer-over-or-beside"]')
    .getByText('An overlay drawer takes the page away')
  // The drawer's row is the oldest, below the newer rows: a press lands only where the window shows it
  await sentence.scrollIntoViewIfNeeded()
  const box = await sentence.boundingBox()

  // Act
  // The row's link lies over its sentence, so the press is made at the sentence's place
  await page.mouse.click(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  )

  // Assert
  await expect(page).toHaveURL('/decisions/drawer-over-or-beside')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'A drawer over the page or beside it?',
    }),
  ).toBeVisible()
})

test('the top bar links the Decisions index and marks it as the section on screen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/atlas')

  // Act
  await page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Decisions' })
    .click()

  // Assert
  await expect(page).toHaveURL('/decisions')
  await expect(
    page
      .locator('[data-blume-header]')
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('link', { name: 'Decisions' }),
  ).toHaveAttribute('aria-current', 'true')
})

test('the Decisions index has no horizontal overflow at 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const overflows: number[] = []

  // Act
  // The three widths the site is designed for
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/decisions')
    overflows.push(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
  }

  // Assert
  expect(overflows.map((overflow) => Math.max(overflow, 0))).toEqual([0, 0, 0])
})

// protects=the hairlines of /decisions end where its text does (the reviews' pr554-wd-102, pr554-mi-102: the rule over the
// list ran 12px past the column on each side, where the headline and the pager's rule stood on it); fails_when=a rule of
// the list (over it, or under a row) starts or ends anywhere but at the column's edges; no_claim=the shade of a lifted
// row, which still reaches 12px past the column
for (const width of [390, 768, 1280] as const) {
  test(`at ${String(width)}px every rule of the Decisions index, over the list and under each row, starts at the headline's left edge and ends at the column's right edge`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/decisions')

    // Act
    const { column, rules, borders } = await page.evaluate(() => {
      const headline = document.querySelector('[data-decisions-page] h1')
      const indexPage = document.querySelector('[data-decisions-page]')
      const list = document.querySelector(
        '[data-decisions-page] .decisions-rows',
      )
      const ruled = list
        ? [list, ...list.querySelectorAll('.decisions-row')]
        : []
      // A rule is the 1px pseudo-element before the list or a row, drawn between its left and right insets
      const ruleOf = (element: Element): string => {
        const rule = getComputedStyle(element, '::before')
        const box = element.getBoundingClientRect()
        // A pseudo-element that draws nothing is no rule
        if (rule.content === 'none' || rule.height !== '1px') {
          return 'no rule'
        }
        return `${String(Math.round(box.left + parseFloat(rule.left)))} to ${String(Math.round(box.right - parseFloat(rule.right)))}`
      }
      return {
        column: `${String(Math.round(headline?.getBoundingClientRect().left ?? -1))} to ${String(Math.round(indexPage?.getBoundingClientRect().right ?? -1))}`,
        rules: ruled.map(ruleOf),
        borders: ruled.map((element) => {
          const style = getComputedStyle(element)
          return `${style.borderTopWidth} ${style.borderBottomWidth}`
        }),
      }
    })

    // Assert
    // One rule over the list and one under each row, every one from the column's left edge to its right edge
    expect(rules).toEqual(
      Array.from({ length: DECISIONS.length + 1 }, () => column),
    )
    // The rules are the pseudo-elements alone: no border of the list or of a row draws a second, longer one
    expect([...new Set(borders)]).toEqual(['0px 0px'])
  })
}

/** The two ways a row of the Decisions index is lit, each with how a reader lights it and the tags of its test. */
const LIT_ROWS = [
  {
    name: 'under a hovering pointer',
    // A hover is a pointer's: a touch screen's window has none to light the row with
    tag: ['@desktop'],
    light: async (row: Locator): Promise<void> => row.hover(),
  },
  {
    name: 'with the keyboard on its link',
    tag: [],
    light: async (row: Locator): Promise<void> => row.getByRole('link').focus(),
  },
] as const

// protects=a lit row of /decisions draws its 1px ring whole, its foot included (#694, the review's pr599-dr-101: the row's
// own rule, a pseudo-element inset 12px at the row's bottom, painted over the ring's foot between the text column's ends);
// fails_when=any pixel of the bottom line of a lit row is not the ring's colour; no_claim=the shade inside the ring
for (const width of [390, 768, 1280] as const) {
  // Each way a row is lit, at each width
  for (const lit of LIT_ROWS) {
    test(
      `at ${String(width)}px a row of the Decisions index ${lit.name} draws its ring whole: the row's bottom line is the ring's colour from end to end`,
      { tag: [...lit.tag] },
      async ({ page }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height: 900 })
        await page.goto('/decisions')
        const row = page.locator('[data-decisions-page] .decisions-row').first()
        await row.scrollIntoViewIfNeeded()

        // Act
        await lit.light(row)
        // The picture is a region of the window in whole CSS px, two past the row's box, read at the screen's own pixels:
        // a picture of the row alone is cut at its box and scaled to CSS px, which in WebKit leaves out or blends the
        // ring's foot of a row that ends part way down a CSS px, though the page paints it whole
        const rowBox = await row.boundingBox()
        // A row that is not laid out has no picture to read
        if (rowBox === null) {
          throw new Error('The Decisions index lays out no row.')
        }
        // The row's columns, kept inside its box so that no pixel of the page beside it is read
        const left = Math.ceil(rowBox.x)
        const right = Math.floor(rowBox.x + rowBox.width)
        const top = Math.floor(rowBox.y)
        const bottom = Math.ceil(rowBox.y + rowBox.height) + 2
        const picture = await paintedRegionOf(page, {
          x: left,
          y: top,
          width: right - left,
          height: bottom - top,
        })
        const lines = Array.from({ length: picture.height }, (_, line) =>
          coloursIn(picture, {
            left: 0,
            top: line,
            right: picture.width,
            bottom: line + 1,
          }),
        )
        // The foot is the lowest line the row paints: the lines under it are the page's black under the row
        const foot =
          lines.findLast((line) =>
            line.some((colour) => colour.join(',') !== '0,0,0'),
          ) ?? []

        // Assert
        // One colour along the whole foot: the ring's, which its sides show too
        expect([...new Set(foot.map((colour) => colour.join(',')))]).toEqual([
          '58,58,58',
        ])
      },
    )
  }
}
