import { expect, test } from '@playwright/test'

import { SECTIONS } from '../../lib/site.ts'

import { builtAddresses, pagesInParts } from './built-pages.ts'
import { pressTab } from './tab-key.ts'

/**
 * The frame every page of the site stands in: the one top bar, the menu below 64rem, the footer, and the tokens of
 * theme.css as a page shows them. Each test that speaks of every page takes its pages from the build's own
 * files, so a page is under it from the build that first writes it.
 */

/** The specimens' pages: bare documents of a fake application, without the site's frame. */
const SPECIMEN_PAGE = /^\/specimens\//u

/** Every page of the build, the specimens' pages too: a link of the footer leads to one of them. */
const PAGES = builtAddresses('.html')

/** The site's own pages: every page of the build but the specimens' pages. A rule of every page reads them in parts. */
const SITE_PAGES = PAGES.filter((address) => !SPECIMEN_PAGE.test(address))

/** The most pages one test of the frame opens: ten took up to 24.5 s of its 30 s in Chromium (#1165). */
const FRAME_PAGES_PER_PART = 5

/** The footer's words, as every page of the site reads them: three columns of links under their headings, then the licence line. */
const FOOTER_WORDS =
  'Browse Decisions Atlas Variants Systems Galleries Exhibitions About Principles For agents Changelog Licence Project GitHub Issues Design World · content CC BY 4.0 · code MIT'

/** The two addresses outside the site that the footer's Project column links. */
const PROJECT_ADDRESSES = [
  'https://github.com/laststance/design-world',
  'https://github.com/laststance/design-world/issues',
]

