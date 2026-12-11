import { expect, test } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/** The eight systems of the product goal, by the title of each, in the order the index lists them. */
const SYSTEMS = [
  { title: 'Airbnb Design Language System', slug: 'airbnb' },
  { title: 'Apple Human Interface Guidelines', slug: 'apple-hig' },
  { title: 'Astryx', slug: 'astryx' },
  { title: 'Atlassian Design System', slug: 'atlassian-design-system' },
  { title: 'Bootstrap', slug: 'bootstrap' },
  { title: 'Liquid Glass', slug: 'liquid-glass' },
  { title: 'Material Design', slug: 'material-design' },
  { title: 'Primer', slug: 'primer' },
]

test('the systems’ index lists the eight systems in the order of their titles, each card a link to its page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems')

  // Act
  const links = page.locator('[data-systems-index] .systems-grid h2 a')
  const hrefs = await links.evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute('href')),
  )
  const titles = await links.allTextContents()

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Design systems',
  )
  expect(titles).toEqual(SYSTEMS.map(({ title }) => title))
  expect(hrefs).toEqual(SYSTEMS.map(({ slug }) => `/systems/${slug}`))
})

// The top bar lists its links from a width of 1024 px: below that they stand in the menu
test(
  'the top bar marks Systems as the page the reader is on, on the systems’ index',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })

    // Act
    await page.goto('/systems')

    // Assert
    await expect(
      page
        .getByRole('banner')
        .getByRole('link', { name: 'Systems', exact: true }),
    ).toHaveAttribute('aria-current', 'true')
  },
)

// Each system: its page and what it holds
for (const { title, slug } of SYSTEMS) {
  test(`the page of ${title} names the system, says what it is and whom it serves, and links at least two official pages outside the site under Read`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(`/systems/${slug}`)

    // Act
    const readLinks = page
      .locator('section[aria-labelledby="read"]')
      .getByRole('link')
    const hrefs = await readLinks.evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href') ?? ''),
    )

    // Assert
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(
      page.getByRole('heading', { name: 'What it is', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Whom it serves', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Principles', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Tokens', exact: true }),
    ).toBeVisible()
    expect(hrefs.length).toBeGreaterThanOrEqual(2)
    expect(hrefs.every((href) => href.startsWith('https://'))).toBe(true)
  })
}

// Each system but Material Design, whose page shows the stills of the screens rebuilt from MUI's page examples (below)
for (const { title, slug } of SYSTEMS.filter(
  (system) => system.slug !== 'material-design',
)) {
  test(`the page of ${title} holds no picture and no logo: the system is told in words, and the only drawing is the icon on a button`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(`/systems/${slug}`)

    // Act
    const pictures = await page
      .locator('[data-system-page]')
      .locator('img, picture, video, canvas, :not(button) > svg')
      .count()

    // Assert
    expect(pictures).toBe(0)
  })
}

/** The stills of the four screens rebuilt from MUI's page examples: the one kind of picture the Material Design page holds. */
const MUI_SCREEN_STILLS = [
  '/stills/dashboard-grid--admin-page.png',
  '/stills/landing-page--phone.png',
  '/stills/checkout-page--saved-payments.png',
  '/stills/feed-layout--social-timeline.png',
]

// protects=the Material Design page holds the site's own stills of the four rebuilt screens and nothing else that draws:
// no logo, no picture of another site, no fifth picture; fails_when=a picture is added or comes from another host, an
// `svg` stands outside a button, or a still goes; no_claim=what each still shows is held by still-pictures.spec.ts
test('the page of Material Design holds no picture but the site’s own stills of the four screens rebuilt from MUI’s page examples: no logo and no picture of another site', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems/material-design')
  const systemPage = page.locator('[data-system-page]')

  // Act
  const pictures = await systemPage
    .locator('img, picture, video, canvas, :not(button) > svg')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('src') ?? element.tagName),
    )
  const stillsInTheMuiSection = await systemPage
    .locator('section[aria-labelledby="mui"] img')
    .evaluateAll((images) =>
      images.map((image) => image.getAttribute('src') ?? ''),
    )
  const othersThatDraw = await systemPage
    .locator(
      `:is(img, picture, video, canvas, :not(button) > svg):not(${MUI_SCREEN_STILLS.map((still) => `img[src="${still}"]`).join(', ')})`,
    )
    .count()

  // Assert
  expect(pictures).toEqual(MUI_SCREEN_STILLS)
  expect(stillsInTheMuiSection).toEqual(MUI_SCREEN_STILLS)
  expect(othersThatDraw).toBe(0)
})

