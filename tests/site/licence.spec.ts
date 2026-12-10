import { expect, test } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

test('the production licence page gives the text CC BY 4.0 and the code MIT, and links each licence in short and in full', async ({
  page,
}) => {
  // Arrange
  const licencePath = '/licence'

  // Act
  await page.goto(licencePath)
  const article = page.locator('#blume-content article')

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Licence' }),
  ).toBeVisible()
  await expect(
    article.getByText('free to copy and adapt with credit, under CC BY 4.0'),
  ).toBeVisible()
  await expect(
    article.getByText('free to use in your own work, under the MIT licence'),
  ).toBeVisible()
  await expect(
    article.getByRole('link', { name: 'CC BY 4.0, in short', exact: true }),
  ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
  await expect(
    article.getByRole('link', { name: 'CC BY 4.0, in full', exact: true }),
  ).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world/blob/main/LICENSE-CONTENT',
  )
  await expect(
    article.getByRole('link', { name: 'MIT licence', exact: true }),
  ).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world/blob/main/LICENSE',
  )
})

test('the footer of the production home page gives both licences in one line and leads to the licence page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/')
  const footer = page.locator('footer')

  // Act
  await footer.getByRole('link', { name: 'Licence', exact: true }).click()

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Licence' }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/licence$/u)
  await expect(
    page
      .locator('footer')
      .getByText('Design World · content CC BY 4.0 · code MIT', {
        exact: true,
      }),
  ).toBeVisible()
})

test('the production site gives the licence page to agents: its Markdown copy names both licences and llms.txt lists the page', async ({
  request,
}) => {
  // Arrange
  const markdownPath = '/licence.md'
  const llmsPath = '/llms.txt'

  // Act
  const markdown = await (await request.get(markdownPath)).text()
  const llms = await (await request.get(llmsPath)).text()

  // Assert
  expect([
    markdown.includes(
      '- [CC BY 4.0, in short](https://creativecommons.org/licenses/by/4.0/): What the licence of the text lets you do, at creativecommons.org\n',
    ),
    markdown.includes(
      '- [MIT licence](https://github.com/laststance/design-world/blob/main/LICENSE): The licence of the code, as the repository holds it in LICENSE\n',
    ),
    llms.includes(
      "- [Licence](/licence): What you may do with this site's text and code, and what on it belongs to someone else.\n",
    ),
  ]).toEqual([true, true, true])
})

test('the production licence page does not scroll sideways at 320, 360, 390, 720, 1280 and 1440 px wide', async ({
  page,
}) => {
  // Arrange
  const windowWidthsPx = [320, 360, 390, 720, 1280, 1440]
  const sidewaysOverflowPxByWidth: Record<number, number> = {}

  // Act
  // Measure the page at each width: how far its content reaches past the window's right edge
  for (const windowWidthPx of windowWidthsPx) {
    await page.setViewportSize({
      width: windowWidthPx,
      height: WINDOW_HEIGHT_PX,
    })
    await page.goto('/licence')
    sidewaysOverflowPxByWidth[windowWidthPx] = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
  }

  // Assert
  expect(sidewaysOverflowPxByWidth).toEqual({
    320: 0,
    360: 0,
    390: 0,
    720: 0,
    1280: 0,
    1440: 0,
  })
})

test('the production licence page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/licence')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
        // transition on an element that is not shown, and the test ran out of time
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

test('on the production licence page at 1280 px the "On this page" rail balances multi-line links so "mistake" is not left alone on its second line', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/licence')

  // Act
  const report = await page.evaluate(() => {
    const link = [
      ...document.querySelectorAll('[data-blume-toc] a, blume-toc a'),
    ].find(
      (candidate) =>
        candidate.checkVisibility() &&
        candidate.textContent?.includes('report a mistake'),
    )
    // Target contents link must be present at desktop width
    if (!link) {
      return null
    }
    const textWrap = getComputedStyle(link).textWrap
    const lines = new Map<number, string>()
    const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT)
    // Group characters by line top to verify the last line has more than one word
    while (walker.nextNode()) {
      const node = walker.currentNode
      const data = node.textContent ?? ''
      // Measure each character box
      for (let index = 0; index < data.length; index += 1) {
        const range = document.createRange()
        range.setStart(node, index)
        range.setEnd(node, index + 1)
        const box = range.getClientRects()[0]
        // Ignore collapsed whitespace
        if (box) {
          const top = Math.round(box.top)
          lines.set(top, (lines.get(top) ?? '') + data[index])
        }
      }
    }
    const orderedLines = [...lines.entries()]
      .toSorted(([first], [second]) => first - second)
      .map(([, text]) => text.trim())
    return { textWrap, orderedLines }
  })

  // Assert
  expect(report?.textWrap).toBe('balance')
  expect(report?.orderedLines.at(-1)?.split(/\s+/u).length).toBeGreaterThan(1)
})
