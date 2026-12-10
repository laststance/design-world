import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'

/** The eight specimen pages of the layout group, which this file operates. */
const GROUPED = '/specimens/sidebar-layout--grouped-collapsible-sidebar'
const TINTED = '/specimens/sidebar-layout--tinted-tab-sidebar'
const HERO = '/specimens/sidebar-layout--source-list-hero-action'
const CATALOGUE = '/specimens/card-grid--catalogue-with-category-rail'
const DOCS = '/specimens/holy-grail-layout--docs-three-column'
const LAUNCHER = '/specimens/dashboard--launcher-home'
const TABLE = '/specimens/data-table--tabbed-selectable-table'
const LIST = '/specimens/list--resource-list-with-undo'
const ALL_PAGES = [
  GROUPED,
  TINTED,
  HERO,
  CATALOGUE,
  DOCS,
  LAUNCHER,
  TABLE,
  LIST,
] as const

/** The windows the specimens must hold in without a sideways scroll: the stage's narrowest, a phone, a tablet and a laptop. */
const WIDTHS = [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads how far the page and its main area reach past their windows.
 *
 * @param page - The page with a specimen open.
 * @returns The sideways overflow in pixels, at most 0 for a page that fits.
 */
async function overflowOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

/**
 * Asserts that axe finds nothing on the page as it stands, so that each state a test reaches is judged and not only the
 * state the page arrives in.
 *
 * @param page - The page in the state to judge.
 */
async function expectNoViolations(page: Page): Promise<void> {
  const results = await axeResultsOf(page)
  expect(results.violations).toEqual([])
}

/** A phone as a test uses it: its page, which the test closes with {@link Phone.close}. */
interface Phone {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the phone's browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen on a phone: a Chromium whose one pointer is a touch screen, a mobile browser and a narrow window.
 *
 * @param baseURL - Where the suite's server answers.
 * @param address - The specimen page's address.
 * @returns The phone.
 */
async function openOnPhone(
  baseURL: string | undefined,
  address: string,
): Promise<Phone> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

// Each page holds in each window without a sideways scroll, and axe finds nothing in it on arrival
for (const address of ALL_PAGES) {
  // Each window gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await overflowOf(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      await expectNoViolations(page)
    })
  }
}

// With a mouse every control reaches 40 px each way
for (const address of ALL_PAGES) {
  test(`${address} offers a hit area of 40 by 40 px for every control with a mouse`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSpecimen(page, address)

    // Act
    const areas = await measureHitAreas(page.locator('html'), { minimum: 40 })

    // Assert
    expect(areas.length).toBeGreaterThan(0)
    expect(
      areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
    ).toEqual([])
  })
}

// Under a finger every control reaches 44 px each way
for (const address of ALL_PAGES) {
  test(`${address} offers a hit area of 44 by 44 px for every control on a touch phone @chromium`, async ({
    baseURL,
  }) => {
    // Arrange
    const phone = await openOnPhone(baseURL, address)

    // Act
    const areas = await measureHitAreas(phone.page.locator('html'))
    const overflowPx = await overflowOf(phone.page)
    await phone.close()

    // Assert
    expect(areas.length).toBeGreaterThan(0)
    expect(
      areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
    ).toEqual([])
    expect(overflowPx).toBeLessThanOrEqual(0)
  })
}

