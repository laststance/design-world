import { expect, test } from '@playwright/test'

test('the top bar links the sections that have something published, in the order of the sections, About among them, and marks Atlas as the section of an entry page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer')
  const sectionLinks = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link')
  const published = [
    'Decisions',
    'Atlas',
    'Variants',
    'Systems',
    'Galleries',
    'Exhibitions',
    'About',
  ]
  const labels = (await sectionLinks.allInnerTexts()).filter((label) =>
    published.includes(label),
  )

  // Assert
  expect(labels).toEqual([
    'Decisions',
    'Atlas',
    'Variants',
    'Systems',
    'Galleries',
    'Exhibitions',
    'About',
  ])
  await expect(sectionLinks.getByText('Decisions')).toHaveAttribute(
    'href',
    '/decisions',
  )
  await expect(sectionLinks.getByText('Variants')).toHaveAttribute(
    'href',
    '/variants',
  )
  await expect(sectionLinks.getByText('Galleries')).toHaveAttribute(
    'href',
    '/galleries',
  )
  await expect(sectionLinks.getByText('Systems')).toHaveAttribute(
    'href',
    '/systems',
  )
  await expect(sectionLinks.getByText('Atlas')).toHaveAttribute(
    'href',
    '/atlas',
  )
  await expect(sectionLinks.getByText('Atlas')).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect(sectionLinks.getByText('Decisions')).not.toHaveAttribute(
    'aria-current',
  )
  await expect(sectionLinks.getByText('Galleries')).not.toHaveAttribute(
    'aria-current',
  )
  await expect(sectionLinks.getByText('About')).toHaveAttribute(
    'href',
    '/about',
  )
  await expect(sectionLinks.getByText('About')).not.toHaveAttribute(
    'aria-current',
  )
})

test('the top bar has the site name, the search field and a GitHub link, and no theme toggle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/')
  const header = page.locator('[data-blume-header]')

  // Assert
  await expect(
    header.getByRole('link', { name: 'Design World' }),
  ).toHaveAttribute('href', '/')
  await expect(header.getByRole('button', { name: 'Search' })).toBeVisible()
  await expect(header.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world',
  )
  await expect(page.getByRole('button', { name: /theme/iu })).toHaveCount(0)
})

test('the top bar holds the site’s name, the search field with the key that opens it at its end, ⌘K on an Apple device and Ctrl K on any other, and a dark grey "GitHub" pill', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  const header = page.locator('[data-blume-header]')
  const searchField = header.getByRole('button', { name: 'Search' })
  const keyAtTheFieldsEnd = async (): Promise<string> =>
    searchField.evaluate((field) => {
      const hint = getComputedStyle(field, '::after')
      return [hint.content, hint.position, hint.opacity, hint.visibility].join(
        ' | ',
      )
    })

  // Act
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      get: () => 'MacIntel',
    })
  })
  await page.goto('/')
  const keyOnAnAppleDevice = await keyAtTheFieldsEnd()
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      get: () => 'Win32',
    })
  })
  await page.goto('/')
  await expect(searchField).toHaveAttribute('data-blume-tooltip', /Ctrl K/u)
  const keyOnAnyOtherDevice = await keyAtTheFieldsEnd()

  // Assert
  expect([keyOnAnAppleDevice, keyOnAnyOtherDevice]).toEqual([
    '"⌘K" | static | 1 | visible',
    '"Ctrl K" | static | 1 | visible',
  ])
  await expect(header.getByRole('link', { name: 'Design World' })).toBeVisible()
  await expect(header.getByRole('link', { name: 'GitHub' })).toHaveCSS(
    'background-color',
    'rgb(46, 46, 46)',
  )
})

test("the search field opens Blume's search", async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  // Act
  await page
    .locator('[data-blume-header]')
    .getByRole('button', { name: 'Search' })
    .click()

  // Assert
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeVisible()
})

test('at 720 px the section links are behind "Menu", and a link inside it works', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  const headerSectionLinks = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
  await expect(headerSectionLinks).toBeHidden()

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()
  const menuAtlasLink = page
    .locator('#blume-nav-drawer')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Atlas' })
  await expect(menuAtlasLink).toBeVisible()
  await menuAtlasLink.click()

  // Assert
  await expect(page).toHaveURL('/atlas')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Atlas' }),
  ).toBeVisible()
})

