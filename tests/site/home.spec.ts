import { expect, test } from '@playwright/test'

import { entryStates } from './content-state.ts'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

/** Whether the site has an entry: the content files say, and the build must agree. */
const IS_ANYTHING_PUBLISHED = entryStates().length > 0

// protects=a reader of the home page meets one headline that says what the site is for, at the display step from 64rem,
// while the tab says the site's name; fails_when=the headline goes back to the site's name or is set small;
// no_claim=the words of the headline are judged by a reader, not by this test
test("the production home page opens with one headline that says what the site is for, and its tab says the site's name", async ({
  page,
}) => {
  // Arrange
  const homePath = '/'
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await page.goto(homePath)
  const headline = page.getByRole('heading', { level: 1 })
  const fontSizePx = await headline.evaluate(
    (element) => getComputedStyle(element).fontSize,
  )

  // Assert
  await expect(headline).toHaveText('What is that thing called?')
  expect(fontSizePx).toBe('64px')
  await expect(page).toHaveTitle(/^Design World/u)
})

test('the production home page and its Markdown copy give directions about an entry page only once one is published, beginning "On an entry page", in words that hold at every width, and do not say twice what the description says', async ({
  page,
  request,
}) => {
  // Arrange
  const directions =
    'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.'
  // Any words of such directions, in these words or in others
  const aboutAnEntryPage = /\bentry page\b|\bstage\b|\bunder Read\b/u

  // Act
  await page.goto('/')
  const article = page.locator('#blume-content article')
  const markdown = await (await request.get('/index.md')).text()
  // The directions stand in the list's section: the stage's definitions before it are the entries' own words
  const markdownOfTheList = (markdown.split('## Atlas')[1] ?? '').split(
    '## Decisions',
  )[0]

  // Assert
  // While nothing is published there is no entry page to send the reader to: the page says so, and no more
  await expect(article.getByText(aboutAnEntryPage)).toHaveCount(
    IS_ANYTHING_PUBLISHED ? 1 : 0,
  )
  await expect(article.getByText(directions, { exact: true })).toHaveCount(
    IS_ANYTHING_PUBLISHED ? 1 : 0,
  )
  // The description under the title says what a visitor does here; the words under it add what it does not
  await expect(page.getByText('in your own words')).toHaveCount(1)
  // Used for and the checks stand beside the stage only in a wide window: no words send the reader to a side (the title
  // of a decision, a question the site asks, is not such words)
  await expect(
    page.locator('[data-index-library]').getByText(/\bbeside\b/iu),
  ).toHaveCount(0)
  expect([
    markdown.includes(directions),
    aboutAnEntryPage.test(markdownOfTheList ?? ''),
    markdown.includes('side by side'),
    /\bbeside\b/iu.test(markdownOfTheList ?? ''),
  ]).toEqual([IS_ANYTHING_PUBLISHED, IS_ANYTHING_PUBLISHED, false, false])
})

// protects=a visitor, an agent and a link's preview read one sentence of what the site is for: describe a thing seen and
// not named, find the name to give a coding agent (#797); fails_when=the lead, the Markdown copy's description, the
// summary of llms.txt or the home page's line in it say other words, or one promises a running variant to every entry;
// no_claim=how the sentence wraps, which front-doors.spec.ts measures
test('the production home page, its Markdown copy and llms.txt say the one sentence of what the site is for, to describe a thing one cannot name and find the name to give a coding agent, and promise no running variant to an entry that shows none', async ({
  page,
  request,
}) => {
  // Arrange
  // The home page's lead, which is the site's sentence: the summary of llms.txt and of every page without a description
  const siteDescription =
    'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.'

  // Act
  await page.goto('/')
  const markdown = await (await request.get('/index.md')).text()
  const llms = await (await request.get('/llms.txt')).text()

  // Assert
  await expect(
    page.locator('[data-home-page] .page-lead').getByText(siteDescription, {
      exact: true,
    }),
  ).toBeVisible()
  await expect(page.getByText('runs its variants')).toHaveCount(0)
  expect([
    markdown.includes(`description: ${siteDescription}\n`),
    llms.includes(`> ${siteDescription}\n`),
    llms.includes(`- [Design World](/): ${siteDescription}\n`),
    `${markdown}${llms}`.includes('runs its variants'),
    `${markdown}${llms}`.includes('for developers'),
  ]).toEqual([true, true, true, false, false])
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
  // The headings say what is under them: the areas to choose from, then the decisions, then the panel that closes the
  // page for agents (#483), which stands also while nothing is published, since For agents always is
  await expect(
    page.locator('#blume-content article').getByRole('heading', { level: 2 }),
  ).toHaveText(
    IS_ANYTHING_PUBLISHED
      ? ['Atlas', 'Decisions', 'For agents']
      : ['Atlas', 'For agents'],
  )
  // No words over the list invite the reader in: the library holds none of "browse". The page's own action, the
  // pill "Browse the Atlas", stands in the opening, and only while the Atlas holds something
  await expect(
    page.locator('[data-index-library]').getByText(/\bbrowse\b/iu),
  ).toHaveCount(0)
  await expect(
    page.locator('#blume-content').getByText(/\bbrowse\b/iu),
  ).toHaveCount(IS_ANYTHING_PUBLISHED ? 1 : 0)
  expect([
    markdown.includes('\n## Atlas\n'),
    /\bbrowse\b/iu.test(markdown.split('## Atlas')[1] ?? ''),
    markdown.includes('\n## For agents\n'),
  ]).toEqual([true, false, true])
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