test('grouped sidebar opens a second group in place, marks the chosen page in the breadcrumb and has no violation with the group open or the switcher menu open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, GROUPED)
  const registry = page.getByRole('button', { name: 'Registry' })

  // Act
  await registry.click()
  await expect(registry).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('link', { name: 'Tokens' }).click()
  const crumb = page.getByRole('navigation', { name: 'Breadcrumb' })
  await expectNoViolations(page)
  await page.getByRole('button', { name: /Brindle Labs/u }).click()
  await expect(
    page.getByRole('menuitemradio', { name: 'Alder Yard' }),
  ).toBeVisible()
  await expectNoViolations(page)
  await page.getByRole('menuitemradio', { name: 'Alder Yard' }).click()

  // Assert
  await expect(crumb.locator('[aria-current="page"]')).toHaveText('Tokens')
  await expect(page.getByRole('link', { name: 'Tokens' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('button', { name: /Alder Yard/u })).toBeVisible()
})

test('grouped sidebar hides with its toggle and keeps the toggle on the Tab path, and the breadcrumb brings it back at its level', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, GROUPED)
  const toggle = page.getByRole('button', { name: 'Hide sidebar' })

  // Act
  await toggle.click()
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeHidden()
  await expectNoViolations(page)
  await page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('button', { name: 'Pipelines' })
    .click()

  // Assert
  await expect(
    page.getByRole('navigation', { name: 'Workspace' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hide sidebar' })).toBeVisible()
})

test('grouped sidebar lies over the page on a phone, starts shut, opens with the toggle and goes back on Escape with the focus on the toggle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, GROUPED)
  const sidebar = page.getByRole('navigation', { name: 'Workspace' })

  // Act
  await expect(sidebar).toBeHidden()
  await page.getByRole('button', { name: 'Show sidebar' }).click()
  await expect(sidebar).toBeVisible()
  await expectNoViolations(page)
  await page.getByRole('link', { name: 'Runs' }).focus()
  await page.keyboard.press('Escape')

  // Assert
  await expect(sidebar).toBeHidden()
  await expect(page.getByRole('button', { name: 'Show sidebar' })).toBeFocused()
})

test('tinted tabs switch space by the dots, open a tab from a typed address and hand the focus to the show button when the sidebar hides', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TINTED)

  // Act
  await page.getByRole('radio', { name: 'Home' }).check()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Photos')
  await page.getByLabel('Address').fill('Tide tables')
  await page.getByLabel('Address').press('Enter')
  await expectNoViolations(page)
  await page.getByRole('button', { name: 'Hide sidebar' }).click()

  // Assert
  await expect(page.getByRole('button', { name: 'Show sidebar' })).toBeFocused()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Tide tables',
  )
  await expectNoViolations(page)
})

test('tinted tabs open and fold a folder and mark the chosen tab as current', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TINTED)
  const folder = page.getByRole('button', { name: 'References' })

  // Act
  await folder.click()
  await page.getByRole('button', { name: 'Spec sheet' }).click()

  // Assert
  await expect(folder).toHaveAttribute('aria-expanded', 'true')
  await expect(
    page.getByRole('button', { name: 'Spec sheet' }),
  ).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Spec sheet')
})

test('the round button of the hero runs a scan with a ring, says what it found and offers Again, with no violation while it runs', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, HERO)

  // Act
  await page.getByRole('button', { name: 'Scan', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expectNoViolations(page)

  // Assert
  await expect(page.getByRole('status')).toHaveText('3.2 GB can go', {
    timeout: 6_000,
  })
  await expect(page.getByRole('button', { name: 'Again' })).toBeVisible()
})

test('choosing a destination of the source list changes the greeting and the verb of the round button and puts a run away', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, HERO)
  await page.getByRole('button', { name: 'Scan', exact: true }).click()

  // Act
  await page.getByRole('button', { name: 'Privacy' }).click()

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Keep traces short',
  )
  await expect(
    page.getByRole('button', { name: 'Check', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Privacy' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('the round button straddles the lower edge of the window of the hero', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, HERO)

  // Act
  const button = await page
    .getByRole('button', { name: 'Scan', exact: true })
    .boundingBox()
  const windowBox = await page
    .getByRole('navigation', { name: 'Tools' })
    .locator('..')
    .boundingBox()
  const buttonTop = button?.y ?? 0
  const buttonBottom = buttonTop + (button?.height ?? 0)
  const windowBottom = (windowBox?.y ?? 0) + (windowBox?.height ?? 0)

  // Assert
  expect(buttonTop).toBeLessThan(windowBottom)
  expect(buttonBottom).toBeGreaterThan(windowBottom)
})

test('the catalogue narrows to a category, counts what is left and goes back to the first page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, CATALOGUE)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText('Page 2 of 5')).toBeVisible()

  // Act
  await page.getByRole('radio', { name: 'Security' }).check()

  // Assert
  await expect(page.getByRole('status')).toContainText('14 connectors')
  await expect(page.getByText('Page 1 of 1')).toBeVisible()
  await expectNoViolations(page)
})