test('the Menu button reports whether the menu is open, and Escape closes it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  const menuButton = page.getByRole('button', { name: 'Menu' })

  // Act
  await menuButton.click()
  const expandedWhenOpen = await menuButton.getAttribute('aria-expanded')
  await page.keyboard.press('Escape')

  // Assert
  expect(expandedWhenOpen).toBe('true')
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  await expect(menuButton).toBeFocused()
})

test('the Menu pill reads "Close" while the menu is open, and "Menu" again once it is closed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  const pill = page.locator('.menu-button')

  // Act
  await pill.click()
  await expect(pill).toHaveAccessibleName('Close menu')
  await pill.click()

  // Assert
  await expect(pill).toHaveAccessibleName('Menu')
  await expect(pill).toHaveAttribute('aria-expanded', 'false')
})

test('at 360 px every part of the top bar fits: the Menu pill holds its word and "GitHub" is still in the bar', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 360, height: 800 })

  // Act
  await page.goto('/atlas/components/drawer')
  const header = page.locator('[data-blume-header]')
  const menuWordOverflowPx = await header
    .locator('.menu-button')
    .evaluate((pill) => pill.scrollWidth - pill.clientWidth)
  const githubRightEdgePx = await header
    .getByRole('link', { name: 'GitHub' })
    .evaluate((link) => Math.round(link.getBoundingClientRect().right))

  // Assert
  await expect(header.getByRole('link', { name: 'GitHub' })).toBeVisible()
  // The pill ends 16px from the window's edge: the page's side under 375px (DESIGN.md, "The page's sides")
  expect([menuWordOverflowPx, githubRightEdgePx]).toEqual([0, 344])
})

test('at 320 px the top bar keeps the name, Menu and search, and "GitHub" is the last row of the menu', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/atlas/components/drawer')
  const header = page.locator('[data-blume-header]')
  const menuWordOverflowPx = await header
    .locator('.menu-button')
    .evaluate((pill) => pill.scrollWidth - pill.clientWidth)

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()

  // Assert
  await expect(header.getByRole('link', { name: 'GitHub' })).toBeHidden()
  await expect(
    page.locator('#blume-nav-drawer').getByRole('link', { name: 'GitHub' }),
  ).toBeVisible()
  await expect(
    page.locator('#blume-nav-drawer').getByRole('link', { name: 'GitHub' }),
  ).toHaveAttribute('href', 'https://github.com/laststance/design-world')
  expect(menuWordOverflowPx).toBe(0)
})

// A reader who sets their browser to larger letters: the drawer becomes the sidebar at a wider window, 64rem of them
for (const { defaultFontPx, windowWidthPx } of [
  { defaultFontPx: 20, windowWidthPx: 1100 },
  { defaultFontPx: 20, windowWidthPx: 1279 },
  { defaultFontPx: 24, windowWidthPx: 1440 },
]) {
  test(
    `with letters of ${defaultFontPx}px as the browser's default, a ${windowWidthPx}px window has the Menu pill, which opens the sections and the page tree`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: windowWidthPx, height: 800 })
      const browserSession = await page.context().newCDPSession(page)
      await browserSession.send('Page.enable')
      await browserSession.send('Page.setFontSizes', {
        fontSizes: { standard: defaultFontPx },
      })
      await page.goto('/atlas/components/drawer')
      const drawer = page.locator('#blume-nav-drawer')

      // Act
      await page.getByRole('button', { name: 'Menu' }).click()

      // Assert
      await expect(
        drawer
          .getByRole('navigation', { name: 'Sections' })
          .getByRole('link', { name: 'Atlas' }),
      ).toBeVisible()
      await expect(drawer.getByRole('link', { name: 'Modal' })).toBeVisible()
      await expect(
        page
          .locator('[data-blume-header]')
          .getByRole('navigation', { name: 'Sections' }),
      ).toBeHidden()
    },
  )
}

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('at 320 px "GitHub" stands in the bar in the place of the Menu pill, which could not open the menu', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 320, height: 800 })

    // Act
    await page.goto('/atlas/components/drawer')
    const header = page.locator('[data-blume-header]')

    // Assert
    await expect(header.getByRole('link', { name: 'GitHub' })).toBeVisible()
    await expect(header.locator('.menu-button')).toBeHidden()
  })
})
