import { expect, test } from '@playwright/test'

import { pageHasAnswered } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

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

test(
  'the top bar holds the site’s name, the search field with the key that opens it at its end, ⌘K on an Apple device and Ctrl K on any other, and a dark grey "GitHub" pill',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1440, height: 900 })
    const header = page.locator('[data-blume-header]')
    const searchField = header.getByRole('button', { name: 'Search' })
    const keyAtTheFieldsEnd = async (): Promise<string> =>
      searchField.evaluate((field) => {
        const hint = getComputedStyle(field, '::after')
        return [
          hint.content,
          hint.position,
          hint.opacity,
          hint.visibility,
        ].join(' | ')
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
    await expect(
      header.getByRole('link', { name: 'Design World' }),
    ).toBeVisible()
    await expect(header.getByRole('link', { name: 'GitHub' })).toHaveCSS(
      'background-color',
      'rgb(46, 46, 46)',
    )
  },
)

test('the search field says that it takes a description: its name at 390, and its name as its word, whole beside the key, at 768 and 1280', async ({
  page,
}) => {
  // Arrange
  const readings: string[] = []

  // Act
  // The three widths the issue names: a phone, where the field is its button, a tablet and a desktop
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/atlas/components/drawer')
    readings.push(
      await page.locator('[data-blume-search-open]').evaluate((field) => {
        const word = getComputedStyle(field, '::before').content
        return [
          String(window.innerWidth),
          field.getAttribute('aria-label') ?? 'no name',
          word === 'none' || word === 'normal' ? 'no word' : word,
          field.scrollWidth <= field.clientWidth ? 'whole' : 'cut',
        ].join(' | ')
      }),
    )
  }

  // Assert
  expect(readings).toEqual([
    '390 | Search or describe a UI | no word | whole',
    '768 | Search or describe a UI | "Search or describe a UI" | whole',
    '1280 | Search or describe a UI | "Search or describe a UI" | whole',
  ])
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
  // The Atlas index's own headline: its eyebrow, "Atlas", is no heading since the front door (#174)
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Every pattern, grouped by area',
    }),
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

// A card: protects = one shape for the focus mark of the whole bar, never cut by the window's top (the review's C11: the
// name's ring hugged its words at a 2px radius, "Atlas" had a ring 64px tall that left the window by 4px, the pills'
// rings were capsules); fails_when = a control of the bar is not a pill, or its box lies at the window's top edge; no_claim
// = the look of the ring (two rings of 2px, tests/site/shell.spec.ts) and the rings of the rest of the page.
test(
  "the keyboard's focus mark has one shape on every control of the top bar: a capsule as high as a pill, inside the bar, whole under the window's top",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/atlas/components/drawer')

    // Act
    const rings: {
      name: string
      height: number
      radius: number
      topOfRing: number
    }[] = []
    // Each stop of the bar from the site's name to "Connect your agent", the last control of the bar at 1280 px ("GitHub"
    // gives way to it below 84rem)
    for (let stops = 0; stops < 14; stops += 1) {
      await pressTab(page)
      const ring = await page.evaluate(() => {
        const element = document.activeElement
        // The focus is on an element of the page, or on nothing at all
        if (!(element instanceof HTMLElement)) {
          return null
        }
        const box = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        return {
          isInTheBar: element.closest('[data-blume-header]') !== null,
          name: element.textContent.trim() || element.localName,
          height: Math.round(box.height),
          radius: Number.parseFloat(style.borderTopLeftRadius),
          // The white ring stands 2px off the box and is 2px wide: 4px past the box's top edge
          topOfRing: Math.round(box.top) - 4,
        }
      })
      // The skip link is the first stop, and the page tree follows the bar
      if (ring?.isInTheBar) {
        rings.push(ring)
      }
    }

    // Assert
    expect(rings.map(({ name }) => name)).toEqual(
      [
        'Design World',
        'Decisions',
        'Atlas',
        'Variants',
        'Systems',
        'Galleries',
        'Exhibitions',
        'About',
        '',
        'Connect your agent',
      ].map((name) => name || 'button'),
    )
    // One height for all of them, and a capsule: a radius of half the height or more
    expect(new Set(rings.map(({ height }) => height))).toEqual(new Set([40]))
    expect(rings.filter(({ radius, height }) => radius < height / 2)).toEqual(
      [],
    )
    // No ring leaves the window at the top
    expect(rings.filter(({ topOfRing }) => topOfRing < 0)).toEqual([])
  },
)

