import { expect, test } from '@playwright/test'

/** The window height for the width checks; any height shows the same sideways overflow. */
const WINDOW_HEIGHT_PX = 900

/** The twelve galleries, each with the address its row leads to. */
const GALLERY_LINKS = [
  ['mui-storybook', 'https://github.com/laststance/mui-storybook'],
  ['Mobbin', 'https://mobbin.com/'],
  ['Web Motion Catalog', 'https://web-motion-catalog.com/'],
  ['Dribbble', 'https://dribbble.com/'],
  ['Layers', 'https://layers.to/'],
  ['v0 templates', 'https://v0.app/templates'],
  ['The Component Gallery', 'https://component.gallery/'],
  ['Refero', 'https://refero.design/'],
  ['Godly', 'https://recent.design/websites'],
  ['Land-book', 'https://land-book.com/'],
  ['Page Flows', 'https://pageflows.com/'],
  ['21st.dev', 'https://21st.dev/'],
] as const

/** The ten picks, each with the address of its page. */
const PICK_LINKS = [
  ['Bento layouts on a phone', '/galleries/picks/bento-layouts-on-a-phone'],
  ['Command palettes', '/galleries/picks/command-palettes'],
  [
    'Dark themes that keep their hierarchy',
    '/galleries/picks/dark-themes-that-keep-their-hierarchy',
  ],
  [
    'Dashboards with calm density',
    '/galleries/picks/dashboards-with-calm-density',
  ],
  ['Data tables', '/galleries/picks/data-tables'],
  [
    'Empty states with something to do',
    '/galleries/picks/empty-states-with-something-to-do',
  ],
  [
    'Motion that explains where a thing went',
    '/galleries/picks/motion-that-explains-where-a-thing-went',
  ],
  ['Onboarding flows', '/galleries/picks/onboarding-flows'],
  ['Pricing pages', '/galleries/picks/pricing-pages'],
  ['Settings screens', '/galleries/picks/settings-screens'],
] as const

test('the Galleries page lists the twelve galleries as links out, each to its own address, under what each is good for and when to open it', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')
  const article = page.locator('#blume-content article')

  // Act
  const links = await Promise.all(
    GALLERY_LINKS.map(async ([name]) => ({
      name,
      href: await article
        .getByRole('link', { name, exact: true })
        .getAttribute('href'),
    })),
  )

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Galleries and picks' }),
  ).toBeVisible()
  expect(links).toEqual(GALLERY_LINKS.map(([name, href]) => ({ name, href })))
  await expect(article.getByText('Good for', { exact: true })).toHaveCount(12)
  await expect(article.getByText('Open it when', { exact: true })).toHaveCount(
    12,
  )
})

test('the Galleries page lists the ten picks as links to their own pages', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')
  const article = page.locator('#blume-content article')

  // Act
  const links = await Promise.all(
    PICK_LINKS.map(async ([title]) => ({
      title,
      href: await article
        .getByRole('link', { name: title, exact: true })
        .getAttribute('href'),
    })),
  )

  // Assert
  expect(links).toEqual(PICK_LINKS.map(([title, href]) => ({ title, href })))
})

test('no page of the Galleries section shows a picture: the site holds no screenshot, logo or image of another site', async ({
  page,
}) => {
  // Arrange
  const addresses = ['/galleries', ...PICK_LINKS.map(([, href]) => href)]
  const picturesByPage: Record<string, number> = {}

  // Act
  for (const address of addresses) {
    await page.goto(address)
    picturesByPage[address] = await page
      .locator(
        '#blume-content img, #blume-content picture, #blume-content video',
      )
      .count()
  }

  // Assert
  expect(picturesByPage).toEqual({
    '/galleries': 0,
    '/galleries/picks/bento-layouts-on-a-phone': 0,
    '/galleries/picks/command-palettes': 0,
    '/galleries/picks/dark-themes-that-keep-their-hierarchy': 0,
    '/galleries/picks/dashboards-with-calm-density': 0,
    '/galleries/picks/data-tables': 0,
    '/galleries/picks/empty-states-with-something-to-do': 0,
    '/galleries/picks/motion-that-explains-where-a-thing-went': 0,
    '/galleries/picks/onboarding-flows': 0,
    '/galleries/picks/pricing-pages': 0,
    '/galleries/picks/settings-screens': 0,
  })
})