test('the catalogue says when nothing matches the search, offers to clear it and has no violation in that state', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, CATALOGUE)

  // Act
  await page.getByRole('searchbox', { name: 'Search connectors' }).fill('zzzz')

  // Assert
  await expect(
    page
      .getByRole('region', { name: 'Connector results' })
      .getByText('No connector matches "zzzz".'),
  ).toBeVisible()
  await expect(page.getByRole('status')).toContainText('0 connectors')
  await expectNoViolations(page)
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByRole('status')).toContainText('112 connectors')
})

test('only the grid of the catalogue scrolls: the heading, the search and the pager keep their places', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 420 })
  await openSpecimen(page, CATALOGUE)
  const heading = page.getByRole('heading', { name: 'Connectors' })
  const pager = page.getByRole('navigation', { name: 'Pages' })
  const headingBefore = await heading.boundingBox()
  const pagerBefore = await pager.boundingBox()

  // Act
  await page
    .getByRole('region', { name: 'Connector results' })
    .evaluate((element) => {
      element.scrollTop = 200
    })

  // Assert
  expect(await heading.boundingBox()).toEqual(headingBefore)
  expect(await pager.boundingBox()).toEqual(pagerBefore)
  expect(
    await page
      .getByRole('region', { name: 'Connector results' })
      .evaluate((element) => element.scrollTop),
  ).toBeGreaterThan(0)
})

test('every card of a page of the catalogue is as tall as the next', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, CATALOGUE)

  // Act
  const heights = await page
    .locator('li:has(> button)')
    .evaluateAll((items) => [
      ...new Set(items.map((item) => item.getBoundingClientRect().height)),
    ])

  // Assert
  expect(heights).toHaveLength(1)
})

test('the docs layout stands the tree, the article and the outline side by side from 896 px, with the article first in the source order', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, DOCS)

  // Act
  const tree = await page
    .getByRole('navigation', { name: 'Manual' })
    .boundingBox()
  const article = await page.getByRole('article').boundingBox()
  const outline = await page
    .getByRole('navigation', { name: 'On this page' })
    .boundingBox()
  const isArticleFirst = await page.evaluate(() => {
    const main = document.querySelector('main')
    const tree = document.querySelector('nav[aria-label="Manual"]')
    return Boolean(
      main &&
      tree &&
      (tree.compareDocumentPosition(main) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
        0,
    )
  })

  // Assert
  expect((tree?.x ?? 0) < (article?.x ?? 0)).toBe(true)
  expect((article?.x ?? 0) < (outline?.x ?? 0)).toBe(true)
  expect(isArticleFirst).toBe(true)
})

test('the outline of the docs layout follows the scroll and names the heading being read', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, DOCS)
  const outline = page.getByRole('navigation', { name: 'On this page' })
  await expect(outline.locator('[aria-current="location"]')).toHaveText(
    'Why the first import is marked',
  )

  // Act
  await page.locator('main').evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })

  // Assert
  await expect(outline.locator('[aria-current="location"]')).toHaveText(
    'Checking the result',
  )
  await expectNoViolations(page)
})

test('the docs layout opens and folds a group of the tree and marks the current page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, DOCS)
  const history = page.getByRole('button', { name: 'History' })

  // Act
  await history.click()

  // Assert
  await expect(history).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('link', { name: 'Marks' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Adopting an existing ledger' }).first(),
  ).toHaveAttribute('aria-current', 'page')
})