/** How far the focus mark reaches beyond its element: 2px of room, then a ring of 2px (theme.css). */
const FOCUS_MARK_REACH_PX = 4

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES, FRAME_PAGES_PER_PART)) {
  test(`every page of the site has one top bar, the site’s own with the same parts: a documentation page and the "Page not found" page alike (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1440, height: 900 })
    const barsThatDiffer: string[] = []

    // Act
    // Each page of the build is opened, since any one of them can stand in another frame
    for (const address of part.addresses) {
      await page.goto(address)
      const bar = await page.evaluate(() => {
        const headers = document.querySelectorAll('header, [role="banner"]')
        const parts = [
          ...document.querySelectorAll(
            'header.site-header[data-blume-header] :is(a, button)',
          ),
        ]
          .filter((part) => part.checkVisibility())
          .map((part) =>
            [
              part.getAttribute('aria-label') ?? part.textContent.trim(),
              part.getAttribute('href') ?? '',
            ]
              .join(' ')
              .trim(),
          )
        return { headerCount: headers.length, parts }
      })
      // The sections the bar links are those that have something published: some of the site's sections, in their order
      const sectionParts = bar.parts.slice(1, -3)
      const sectionPlaces = sectionParts.map((part) =>
        SECTIONS.findIndex(({ label, path }) => part === `${label} ${path}`),
      )
      const isBarWhole =
        bar.headerCount === 1 &&
        bar.parts[0] === 'Design World /' &&
        bar.parts.slice(-3).join(' | ') ===
          'Search or describe a UI | Connect your agent /agents | GitHub https://github.com/laststance/design-world' &&
        sectionParts.includes('Atlas /atlas') &&
        sectionPlaces.every(
          (place, index) =>
            place >= 0 && place > (sectionPlaces[index - 1] ?? -1),
        )
      // A page whose bar is another one, or that has a second header beside it, is named with what it has
      if (!isBarWhole) {
        barsThatDiffer.push(
          `${address}: ${bar.headerCount} header: ${bar.parts.join(' | ')}`,
        )
      }
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining(['/', '/404', '/atlas/components/drawer']),
    )
    expect(barsThatDiffer).toEqual([])
  })
}

test('the top bar is as high as --header-height says, 64 px, and what sticks under it on a scrolled page follows that one value: with 96 px the sidebar, the contents column and the place a heading stops at all stand 32 px lower', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 480 })
  await page.goto('/licence')
  const offsetsUnderTheBar = async (): Promise<(number | string)[]> =>
    page.evaluate(() => {
      // The page is scrolled at once, never smoothly, so that what sticks under the bar is read where it sticks
      window.scrollTo({ top: 240, behavior: 'instant' })
      return [
        window.scrollY,
        document.querySelector('[data-blume-header]')?.getBoundingClientRect()
          .height ?? 'no top bar',
        document
          .querySelector('[data-blume-nav-drawer]')
          ?.getBoundingClientRect().top ?? 'no sidebar',
        document.querySelector('[data-blume-toc]')?.getBoundingClientRect()
          .top ?? 'no contents column',
        getComputedStyle(document.documentElement).scrollPaddingTop,
      ]
    })

  // Act
  const offsetsAsBuilt = await offsetsUnderTheBar()
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--header-height', '96px')
  })
  const offsetsUnderATallerBar = await offsetsUnderTheBar()

  // Assert
  expect(offsetsAsBuilt).toEqual([240, 64, 64, 64, '72px'])
  expect(offsetsUnderATallerBar).toEqual([240, 96, 96, 96, '104px'])
})

test('below 64rem the sections are behind "Menu", which opens the full-screen menu: at 720 and at 390 px it covers the whole window under the top bar, edge to edge, with the sections above the page tree, and the page behind it is out of reach and does not scroll', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const menus: unknown[] = []

  // Act
  // The two widths the site is designed for below a desktop's: a half-width window and a phone
  for (const width of [720, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/atlas/components/drawer')
    const isBarHoldingTheSections = await page
      .locator('[data-blume-header]')
      .getByRole('navigation', { name: 'Sections' })
      .isVisible()
    await page.getByRole('button', { name: 'Menu' }).click()
    const menu = page.locator('#blume-nav-drawer')
    const sections = menu.getByRole('navigation', { name: 'Sections' })
    await expect(sections.getByRole('link', { name: 'Atlas' })).toBeVisible()
    const sectionsBox = await sections.boundingBox()
    const pageTreeRowBox = await menu
      .getByRole('link', { name: 'Drawer', exact: true })
      .boundingBox()
    menus.push({
      width,
      isBarHoldingTheSections,
      // Where the menu stands in the window as far as a page can draw on it, which a layer fixed to every edge shows:
      // a window that keeps room for its scrollbar keeps it while the menu is open too,
      // empty, and nothing of a page reaches into it
      menuPlace: await menu.evaluate((element) => {
        const windowLayer = document.createElement('div')
        windowLayer.style.cssText = 'position: fixed; inset: 0'
        document.documentElement.append(windowLayer)
        const windowBox = windowLayer.getBoundingClientRect()
        windowLayer.remove()
        const box = element.getBoundingClientRect()
        return {
          left: box.left - windowBox.left,
          top: box.top - windowBox.top,
          roomLeftAtTheRight: windowBox.right - box.right,
          roomLeftBelow: windowBox.bottom - box.bottom,
        }
      }),
      areSectionsAboveThePageTree:
        (sectionsBox?.y ?? Infinity) < (pageTreeRowBox?.y ?? -Infinity),
      isPageBehindInert: await page
        .locator('#blume-content')
        .evaluate((content) => content.closest('[inert]') !== null),
      // With no scrollbar of its own, the window gives a reader nothing to scroll the page behind the menu with
      doesThePageBehindScroll: await page.evaluate(
        () => getComputedStyle(document.documentElement).overflowY !== 'hidden',
      ),
    })
  }

  // Assert
  expect(menus).toEqual([
    {
      width: 720,
      isBarHoldingTheSections: false,
      menuPlace: { left: 0, top: 64, roomLeftAtTheRight: 0, roomLeftBelow: 0 },
      areSectionsAboveThePageTree: true,
      isPageBehindInert: true,
      doesThePageBehindScroll: false,
    },
    {
      width: 390,
      isBarHoldingTheSections: false,
      menuPlace: { left: 0, top: 64, roomLeftAtTheRight: 0, roomLeftBelow: 0 },
      areSectionsAboveThePageTree: true,
      isPageBehindInert: true,
      doesThePageBehindScroll: false,
    },
  ])
})

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES, FRAME_PAGES_PER_PART)) {
  test(`every page of the site ends with the shared footer: the columns Browse, About and Project with their links, the licence line, and links that each lead to a page the build has or to the repository (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    const footersThatDiffer: string[] = []
    const linksToNoPage: string[] = []

    // Act
    // Each page of the build is opened, since any one of them can end otherwise
    for (const address of part.addresses) {
      await page.goto(address)
      const footers = (await page.locator('footer').allInnerTexts()).map(
        (words) => words.replaceAll(/\s+/gu, ' ').trim(),
      )
      // A page with no footer, with two, or with other words in it is named with what it has
      if (footers.join(' + ') !== FOOTER_WORDS) {
        footersThatDiffer.push(`${address}: ${footers.join(' + ')}`)
      }
      const linkAddresses = await page
        .locator('footer a')
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute('href') ?? ''),
        )
      linksToNoPage.push(
        ...linkAddresses
          .filter((linkAddress) =>
            // A link inside the site leads to a page of the build; any other is one of the two of the Project column
            linkAddress.startsWith('/')
              ? !PAGES.includes(linkAddress)
              : !PROJECT_ADDRESSES.includes(linkAddress),
          )
          .map((linkAddress) => `${address} links ${linkAddress}`),
      )
    }

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining(['/', '/404', '/atlas/components/drawer']),
    )
    expect(footersThatDiffer).toEqual([])
    expect(linksToNoPage).toEqual([])
  })
}

