import { expect, test } from '@playwright/test'

import { entryStates } from './content-state.ts'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

/** Whether the site has an entry: the content files say, and the build must agree. */
const IS_ANYTHING_PUBLISHED = entryStates().length > 0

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

test('the production home page and its Markdown copy give directions about an entry page only once one is published, beginning "On an entry page", in words that hold at every width, and do not say twice what the description says', async ({
  page,
  request,
}) => {
  // Arrange
  const directions =
    'On an entry page, read what the thing is used for and its checks.'
  // Any words of such directions, in these words or in others
  const aboutAnEntryPage = /\bentry page\b|\bstage\b|\bunder Read\b/u

  // Act
  await page.goto('/')
  const article = page.locator('#blume-content article')
  const markdown = await (await request.get('/index.md')).text()

  // Assert
  // While nothing is published there is no entry page to send the reader to: the page says so, and no more
  await expect(article.getByText(aboutAnEntryPage)).toHaveCount(
    IS_ANYTHING_PUBLISHED ? 1 : 0,
  )
  await expect(article.getByText(directions, { exact: true })).toHaveCount(
    IS_ANYTHING_PUBLISHED ? 1 : 0,
  )
  // The description under the title says what an entry gives; the words under it add what it does not
  await expect(page.getByText('says what it is used for')).toHaveCount(1)
  // Used for and the checks stand beside the stage only in a wide window: no words send the reader to a side
  await expect(article.getByText(/\bbeside\b/iu)).toHaveCount(0)
  expect([
    markdown.includes(directions),
    aboutAnEntryPage.test(markdown),
    markdown.includes('side by side'),
    /\bbeside\b/iu.test(markdown),
  ]).toEqual([IS_ANYTHING_PUBLISHED, IS_ANYTHING_PUBLISHED, false, false])
})

test('the production home page, its Markdown copy and llms.txt describe each entry by what every entry gives, what it is used for and the variants it has, and promise no running variant to an entry that shows none', async ({
  page,
  request,
}) => {
  // Arrange
  // The home page's own description, and the site's, which llms.txt and every page without a description carry
  const pageDescription =
    'Each entry names a pattern, says what it is used for and runs the variants it has.'
  const siteDescription =
    'Interface patterns for developers who build UI with a coding agent: each entry names a pattern, says what it is used for and runs the variants it has.'

  // Act
  await page.goto('/')
  const markdown = await (await request.get('/index.md')).text()
  const llms = await (await request.get('/llms.txt')).text()

  // Assert
  await expect(page.getByText(pageDescription)).toBeVisible()
  await expect(page.getByText('runs its variants')).toHaveCount(0)
  expect([
    markdown.includes(
      `description: Interface patterns for developers who build UI with a coding agent. ${pageDescription}\n`,
    ),
    llms.includes(`> ${siteDescription}\n`),
    `${markdown}${llms}`.includes('runs its variants'),
  ]).toEqual([true, true, false])
})

test('the production home page heads its list with a name that invites the reader nowhere, also while nothing is published, and so does its Markdown copy', async ({
  page,
  request,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)
  const markdown = await (await request.get('/index.md')).text()

  // Assert
  await expect(
    page.locator('#blume-content article').getByRole('heading', { level: 2 }),
  ).toHaveText(['Pattern library'])
  // The page's content, not the search dialog every page carries, whose own words are "browse instead" and "Browse by area"
  await expect(
    page.locator('#blume-content').getByText(/\bbrowse\b/iu),
  ).toHaveCount(0)
  expect([
    markdown.includes('\n## Pattern library\n'),
    /\bbrowse\b/iu.test(markdown),
  ]).toEqual([true, false])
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