test('on a narrow window the tree of the docs layout folds into a button, opens over the article, and Escape puts it away', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, DOCS)
  const tree = page.getByRole('navigation', { name: 'Manual' })
  await expect(tree).toBeHidden()

  // Act
  await page.getByRole('button', { name: 'Manual' }).click()
  await expect(tree).toBeVisible()
  await expectNoViolations(page)
  await page.getByRole('button', { name: 'History' }).focus()
  await page.keyboard.press('Escape')

  // Assert
  await expect(tree).toBeHidden()
  await page.getByRole('button', { name: 'On this page' }).click()
  await expect(
    page.getByRole('navigation', { name: 'On this page' }),
  ).toBeVisible()
  await expectNoViolations(page)
})

test('two paragraphs of the docs article in a row stand 16px apart at every width', async ({
  page,
}) => {
  // Arrange
  const found: number[] = []

  // The stage's phone window, a phone, a tablet and a laptop
  for (const { width, height } of WIDTHS) {
    await page.setViewportSize({ width, height })
    await openSpecimen(page, DOCS)

    // Act
    const gap = await page.evaluate(() => {
      const first = [...document.querySelectorAll('article > p')].find(
        (paragraph) => paragraph.textContent.startsWith('The mark is kept'),
      )
      const next = first?.nextElementSibling
      // The mark's paragraph is followed by the paragraph about several ledgers
      if (first === undefined || next === null || next === undefined) {
        throw new Error('the two paragraphs are not in the article')
      }
      return (
        next.getBoundingClientRect().top - first.getBoundingClientRect().bottom
      )
    })
    found.push(gap)
  }

  // Assert
  expect(found).toEqual([16, 16, 16, 16])
})

test('the panel that the docs layout opens over the article has an edge of its own below 896 px: a lighter ground, a rule of 2px and a dimmed article', async ({
  page,
}) => {
  // Arrange
  // Reduced motion shows the dimmed article at once, so that no fade is read half way
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, DOCS)

  // Act
  await page.getByRole('button', { name: 'On this page' }).click()
  const looks = await page.evaluate(() => {
    const panel = document.querySelector('nav[aria-label="On this page"]')
    const article = document.querySelector('main')
    // Both stand in the screen once the panel is open
    if (panel === null || article === null) {
      throw new Error('the screen has no panel or no article')
    }
    const edge = getComputedStyle(panel)
    return {
      panelGround: edge.backgroundColor,
      articleGround: getComputedStyle(article).backgroundColor,
      rule: edge.borderBottomWidth,
      articleFilter: getComputedStyle(article).filter,
    }
  })

  // Assert
  expect(looks.panelGround).not.toBe(looks.articleGround)
  expect(looks.rule).toBe('2px')
  expect(looks.articleFilter).toBe('brightness(0.5)')
})

test('the callouts of the docs layout say their weight in words: a note and a warning with its label', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, DOCS)

  // Act
  const notes = page.getByRole('note')

  // Assert
  await expect(notes).toHaveCount(2)
  await expect(notes.nth(0)).toContainText('Note:')
  await expect(notes.nth(1)).toContainText('Warning')
})

test('the launcher stars an app with a pressed toggle and says so, and takes the star away again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LAUNCHER)
  const star = page.getByRole('button', { name: 'Star Inkwell' })

  // Act
  await star.click()

  // Assert
  await expect(star).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status')).toHaveText(
    'Inkwell added to your starred apps.',
  )
  await expectNoViolations(page)
  await star.click()
  await expect(star).toHaveAttribute('aria-pressed', 'false')
})

test('the launcher shows one part of the page for each tab and all of it on Home', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LAUNCHER)
  await expect(page.getByRole('heading', { name: 'Recent apps' })).toBeVisible()

  // Act
  await page.getByRole('tab', { name: 'Files' }).click()

  // Assert
  await expect(
    page.getByRole('heading', { name: 'Recent files' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent apps' })).toBeHidden()
  await expectNoViolations(page)
})

test('the launcher opens a row of its navigation in place and keeps the count chip', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LAUNCHER)
  const apps = page.getByRole('button', { name: /^Apps/u })

  // Act
  await apps.click()

  // Assert
  await expect(apps).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('link', { name: 'Recent apps' })).toBeVisible()
  await expect(apps).toContainText('3')
})