// protects=the Material Design page introduces MUI in a section of its own: its pill in the page's navigation, what it is,
// its theming, the four rebuilt screens as tiles that open their entries on the variant and MUI's own pages, which leave
// Read; fails_when=the section, its pill, a tile or a page goes, or MUI's pages stand under Read again; no_claim=the
// words are judged by a reader
test('the page of Material Design has an MUI section: its pill, what MUI is, its theming, the four rebuilt screens as tiles in one row at 1280px and MUI’s own pages, which Read no longer lists', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/systems/material-design')
  const section = page.locator('section[aria-labelledby="mui"]')

  // Act
  const tileLinks = await section
    .locator('[data-system-screens] a')
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href')),
    )
  const pageLinks = await section
    .locator('.link-rows a')
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href')),
    )
  // At 1280px the four tiles stand in one row of four
  const tileTops = await section
    .locator('[data-system-screens] > li')
    .evaluateAll((tiles) =>
      tiles.map((tile) => Math.round(tile.getBoundingClientRect().top)),
    )
  const readLinks = await page
    .locator('section[aria-labelledby="read"] a')
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href') ?? ''),
    )

  // Assert
  await expect(
    page
      .getByRole('navigation', { name: 'Sections of this page' })
      .getByRole('link', { name: 'MUI', exact: true }),
  ).toHaveAttribute('href', '#mui')
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('MUI')
  await expect(
    section.getByRole('heading', { name: 'What MUI is', exact: true }),
  ).toBeVisible()
  await expect(
    section.getByRole('heading', { name: 'Theming and tokens', exact: true }),
  ).toBeVisible()
  expect(tileLinks).toEqual([
    '/atlas/layout/dashboard-grid?variant=dashboard-grid--admin-page',
    '/atlas/pages/landing-page?variant=landing-page--phone',
    '/atlas/pages/checkout-page?variant=checkout-page--saved-payments',
    '/atlas/layout/feed-layout?variant=feed-layout--social-timeline',
  ])
  expect(pageLinks).toEqual([
    'https://mui.com/material-ui/getting-started/',
    'https://mui.com/material-ui/customization/theming/',
    'https://mui.com/material-ui/customization/css-theme-variables/overview/',
    'https://mui.com/system/getting-started/the-sx-prop/',
  ])
  expect(new Set(tileTops).size).toBe(1)
  expect(readLinks.filter((href) => href.includes('mui.com'))).toEqual([])
  expect(readLinks.length).toBe(4)
})

test('the floating navigation of a system page takes the keyboard in the order of the page’s sections, and Enter on a pill brings its section to the top of the window', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/systems/primer')
  const navigation = page.getByRole('navigation', {
    name: 'Sections of this page',
  })
  await navigation.getByRole('link', { name: 'Overview' }).focus()

  // Act
  await pressTab(page)
  const second = await page.evaluate(() => document.activeElement?.textContent)
  await pressTab(page)
  const third = await page.evaluate(() => document.activeElement?.textContent)
  await page.keyboard.press('Enter')

  // Assert
  expect([second?.trim(), third?.trim()]).toEqual(['Principles', 'Tokens'])
  await expect(page).toHaveURL(/#tokens$/u)
  // The page may scroll smoothly, so the heading is read until it has come to rest
  await expect
    .poll(async () =>
      page
        .locator('#tokens')
        .evaluate((heading) => Math.round(heading.getBoundingClientRect().top)),
    )
    .toBeLessThan(240)
  const headingTop = await page
    .locator('#tokens')
    .evaluate((heading) => heading.getBoundingClientRect().top)
  expect(headingTop).toBeGreaterThan(0)
})

test('the floating navigation of a system page stays in view under the top bar while the page scrolls', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/systems/primer')
  const navigation = page.getByRole('navigation', {
    name: 'Sections of this page',
  })

  // Act
  await page.evaluate(() => {
    window.scrollTo({ top: 1600, behavior: 'instant' })
  })
  const box = await navigation.boundingBox()

  // Assert
  await expect(navigation).toBeVisible()
  expect(box?.y).toBeGreaterThanOrEqual(60)
  expect(box?.y).toBeLessThan(120)
})

test('the Atlas section of a system page links the entries the system has a name for, and no list of them is kept: a link leads to an entry that exists', async ({
  page,
  request,
}) => {
  // Arrange
  await page.goto('/systems/bootstrap')

  // Act
  const hrefs = await page
    .locator('section[aria-labelledby="atlas"]')
    .getByRole('link')
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href') ?? ''),
    )
  const statuses = await Promise.all(
    hrefs.map(async (href) => (await request.get(href)).status()),
  )

  // Assert
  expect(hrefs.length).toBeGreaterThan(0)
  expect(hrefs.every((href) => href.startsWith('/atlas/'))).toBe(true)
  expect(statuses.every((status) => status === 200)).toBe(true)
})

test('the Airbnb page says what it could not source instead of writing beyond its two articles', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems/airbnb')

  // Act
  const note = page.locator('.system-limits')

  // Assert
  await expect(note).toBeVisible()
  await expect(note).toContainText('airbnb.design')
})

test('a system page has a Markdown copy at <page>.md with its principles and its sources, and the systems’ index has one that lists the eight', async ({
  request,
}) => {
  // Arrange
  const pageCopy = await request.get('/systems/primer.md')
  const indexCopy = await request.get('/systems.md')

  // Act
  const pageText = await pageCopy.text()
  const indexText = await indexCopy.text()

  // Assert
  expect(pageCopy.status()).toBe(200)
  expect(pageText).toContain('## Principles')
  expect(pageText).toContain('## Read')
  expect(pageText).not.toContain('<SystemPage')
  expect(indexCopy.status()).toBe(200)
  expect(indexText.match(/^- \[/gmu)).toHaveLength(8)
  expect(indexText).not.toContain('<SystemsIndex')
})
