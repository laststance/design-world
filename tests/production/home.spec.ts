import { expect, test } from '@playwright/test'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

test("the production home page shows the site's name as its title", async ({
  page,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Design World' }),
  ).toBeVisible()
})

test('the production home page and its Markdown copy say that the stage runs the variants one at a time, not side by side, and do not say twice what the description says', async ({
  page,
  request,
}) => {
  // Arrange
  const intro =
    'The stage runs the variants one at a time. Beside each Prompt are checks that can be judged true or false on the result, and the sources to read.'

  // Act
  await page.goto('/')
  const markdown = await (await request.get('/index.md')).text()

  // Assert
  await expect(page.getByText(intro, { exact: true })).toBeVisible()
  // The description under the title says what an entry gives; the words under it add what it does not
  await expect(page.getByText('gives a Prompt to paste')).toHaveCount(1)
  expect([markdown.includes(intro), markdown.includes('side by side')]).toEqual(
    [true, false],
  )
})

test('the production home page does not scroll sideways at 320, 360, 390, 720, 1280 and 1440 px wide', async ({
  page,
}) => {
  // Arrange
  const windowWidthsPx = [320, 360, 390, 720, 1280, 1440]
  const sidewaysOverflowPxByWidth: Record<number, number> = {}

  // Act
  // Measure the page at each width in turn: how far its content reaches past the window's right edge
  for (const windowWidthPx of windowWidthsPx) {
    await page.setViewportSize({
      width: windowWidthPx,
      height: WINDOW_HEIGHT_PX,
    })
    await page.goto('/')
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