test("the launcher's sidebar lies over the page on a phone and goes back on Escape with the focus on the toggle", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, LAUNCHER)
  const sidebar = page.getByRole('navigation', { name: 'Main' })
  await expect(sidebar).toBeHidden()

  // Act
  await page.getByRole('button', { name: 'Show sidebar' }).click()
  await expect(sidebar).toBeVisible()
  await expectNoViolations(page)
  await page.getByRole('searchbox', { name: 'Search the suite' }).focus()
  await page.keyboard.press('Escape')

  // Assert
  await expect(sidebar).toBeHidden()
  await expect(page.getByRole('button', { name: 'Show sidebar' })).toBeFocused()
})

test('the table shows the dash in its header box while some rows are ticked, and ticks all rows when the header box is pressed', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TABLE)
  const header = page.getByRole('checkbox', {
    name: 'Select all tasks in this tab',
  })

  // Act
  await page.getByRole('checkbox', { name: 'Select Cover sheet' }).check()

  // Assert
  expect(
    await header.evaluate((input: HTMLInputElement) => input.indeterminate),
  ).toBe(true)
  await expectNoViolations(page)
  await header.check()
  await expect(
    page.getByRole('checkbox', { name: 'Select Annex of drawings' }),
  ).toBeChecked()
  expect(
    await header.evaluate((input: HTMLInputElement) => input.indeterminate),
  ).toBe(false)
})

test('a tab of the table carries its count and shows only the rows of its status', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TABLE)

  // Act
  await page.getByRole('tab', { name: /Blocked/u }).click()

  // Assert
  await expect(page.getByRole('tab', { name: /Blocked/u })).toContainText('3')
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await expectNoViolations(page)
})

test('the Up and Down keys on a drag handle move the row and leave the focus on the handle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TABLE)
  const handle = page.getByRole('button', { name: 'Reorder Contents page' })

  // Act
  await handle.focus()
  await page.keyboard.press('ArrowUp')

  // Assert
  await expect(page.locator('tbody tr').first()).toContainText('Contents page')
  await expect(handle).toBeFocused()
  await expect(page.getByRole('status')).toContainText(
    'Contents page moved up to place 1 of 9.',
  )
})

test('a row dragged by its handle with the mouse takes the place of the row it is dragged over', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TABLE)
  const handle = await page
    .getByRole('button', { name: 'Reorder One-page summary' })
    .boundingBox()
  const target = await page
    .getByRole('button', { name: 'Reorder Cover sheet' })
    .boundingBox()

  // Act
  await page.mouse.move((handle?.x ?? 0) + 20, (handle?.y ?? 0) + 20)
  await page.mouse.down()
  await page.mouse.move((target?.x ?? 0) + 20, (target?.y ?? 0) + 20, {
    steps: 8,
  })
  await page.mouse.up()

  // Assert
  await expect(page.locator('tbody tr').first()).toContainText(
    'One-page summary',
  )
})

test('the Columns menu hides a column of the table and stays open for the next choice, and the table and its menu have no violation', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TABLE)

  // Act
  await page.getByRole('button', { name: 'Columns' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Owner' }).click()
  await expectNoViolations(page)

  // Assert
  await expect(page.getByRole('columnheader', { name: 'Owner' })).toBeHidden()
  await expect(
    page.getByRole('menuitemcheckbox', { name: 'Spent' }),
  ).toBeVisible()
})