// One test for each part of the build's pages, so that the parts run side by side
for (const part of pagesInParts(SITE_PAGES)) {
  test(`a page has one white control at most, and an entry page none, since it has no main action: every other control is dark, the "Skip to content" link too (${part.name})`, async ({
    page,
  }) => {
    // Arrange
    const whiteControlsOf = new Map<string, string>()

    // Act
    // Each page of the build is opened, since any one of them can have a second white control
    for (const address of part.addresses) {
      await page.goto(address)
      const whiteControls = await page
        .locator('a, button, summary, input, select, textarea, [role="button"]')
        .evaluateAll((controls) =>
          controls
            .filter(
              (control) =>
                getComputedStyle(control).backgroundColor ===
                'rgb(255, 255, 255)',
            )
            .map(
              (control) => `${control.localName}.${control.classList[0] ?? ''}`,
            ),
        )
      whiteControlsOf.set(address, whiteControls.join(', '))
    }
    const pagesWithTwoWhiteControls = [...whiteControlsOf]
      .filter(([, whiteControls]) => whiteControls.includes(', '))
      .map(([address, whiteControls]) => `${address}: ${whiteControls}`)

    // Assert
    expect(SITE_PAGES).toEqual(
      expect.arrayContaining(['/', '/atlas', '/atlas/components/drawer']),
    )
    // The pages the rule is known by, each in the part that opens it: an entry page has no white control, and the home
    // page and the Atlas index each have one, the pill of their main action
    const whiteControlOfKnownPages = [
      ['/atlas/components/drawer', ''],
      ['/', 'a.pill'],
      ['/atlas', 'a.pill'],
    ] as const
    // A part that does not open a page leaves its white controls to the part that does
    for (const [address, expected] of whiteControlOfKnownPages) {
      // The assertion is made where the part has opened the page
      if (whiteControlsOf.has(address)) {
        expect(whiteControlsOf.get(address)).toBe(expected)
      }
    }
    expect(pagesWithTwoWhiteControls).toEqual([])
  })
}

test('the pills of the top bar are dark grey with white words, "Menu" and "GitHub" alike, and the search field a shade darker: no control of the bar is white', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 800 })

  // Act
  await page.goto('/atlas/components/drawer')
  const controls = await page
    .locator('[data-blume-header] :is(a, button):visible')
    .evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element)
        return [
          element.getAttribute('aria-label') ??
            (element instanceof HTMLElement ? element.innerText : ''),
          style.backgroundColor,
          style.color,
        ].join(' | ')
      }),
    )

  // Assert
  expect(controls).toEqual([
    'Design World | rgba(0, 0, 0, 0) | rgb(255, 255, 255)',
    'Menu | rgb(46, 46, 46) | rgb(255, 255, 255)',
    'Search or describe a UI | rgb(34, 34, 34) | rgb(182, 182, 182)',
    'GitHub | rgb(46, 46, 46) | rgb(255, 255, 255)',
  ])
})