test('the top bar links Galleries, and a pick page marks it as the section the page is in', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: WINDOW_HEIGHT_PX })

  // Act
  await page.goto('/galleries/picks/data-tables')
  const galleriesLink = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Galleries' })

  // Assert
  await expect(galleriesLink).toHaveAttribute('href', '/galleries')
  await expect(galleriesLink).toHaveAttribute('aria-current', 'true')
})

test('a pick page gives what to look for, where to look with each gallery, and the entries of the Atlas that name its parts, in one column', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: WINDOW_HEIGHT_PX })
  await page.goto('/galleries/picks/data-tables')
  const article = page.locator('#blume-content article')

  // Act
  const lookFor = article.getByRole('region', { name: 'Look for' })
  const whereToLook = article.getByRole('region', { name: 'Where to look' })
  const inTheAtlas = article.getByRole('region', { name: 'In the Atlas' })

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Data tables' }),
  ).toBeVisible()
  await expect(lookFor.getByRole('heading', { level: 3 })).toHaveCount(6)
  await expect(
    lookFor.getByRole('heading', { name: 'Headers that stay' }),
  ).toBeVisible()
  await expect(whereToLook.getByRole('link')).toHaveCount(5)
  await expect(
    whereToLook.getByRole('link', { name: /^Table\b/u }).first(),
  ).toHaveAttribute('href', 'https://component.gallery/components/table/')
  await expect(
    inTheAtlas.getByRole('link', { name: 'Table', exact: true }),
  ).toHaveAttribute('href', '/atlas/components/table')
  await expect(page.locator('#blume-nav-drawer')).toBeHidden()
})

test('an entry of the Atlas that a pick lists opens from the pick page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries/picks/data-tables')
  const inTheAtlas = page
    .locator('#blume-content article')
    .getByRole('region', { name: 'In the Atlas' })

  // Act
  await inTheAtlas
    .getByRole('link', { name: 'Pagination', exact: true })
    .click()

  // Assert
  await expect(page).toHaveURL(/\/atlas\/components\/pagination$/u)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Pagination' }),
  ).toBeVisible()
})

test('the Markdown copy of a pick has what to look for, where to look and the entries, and no component tag; the Galleries page’s copy lists the galleries and the picks', async ({
  request,
}) => {
  // Arrange
  const pickPath = '/galleries/picks/command-palettes.md'
  const galleriesPath = '/galleries.md'

  // Act
  const pickCopy = await (await request.get(pickPath)).text()
  const galleriesCopy = await (await request.get(galleriesPath)).text()

  // Assert
  expect(pickCopy).toContain('## Look for')
  expect(pickCopy).toContain('## Where to look')
  expect(pickCopy).toContain(
    '[Command palette components](https://21st.dev/community/components/s/command-palette) (21st.dev, Gallery)',
  )
  expect(pickCopy).not.toContain('<PickPage')
  expect(galleriesCopy).toContain('- [Mobbin](https://mobbin.com/)')
  expect(galleriesCopy).toContain(
    '- [Pricing pages](/galleries/picks/pricing-pages): ',
  )
  expect(galleriesCopy).not.toContain('<GalleryRows')
  expect(galleriesCopy).not.toContain('<PickRows')
})

test('the Galleries page and a pick page do not scroll sideways at 390, 768 and 1280 px wide', async ({
  page,
}) => {
  // Arrange
  const addresses = [
    '/galleries',
    '/galleries/picks/dark-themes-that-keep-their-hierarchy',
  ]
  const sidewaysOverflowPxByPageAndWidth: Record<string, number> = {}

  // Act
  // Measure each page at each width: how far its content reaches past the window's right edge
  for (const address of addresses) {
    // The three widths the site is designed for: a phone, a tablet and a laptop
    for (const windowWidthPx of [390, 768, 1280]) {
      await page.setViewportSize({
        width: windowWidthPx,
        height: WINDOW_HEIGHT_PX,
      })
      await page.goto(address)
      sidewaysOverflowPxByPageAndWidth[
        `${address} at ${String(windowWidthPx)}`
      ] = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
    }
  }

  // Assert
  expect(sidewaysOverflowPxByPageAndWidth).toEqual({
    '/galleries at 390': 0,
    '/galleries at 768': 0,
    '/galleries at 1280': 0,
    '/galleries/picks/dark-themes-that-keep-their-hierarchy at 390': 0,
    '/galleries/picks/dark-themes-that-keep-their-hierarchy at 768': 0,
    '/galleries/picks/dark-themes-that-keep-their-hierarchy at 1280': 0,
  })
})