test('the menu of a row marks it done and drops it from a tab that shows another status', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, TABLE)
  await page.getByRole('tab', { name: /Blocked/u }).click()

  // Act
  await page
    .getByRole('button', { name: 'Actions for Risks and answers' })
    .click()
  await expectNoViolations(page)
  await page.getByRole('menuitem', { name: 'Mark as done' }).click()

  // Assert
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await expect(page.getByRole('tab', { name: /Blocked/u })).toContainText('2')
})

test('removing a row of the list takes it away at once with no question, keeps the focus in the list, offers Undo, and Undo brings the row back in its place', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LIST)
  const row = page.getByRole('link', { name: /A short history of signage/u })

  // Act
  await page
    .getByRole('button', {
      name: 'Remove A short history of signage from Reading',
    })
    .click()
  await expect(row).toHaveCount(0)
  // The focus goes to the Remove button of the next row, in the list, and never to Undo in the foot, which scrolled the window
  await expect(
    page.getByRole('button', {
      name: 'Remove Paper weights compared from Reading',
    }),
  ).toBeFocused()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expectNoViolations(page)
  await page.getByRole('button', { name: 'Undo' }).click()

  // Assert
  await expect(row).toBeVisible()
  await expect(row).toBeFocused()
  const titles = await page
    .getByRole('region', { name: 'Resources' })
    .locator('section')
    .first()
    .locator('li > a > span:first-child')
    .allTextContents()
  expect(titles.slice(0, 3)).toEqual([
    'Notes on tide tables',
    'A short history of signage',
    'Paper weights compared',
  ])
})

test('the message of a removal goes after eight seconds and is held while the pointer is on it', async ({
  page,
}) => {
  // Arrange
  await page.clock.install()
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LIST)
  await page
    .getByRole('button', { name: 'Remove Print order form from Tools' })
    .click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeVisible()

  // Act
  await undo.hover()
  await page.clock.fastForward(12_000)
  await expect(undo).toBeVisible()
  await page.mouse.move(5, 5)
  await page.clock.fastForward(9_000)

  // Assert
  await expect(undo).toBeHidden()
})

test("the edit dialog of a row starts with the focus in the note, saves a new note and goes back to the row's Edit button", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LIST)
  const edit = page.getByRole('button', {
    name: 'Edit Paper weights compared in Reading',
  })

  // Act
  await edit.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Edit resource' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Note')).toBeFocused()
  await expectNoViolations(page)
  await dialog.getByLabel('Note').fill('for the print run')
  await dialog.getByRole('button', { name: 'Save' }).click()

  // Assert
  await expect(dialog).toBeHidden()
  await expect(
    page.getByRole('link', { name: /Paper weights compared/u }),
  ).toContainText('for the print run')
  await expect(edit).toBeFocused()
})

test('the menu of a section deletes it with Undo and not a question, and an empty section is a dashed zone with words', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LIST)
  await expect(
    page
      .getByRole('region', { name: 'Resources' })
      .getByText('Nothing in Archive yet.'),
  ).toBeVisible()

  // Act
  await page
    .getByRole('button', { name: 'Actions for the section Tools' })
    .click()
  await expectNoViolations(page)
  await page.getByRole('menuitem', { name: 'Delete section' }).click()
  await expect(page.getByRole('heading', { name: 'Tools' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()

  // Assert
  await expect(page.getByRole('heading', { name: 'Tools' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Print order form/u }),
  ).toBeVisible()
})

test('the add popover lists the sources at its start and the results at its end, adds one result once and has no violation open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LIST)

  // Act
  await page.getByRole('button', { name: 'Add resource' }).click()
  const popover = page.getByRole('dialog', { name: 'Add a resource' })
  await expect(popover).toBeVisible()
  await expectNoViolations(page)
  await popover.getByRole('button', { name: 'Saved pages' }).click()
  await popover.getByRole('button', { name: 'Add Poster size guide' }).click()

  // Assert
  await expect(
    popover.getByRole('button', { name: 'Added Poster size guide' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('link', { name: /Poster size guide/u }),
  ).toBeVisible()
})

test("the buttons of a row show with the keyboard's focus and name the list they act on", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, LIST)
  const row = page
    .getByRole('listitem')
    .filter({ hasText: 'Lettering practice sheet' })
  const remove = page.getByRole('button', {
    name: 'Remove Lettering practice sheet from Reading',
  })

  // Act
  await expect(remove)
    .toHaveCSS('opacity', '1', { timeout: 1 })
    .catch(() => undefined)
  await remove.focus()

  // Assert
  await expect(row.locator('div').filter({ has: remove }).first()).toHaveCSS(
    'opacity',
    '1',
  )
  await expect(remove).toBeFocused()
})