test('while "Skip to content" shows, no part of the top bar shows beside it: the site’s name and "Menu", which it lies over, are not painted, and the next Tab reaches the site’s name as before', async ({
  page,
}) => {
  // Arrange
  const partsShowingBesideTheLink: string[] = []
  const focusAfterTheNextTab: string[] = []

  // Act
  // Each width puts other parts of the bar under the link: a phone "Menu" too, a wide window the name alone
  for (const width of [320, 390, 720, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await pressTab(page)
    await expect(
      page.getByRole('link', { name: 'Skip to content' }),
    ).toBeFocused()
    const partsShowing = await page
      .locator('[data-blume-header] :is(a, button)')
      .evaluateAll((parts, focusMarkReach) => {
        const linkBox = document.activeElement?.getBoundingClientRect()
        // Without the link nothing can be said of what lies beside it
        if (linkBox === undefined) {
          return ['no link has the focus']
        }
        return parts
          .filter((part) => {
            const box = part.getBoundingClientRect()
            const isPainted = part.checkVisibility({
              opacityProperty: true,
              visibilityProperty: true,
            })
            return (
              isPainted &&
              box.left < linkBox.right + focusMarkReach &&
              box.right > linkBox.left - focusMarkReach &&
              box.top < linkBox.bottom + focusMarkReach &&
              box.bottom > linkBox.top - focusMarkReach
            )
          })
          .map((part) => (part instanceof HTMLElement ? part.innerText : ''))
      }, FOCUS_MARK_REACH_PX)
    partsShowingBesideTheLink.push(
      ...partsShowing.map((part) => `${width}px: ${part}`),
    )
    await pressTab(page)
    focusAfterTheNextTab.push(
      await page.evaluate((windowWidth) => {
        const focused = document.activeElement
        const words = focused instanceof HTMLElement ? focused.innerText : ''
        const isPainted =
          focused?.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          }) ?? false
        return `${windowWidth}px: ${words}, ${isPainted ? 'painted' : 'not painted'}`
      }, width),
    )
  }

  // Assert
  expect(partsShowingBesideTheLink).toEqual([])
  expect(focusAfterTheNextTab).toEqual([
    '320px: Design World, painted',
    '390px: Design World, painted',
    '720px: Design World, painted',
    '1440px: Design World, painted',
  ])
})

test('a page of the site is white on black with the palette’s greys: #b6b6b6 for its second-level words, #262626 for its hairlines and #181818 for the stage’s panel', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer')
  const colours = await page.evaluate(() => {
    const styleOf = (selector: string): CSSStyleDeclaration | undefined => {
      const element = document.querySelector(selector)
      return element === null ? undefined : getComputedStyle(element)
    }
    return {
      ground: styleOf('body')?.backgroundColor,
      words: styleOf('body')?.color,
      secondLevelWords: styleOf('.entry-facts dt')?.color,
      hairline: styleOf('.entry-section-head')?.borderBottomColor,
      panel: styleOf('.stage-view')?.backgroundColor,
    }
  })

  // Assert
  expect(colours).toEqual({
    ground: 'rgb(0, 0, 0)',
    words: 'rgb(255, 255, 255)',
    secondLevelWords: 'rgb(182, 182, 182)',
    hairline: 'rgb(38, 38, 38)',
    panel: 'rgb(24, 24, 24)',
  })
})

test('a control is a pill and the stage a panel with corners of 22 px', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer')
  const corners = await page.evaluate(() =>
    [
      '.github',
      '[data-blume-search-open]',
      '[data-blume-copy-page]',
      '.stage-tool',
      '.stage-view',
    ].map((selector) => {
      const element = document.querySelector(selector)
      return `${selector} ${element === null ? 'is not there' : getComputedStyle(element).borderTopLeftRadius}`
    }),
  )

  // Assert
  expect(corners).toEqual([
    '.github 999px',
    '[data-blume-search-open] 999px',
    '[data-blume-copy-page] 999px',
    '.stage-tool 999px',
    '.stage-view 22px',
  ])
})

