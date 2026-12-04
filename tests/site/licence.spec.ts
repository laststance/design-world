import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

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
            animation.effect.target?.checkVisibility() === true,
        )
        .map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})