/**
 * Reads where the catalogue's count stands from its heading's box.
 *
 * @param page - The page with the catalogue open.
 * @returns The distances in px, rounded, from the heading's end, start, top and bottom to the count's start and top.
 */
async function countPlaceOf(page: Page): Promise<{
  fromHeadingEnd: number
  fromHeadingStart: number
  fromHeadingTop: number
  fromHeadingBottom: number
}> {
  return page.evaluate(() => {
    const heading = document.querySelector('h1')
    const count = document.querySelector('[role="status"]')
    // A catalogue without its heading or its count is a fault of the page
    if (heading === null || count === null) {
      throw new Error('The catalogue has no heading or no count.')
    }
    const headingBox = heading.getBoundingClientRect()
    const countBox = count.getBoundingClientRect()
    return {
      fromHeadingEnd: Math.round(countBox.left - headingBox.right),
      fromHeadingStart: Math.round(countBox.left - headingBox.left),
      fromHeadingTop: Math.round(countBox.top - headingBox.top),
      fromHeadingBottom: Math.round(countBox.top - headingBox.bottom),
    }
  })
}

// A tablet, the stage's laptop window and a laptop
for (const width of [768, 936, 1280]) {
  // protects=the count of the catalogue follows its heading 16px after it, its 20px line in the middle of the heading's 28px (pr563-dr-107, pr563-wd-105, pr563-mi-106); fails_when=the room held for the press sentence is pushed to the end of the row and the count's words float in its middle, 528px from the heading at 1280; no_claim=the press sentence, whose room press-keeps-place.spec.ts holds
  test(`the catalogue's count stands 16px after its heading at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 720 })
    await openSpecimen(page, CATALOGUE)

    // Act
    const place = await countPlaceOf(page)

    // Assert
    await expect(page.getByRole('status')).toHaveText('112 connectors')
    expect(place.fromHeadingEnd).toBe(16)
    expect(place.fromHeadingTop).toBe(4)
  })
}

// The stage's phone window and a phone
for (const width of [342, 390]) {
  // protects=on a phone the count of the catalogue stands right under its heading, at its start; fails_when=the count leaves the heading's start or a gap opens between them; no_claim=the wider windows, where the count stands beside the heading
  test(`the catalogue's count stands right under its heading at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 720 })
    await openSpecimen(page, CATALOGUE)

    // Act
    const place = await countPlaceOf(page)

    // Assert
    await expect(page.getByRole('status')).toHaveText('112 connectors')
    expect(place.fromHeadingStart).toBe(0)
    expect(place.fromHeadingBottom).toBe(4)
  })
}

// protects=a search that empties the catalogue leaves the count alone in its status, with no press of a card the list no longer shows (pr563-dr-108); fails_when=the status still says "0 connectors. Pressed Birch Funnel; its page would open here."; no_claim=Clear search, which another test presses
test('a search that empties the catalogue after a press of a card leaves the status counting 0 connectors and nothing else', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, CATALOGUE)
  await page.getByRole('button', { name: 'Birch Funnel' }).click()
  await expect(page.getByRole('status')).toHaveText(
    '112 connectors. Pressed Birch Funnel; its page would open here.',
  )

  // Act
  await page.getByRole('searchbox', { name: 'Search connectors' }).fill('zzzz')

  // Assert
  await expect(page.getByRole('status')).toHaveText('0 connectors')
})