test('the words of a page are set in Albert Sans and the accessibility tree in Geist Mono, and every font file comes from the site itself', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  const fontFiles: URL[] = []
  page.on('request', (request) => {
    // Only the font files are of interest: where each is asked for
    if (request.resourceType() === 'font') {
      fontFiles.push(new URL(request.url()))
    }
  })

  // Act
  await page.goto('/atlas/components/drawer')
  // The specimen in the stage's frame asks for font files too: they are counted from the moment it runs
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page.getByRole('button', { name: 'Accessibility tree' }).click()
  await expect(page.getByLabel('Accessibility tree of Overlay')).toBeVisible()
  const families = await page.evaluate(async () => {
    await document.fonts.ready
    const firstFamilyOf = (selector: string): string => {
      const element = document.querySelector(selector)
      const [firstFamily = ''] =
        element === null ? [] : getComputedStyle(element).fontFamily.split(',')
      // Astro names a family it serves with the family's name and a hash of its files
      return firstFamily.replaceAll(/["']|-[0-9a-f]{16}/gu, '')
    }
    return {
      words: firstFamilyOf('body'),
      title: firstFamilyOf('h1'),
      tree: firstFamilyOf('.stage-tree'),
      loaded: [
        ...new Set(
          [...document.fonts]
            .filter((face) => face.status === 'loaded')
            // Firefox and WebKit give a family's name with its quotation marks, Chromium without
            .map((face) =>
              face.family
                .replaceAll(/["']/gu, '')
                .replace(/-[0-9a-f]{16}.*$/u, ''),
            ),
        ),
      ].toSorted(),
    }
  })
  const siteOrigin = new URL(page.url()).origin
  const fontFilesFromElsewhere = fontFiles
    .filter((file) => file.origin !== siteOrigin)
    .map((file) => file.href)

  // Assert
  expect(families).toEqual({
    words: 'Albert Sans',
    title: 'Albert Sans',
    tree: 'Geist Mono',
    loaded: ['Albert Sans', 'Geist Mono'],
  })
  expect(fontFilesFromElsewhere).toEqual([])
  // The page's two families are the font files Astro serves, the specimen's are files of its own bundle: all of them
  // are files of the build, and the specimen's may be asked for a moment after it reports that it runs
  await expect
    .poll(() =>
      [
        ...new Set(
          fontFiles.map((file) =>
            file.pathname.slice(0, file.pathname.lastIndexOf('/')),
          ),
        ),
      ].toSorted(),
    )
    .toEqual(['/_astro', '/_astro/fonts'])
})

test('the words of a page are set by the type scale: its title at 40 px and its sections at 26 px, a variant’s name at 22 px, each in weight 500 with its tracking, its text to read at 17 px on a line of 1.65 and the links of its top bar at 14 px on a line of 1.4', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer')
  const type = await page.evaluate(() =>
    [
      '#blume-content h1',
      '.entry-section-head h2',
      '.entry-variant h3',
      '#blume-content article > p',
      '[data-blume-header] nav a[aria-current]',
    ].map((selector) => {
      const element = document.querySelector(selector)
      // A part that is not there has no type to report
      if (element === null) {
        return `${selector} is not there`
      }
      const style = getComputedStyle(element)
      return [
        selector,
        style.fontSize,
        // WebKit gives a line height as its float (31.200001px for 31.2px): it is told to a hundredth of a pixel
        style.lineHeight.replace(/^[\d.]+(?=px$)/u, (px) =>
          String(Math.round(Number(px) * 100) / 100),
        ),
        style.letterSpacing,
        style.fontWeight,
      ].join(' | ')
    }),
  )

  // Assert
  expect(type).toEqual([
    '#blume-content h1 | 40px | 44px | -1.2px | 500',
    '.entry-section-head h2 | 26px | 31.2px | -0.52px | 500',
    '.entry-variant h3 | 22px | 28.6px | -0.33px | 500',
    '#blume-content article > p | 17px | 28.05px | normal | 400',
    // The link of the section the page is in, which "you are here" sets heavier
    '[data-blume-header] nav a[aria-current] | 14px | 19.6px | normal | 600',
  ])
})

// A card: protects = a short page is not made to scroll by its own footer (the review's C12: the sidebar was as high as
// the window under the bar, the footer lay under it, so `/changelog` was 865px in a window of 800); fails_when = the
// document is taller than the window, or the footer ends anywhere but at the window's foot; no_claim = a long page,
// which scrolls by its own words.
for (const { width, height, shortPages } of [
  // A page with no page tree and no contents column: `/decisions` (with no pager since #587) is shorter than 1400px
  // (1318px with three decisions, #475)
  { width: 1280, height: 1400, shortPages: ['/decisions'] },
  { width: 1440, height: 1400, shortPages: ['/decisions'] },
  { width: 1920, height: 1400, shortPages: ['/decisions'] },
  // A page with the sidebar alone, and a page with the sidebar and the contents column beside it (from 80rem): a window
  // as high as the footer and the page's words together are, so that the page is the shorter
  {
    width: 1920,
    height: 2200,
    shortPages: ['/changelog', '/atlas/interactions'],
  },
  {
    width: 1440,
    height: 2600,
    shortPages: ['/changelog', '/atlas/interactions'],
  },
]) {
  test(
    `a short page is exactly the window high at ${String(width)} by ${String(height)}: it does not scroll, and its footer ends at the window's foot`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height })

      // Act
      const heights: {
        address: string
        document: number
        footerEnd: number
      }[] = []
      // Each page that is shorter than the window
      for (const address of shortPages) {
        await page.goto(address)
        heights.push(
          await page.evaluate((pageAddress) => {
            const footer = document.querySelector('[data-blume-footer]')
            return {
              address: pageAddress,
              document: document.documentElement.scrollHeight,
              footerEnd: Math.round(
                footer?.getBoundingClientRect().bottom ?? 0,
              ),
            }
          }, address),
        )
      }

      // Assert
      expect(heights).toEqual(
        shortPages.map((address) => ({
          address,
          document: height,
          footerEnd: height,
        })),
      )
    },
  )
}