test('a press on a kind keeps its galleries, presses its pill and says how many show, and "All" brings the twelve back', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')
  const kinds = page.getByRole('group', { name: 'Kind' })
  const shownGalleries = async (): Promise<string[]> =>
    page
      .locator('li[data-category]:visible > a')
      .evaluateAll((links) => links.map((link) => link.textContent.trim()))

  // Act
  await kinds.getByRole('button', { name: 'Components' }).click()
  const componentGalleries = await shownGalleries()
  const statusWhileChosen = await page
    .locator('[data-gallery-status]')
    .textContent()
  await kinds.getByRole('button', { name: 'All' }).click()

  // Assert
  expect(componentGalleries).toEqual([
    'mui-storybook',
    'The Component Gallery',
    '21st.dev',
  ])
  expect(statusWhileChosen).toBe('3 galleries of 12')
  await expect(kinds.getByRole('button', { name: 'All' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(await shownGalleries()).toHaveLength(12)
  await expect(page.locator('[data-gallery-status]')).toHaveText('12 galleries')
})

test('the keyboard reaches a kind and presses it with Enter, and the list follows', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')
  const motion = page
    .getByRole('group', { name: 'Kind' })
    .getByRole('button', { name: 'Motion' })
  await motion.focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(motion).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('li[data-category]:visible')).toHaveCount(1)
  await expect(
    page.locator('li[data-category]:visible').getByRole('link'),
  ).toHaveText('Web Motion Catalog')
})

test('each pick is a tile of drawn key art and its title, hidden from assistive technology and with no text in the drawing, and a pick page shows its own', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')

  // Act
  const tiles = await page.locator('[data-pick-id]').evaluateAll((items) =>
    items.map((item) => {
      const art = item.querySelector('[data-pick-art]')
      return [
        item.querySelector('a')?.textContent.trim() ?? '',
        art?.getAttribute('aria-hidden') ?? 'no art',
        String(
          (art?.querySelectorAll('svg path, svg rect, svg circle').length ??
            0) > 0,
        ),
        String(art?.querySelectorAll('text').length ?? 0),
      ].join(' | ')
    }),
  )
  await page.goto('/galleries/picks/data-tables')
  const band = page.locator('#blume-content [data-pick-art="data-tables"]')

  // Assert
  expect(tiles).toHaveLength(10)
  expect(tiles[4]).toBe('Data tables | true | true | 0')
  expect(tiles.filter((tile) => !tile.endsWith('| true | true | 0'))).toEqual(
    [],
  )
  await expect(band).toBeVisible()
  await expect(band.locator('svg rect').first()).toBeAttached()
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('the Galleries page lists every gallery and shows no filter that would not answer', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/galleries')

    // Act
    const filters = page.locator('[data-gallery-filters]')

    // Assert
    await expect(filters).toBeHidden()
    await expect(page.locator('li[data-category]:visible')).toHaveCount(12)
  })
})

test('the seven Kind filter pills fit on one row at 1280px and never leave a lone orphan pill at 768px', async ({
  page,
}) => {
  // Arrange
  const rowCountsByWidth: Record<number, number[]> = {}

  // Act
  // Measure row distributions at desktop (1280px) and tablet (768px)
  for (const width of [768, 1280] as const) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/galleries')
    rowCountsByWidth[width] = await page
      .locator('.gallery-kinds .pill')
      .evaluateAll((pills) => {
        const rows = new Map<number, number>()
        // Group pills by rounded top edge to count pills per visual row
        for (const pill of pills) {
          const top = Math.round(pill.getBoundingClientRect().top / 4) * 4
          rows.set(top, (rows.get(top) ?? 0) + 1)
        }
        return [...rows.values()]
      })
  }

  // Assert
  expect(rowCountsByWidth[1280]).toEqual([7])
  expect(rowCountsByWidth[768]?.at(-1)).toBeGreaterThan(1)
})
