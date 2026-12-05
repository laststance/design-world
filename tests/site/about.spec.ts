import { expect, test } from '@playwright/test'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

test('the Principles page at /about says what the site is for, how an entry is made, what is published and what never goes in, under its own title', async ({
  page,
}) => {
  // Arrange
  const headings = [
    'What the site is for',
    'How an entry is made',
    'What is published, and when',
    'What never goes in',
    'Written for people and for agents',
    'When something is wrong',
  ]

  // Act
  await page.goto('/about')

  // Assert
  await expect(page).toHaveTitle('Principles - Design World')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Principles' }),
  ).toBeVisible()
  // Each section of the page has its heading
  for (const heading of headings) {
    await expect(
      page.getByRole('heading', { level: 2, name: heading }),
    ).toBeVisible()
  }
})

test('the top bar links About, and About is the current section on each of its pages: Principles, For agents and the Changelog', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  const aboutLink = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'About', exact: true })

  // Each page of the section is opened in turn
  for (const path of ['/about', '/agents', '/changelog']) {
    // Act
    await page.goto(path)

    // Assert
    await expect(aboutLink).toHaveAttribute('href', '/about')
    await expect(aboutLink).toHaveAttribute('aria-current', 'true')
  }
})

test('the About column of the footer of every page leads to Principles, For agents, the Changelog and the licence, in that order, and a link of it opens its page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/')
  const footerLinks = page
    .locator('footer .footer-column')
    .filter({ has: page.getByRole('heading', { name: 'About', exact: true }) })
    .getByRole('link')

  // Act
  const names = await footerLinks.allInnerTexts()
  const addresses = await footerLinks.evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')),
  )
  await footerLinks.nth(1).click()

  // Assert
  expect(names).toEqual(['Principles', 'For agents', 'Changelog', 'Licence'])
  expect(addresses).toEqual(['/about', '/agents', '/changelog', '/licence'])
  await expect(page).toHaveURL(/\/agents$/u)
  await expect(
    page.getByRole('heading', { level: 1, name: 'For agents' }),
  ).toBeVisible()
})

test('the Principles page gives agents its Markdown copy at /about.md, and llms.txt lists it', async ({
  request,
}) => {
  // Arrange
  const markdownPath = '/about.md'
  const llmsPath = '/llms.txt'

  // Act
  const markdown = await (await request.get(markdownPath)).text()
  const llms = await (await request.get(llmsPath)).text()

  // Assert
  expect(markdown).toContain('## What never goes in')
  expect(llms).toContain(
    '- [Principles](/about): What Design World is for, how an entry is made, and what never goes into it.\n',
  )
})

test('the Principles, For agents and Changelog pages do not scroll sideways at 390, 768 and 1280 px wide', async ({
  page,
}) => {
  // Arrange
  const windowWidthsPx = [390, 768, 1280]
  const sidewaysOverflowPx: Record<string, number> = {}

  // Act
  // Measure each page at each width: how far its content reaches past the window's right edge
  for (const path of ['/about', '/agents', '/changelog']) {
    // The same page at each width
    for (const windowWidthPx of windowWidthsPx) {
      await page.setViewportSize({
        width: windowWidthPx,
        height: WINDOW_HEIGHT_PX,
      })
      await page.goto(path)
      sidewaysOverflowPx[`${path} at ${windowWidthPx}`] = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
    }
  }

  // Assert
  expect(sidewaysOverflowPx).toEqual({
    '/about at 390': 0,
    '/about at 768': 0,
    '/about at 1280': 0,
    '/agents at 390': 0,
    '/agents at 768': 0,
    '/agents at 1280': 0,
    '/changelog at 390': 0,
    '/changelog at 768': 0,
    '/changelog at 1280': 0,
  })
})