// A card: protects = no empty "On this page" disclosure above the title of a page with no headings, and the page's
// action still reachable (the review's C8: a 46px disclosure that held only "Copy page" pushed the title down);
// fails_when = the disclosure comes back, or the action has no place once it is gone; no_claim = the look of the action.
for (const width of [390, 768, 1100]) {
  test(`at ${String(width)}px a page with no headings has no "On this page" disclosure above its title, and its "Copy page" stands at the end of the page`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 900 })

    // Act
    // An area's index: a title, one sentence and its entries, with no heading between
    await page.goto('/atlas/interactions')
    const summaries = await page
      .locator('#blume-content details > summary')
      .allInnerTexts()
    const action = page.locator(
      '#blume-content [data-blume-page-actions-mount] [data-blume-copy-page]',
    )

    // Assert
    expect(summaries.filter((text) => text.includes('On this page'))).toEqual(
      [],
    )
    await expect(action).toBeVisible()
    await expect(action).toHaveText(/Copy page/u)
    // The page's end holds it: it stands under the list of entries, which comes after the title
    const titleBottom = await page
      .getByRole('heading', { level: 1, name: 'Interactions' })
      .evaluate((heading) => heading.getBoundingClientRect().bottom)
    const actionTop = await action.evaluate(
      (element) => element.getBoundingClientRect().top,
    )
    expect(actionTop).toBeGreaterThan(titleBottom)
  })
}

test('a page with headings keeps its "On this page" disclosure below 1280px, and an entry page keeps its own "Copy page" where its page puts it', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 768, height: 900 })

  // Act
  await page.goto('/about')
  const summariesOfAPageWithHeadings = await page
    .locator('#blume-content details > summary')
    .allInnerTexts()
  await page.goto('/atlas/components/drawer')
  const copyPage = page.getByRole('button', { name: 'Copy page' })
  const copyPageIsInsideTheEntryActions = await copyPage.evaluate(
    (button) => button.closest('.entry-actions') !== null,
  )

  // Assert
  expect(
    summariesOfAPageWithHeadings.filter((text) =>
      text.includes('On this page'),
    ),
  ).toHaveLength(1)
  expect(copyPageIsInsideTheEntryActions).toBe(true)
})