// A card: protects = the bar answers the pointer in one time (the review's C13: the site's name did not answer at all,
// the sections underlined at once, the pills faded over 150ms); fails_when = a control of the bar shows no change under
// the pointer, or changes over another time than --dur-hint; no_claim = the press (tests/site/feedback.spec.ts).
test(
  "every control of the top bar answers the pointer, the site's name too, with a change that fades in over 150ms",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/atlas/components/drawer')
    const controls = [
      page.locator('.site-name'),
      page
        .locator('[data-blume-header]')
        .getByRole('navigation', { name: 'Sections' })
        .getByRole('link', { name: 'Variants' }),
      page.locator('[data-blume-search-open]'),
      // The bar's last pill at 1280 px: "GitHub" gives way to it below 84rem
      page.locator('.agent-link'),
    ]

    // Act
    const answers: { shows: boolean; times: string[] }[] = []
    // Each control, with the pointer away and then on it
    for (const control of controls) {
      await page.mouse.move(640, 400)
      await page.waitForTimeout(250)
      // The read waits for the page's answer to the move away: the control's colours at rest (#1081)
      await pageHasAnswered(page)
      const before = await control.evaluate((element) => {
        const style = getComputedStyle(element)
        return `${style.backgroundColor} ${style.color}`
      })
      await control.hover()
      await page.waitForTimeout(250)
      // The read waits for the page's answer to the hover: the control's colours under the pointer (#1081)
      await pageHasAnswered(page)
      const after = await control.evaluate((element) => {
        const style = getComputedStyle(element)
        return {
          look: `${style.backgroundColor} ${style.color}`,
          times: style.transitionDuration.split(', '),
        }
      })
      answers.push({
        shows: after.look !== before,
        times: [...new Set(after.times)],
      })
    }

    // Assert
    expect(answers).toEqual([
      { shows: true, times: ['0.15s'] },
      { shows: true, times: ['0.15s'] },
      { shows: true, times: ['0.15s'] },
      { shows: true, times: ['0.15s'] },
    ])
  },
)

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

test('opening the mobile menu keeps its panel ground opaque from frame one so page text never bleeds through', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/atlas/components/drawer')

  // Act
  const firstFrame = await page.evaluate(async () => {
    const button = document.querySelector<HTMLElement>('.menu-button')
    const drawer = document.querySelector<HTMLElement>('#blume-nav-drawer')
    // Both menu button and drawer must exist on a narrow viewport
    if (!button || !drawer) {
      return null
    }
    button.click()
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
    })
    const style = getComputedStyle(drawer)
    return {
      opacity: style.opacity,
      backgroundColor: style.backgroundColor,
    }
  })

  // Assert
  expect(firstFrame).toEqual({
    opacity: '1',
    backgroundColor: 'rgb(0, 0, 0)',
  })
})

test('the Licence page marks About as the current section in both the desktop top bar and the mobile Menu drawer', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/licence')

  // Act
  const desktopAbout = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'About' })

  // Assert
  await expect(desktopAbout).toBeVisible()
  await expect(desktopAbout).toHaveAttribute('aria-current', 'true')

  // Act
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Menu' }).click()
  const mobileAbout = page
    .locator('#blume-nav-drawer')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'About' })

  // Assert
  await expect(mobileAbout).toBeVisible()
  await expect(mobileAbout).toHaveAttribute('aria-current', 'true')
})
