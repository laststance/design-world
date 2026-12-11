import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/** The hosted build (`pnpm build:hosted`), the one build with a base address, which alone writes a sitemap. */
const HOSTED_OUTPUT = fileURLToPath(
  new URL('../../.hosted-build/dist/', import.meta.url),
)

/** The page decision's own address: its article with the contents beside it. */
const PAGE_DECISION_ADDRESS = '/decisions/contents-beside-or-sections-folded'

/** The page decision's second layout: the same article with its sections folded, at an address of its own. */
const FOLDED_LAYOUT_ADDRESS =
  '/decisions/contents-beside-or-sections-folded/accordion--help-list'

test('the decision page reads from the top: its title, the question, each variant with when to choose it, the stage with its switch, then its checks', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/decisions/drawer-over-or-beside')
  const readingOrder = await page
    .locator(
      'h1, #question, .decision-choose tbody tr, [role="tablist"], .first-screen-side .first-screen-label',
    )
    .evaluateAll((parts) =>
      parts
        .filter((part) => part.checkVisibility())
        // The words a reader sees
        .map((part) =>
          (part instanceof HTMLElement ? part.innerText : '')
            .replaceAll(/\s+/gu, ' ')
            .trim(),
        ),
    )

  // Assert
  expect(readingOrder).toEqual([
    'A drawer over the page or beside it?',
    'Does the page behind the drawer stay usable while the drawer is open?',
    'Overlay The details are one task to finish or put away, and the reader needs nothing from the list meanwhile.',
    'Push The reader goes back and forth between the list and the details: compares rows, or edits one row while reading the others.',
    'Overlay Push',
    'Checks 6 checks',
  ])
})

test('a decision page stands in the site’s frame at the whole width: the site’s one top bar, no page tree beside it, a body up to 1180 px wide in the middle, and the footer’s licence line', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/decisions/drawer-over-or-beside')
  const frame = await page.evaluate(() => {
    const body = document.querySelector('[data-decision-page]')
    const box = body?.getBoundingClientRect()
    return {
      topBars: document.querySelectorAll('header').length,
      siteNameInTheBar:
        document.querySelector('header a[href="/"]')?.textContent.trim() ??
        null,
      isPageTreeShown:
        document.querySelector('[data-blume-nav-drawer]')?.checkVisibility() ??
        false,
      isPathAboveThePageShown:
        document
          .querySelector('#blume-content > nav:first-child')
          ?.checkVisibility() ?? false,
      bodyWidthPx: box?.width,
      roomAtTheLeftPx: box?.left,
      roomAtTheRightPx: box ? innerWidth - box.right : undefined,
      footerLine:
        document
          .querySelector('[data-blume-footer]')
          ?.textContent.includes(
            'Design World · content CC BY 4.0 · code MIT',
          ) ?? false,
    }
  })

  // Assert
  expect(frame).toEqual({
    topBars: 1,
    siteNameInTheBar: 'Design World',
    isPageTreeShown: false,
    isPathAboveThePageShown: false,
    bodyWidthPx: 1180,
    roomAtTheLeftPx: 130,
    roomAtTheRightPx: 130,
    footerLine: true,
  })
})

test('the stage of the decision page switches between the two variants it compares, and the frame and the address follow the one on the stage', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/decisions/drawer-over-or-beside')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.getByRole('tab', { name: 'Push' }).click()
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Assert
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute(
    'src',
    /^\/specimens\/drawer--push\?/u,
  )
  expect(new URL(page.url()).search).toBe('?variant=drawer--push')
})

test('a decision page opens on the variant its address names', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/decisions/drawer-over-or-beside?variant=drawer--push')

  // Assert
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.locator('html')).toHaveAttribute(
    'data-entry-variant',
    'drawer--push',
  )
})

test('the first screen of the decision page has no Used for of its own, and no control that copies: its side column lists the six checks, all of them', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/decisions/drawer-over-or-beside')
  const side = page.locator('.first-screen-side')

  // Assert
  await expect(side.getByText('Used for')).toHaveCount(0)
  await expect(side.locator('.first-screen-checks li')).toHaveCount(6)
  await expect(side.getByRole('link')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Copy/u })).toHaveCount(1)
})

test('"Report a problem" on the decision page opens a new GitHub issue that names the page, and "Copy page" copies the page’s Markdown copy', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions/drawer-over-or-beside')
  const markdownCopy = await (
    await page.request.get('/decisions/drawer-over-or-beside.md')
  ).text()

  // Act
  const reportAddress = await page
    .getByRole('link', { name: 'Report a problem' })
    .getAttribute('href')
  await page.getByRole('button', { name: 'Copy page' }).click()
  await expect(page.getByRole('button', { name: 'Copied!' })).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(reportAddress).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20A%20drawer%20over%20the%20page%20or%20beside%20it%3F&body=Page%3A%20%2Fdecisions%2Fdrawer-over-or-beside%0A%0AWhat%20is%20wrong%3A%0A',
  )
  expect(
    copied.startsWith('---\ntitle: A drawer over the page or beside it?\n'),
  ).toBe(true)
  expect(copied.trimEnd()).toBe(markdownCopy.trimEnd())
})

test('the contents of the decision page list the article’s sections and then Read and Used for, each link leads to a heading of the page, and from 64rem they stay in view while the page scrolls', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/decisions/drawer-over-or-beside')
  const contents = page.getByRole('navigation', { name: 'On this page' })

  // Act
  await page.locator('#what-does-not-differ').scrollIntoViewIfNeeded()
  // The page scrolls by its own call: an iPhone and an iPad have no mouse wheel (mobile WebKit takes none)
  await page.evaluate(() => {
    scrollBy(0, 300)
  })
  // One resolve of the nav reads everything. Playwright 1.65's Firefox (Firefox 159) crashes the page ("Page crashed")
  // when an element's reflected ARIA property (`ariaLabelledByElements`) is read from two JS worlds: Mozilla bug 2090055,
  // Playwright issue 43967, fixed in Playwright 1.66. A role+name locator that the nav's `aria-labelledby` names reads it
  // in Playwright's world each time it resolves, and a second resolve after a child locator ran crashed the page.
  const read = await contents.evaluate(async (nav) => {
    // Wait for the sticky contents to settle at their place, as long as `expect.poll` waits (five seconds)
    const deadline = Date.now() + 5000
    // One frame at a time, until the contents stand at their place or the time is out
    while (
      Math.round(nav.getBoundingClientRect().top) !== 88 &&
      Date.now() < deadline
    ) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    // The ratio of the contents that shows in the viewport, as `toBeInViewport` reads it: an IntersectionObserver
    // counts what an ancestor clips, which a bounding box does not
    const ratio = await new Promise<number>((resolve) => {
      const observer = new IntersectionObserver((entries) => {
        resolve(entries[0]?.intersectionRatio ?? 0)
        observer.disconnect()
      })
      observer.observe(nav)
      // Firefox calls the observer back only when a frame is drawn
      requestAnimationFrame(() => undefined)
    })
    return {
      // Every link of the contents: an anchor, or what an author gave the role of one, as `getByRole('link')` found them
      links: [...nav.querySelectorAll('a, [role="link"]')].map((anchor) => [
        anchor.textContent.trim(),
        anchor.getAttribute('href'),
        document
          .querySelector(anchor.getAttribute('href') ?? ':not(*)')
          ?.tagName.toLowerCase() ?? null,
      ]),
      top: Math.round(nav.getBoundingClientRect().top),
      ratio,
    }
  })

  // Assert
  expect(read.links).toEqual([
    ['Over the page', '#over-the-page', 'h2'],
    ['Beside the page', '#beside-the-page', 'h2'],
    ['Side by side', '#side-by-side', 'h2'],
    ['What does not differ', '#what-does-not-differ', 'h2'],
    ['Read', '#read', 'h2'],
    ['Used for', '#used-for', 'h2'],
  ])
  expect(read.top).toBe(88)
  expect(read.ratio).toBeGreaterThan(0)
})

test('the decision page compares its variants in two tables: when to choose each, above the stage, and aspect by aspect in the article', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions/drawer-over-or-beside')

  // Act
  const tables = await page
    .locator('[data-decision-page] table')
    .evaluateAll((found) =>
      found.map((table) => ({
        headers: [...table.querySelectorAll('thead th')].map((cell) =>
          cell.textContent.trim(),
        ),
        firstCells: [...table.querySelectorAll('tbody tr')].map(
          (row) => row.firstElementChild?.textContent.trim() ?? '',
        ),
      })),
    )

  // Assert
  expect(tables).toEqual([
    { headers: ['Choose', 'When'], firstCells: ['Overlay', 'Push'] },
    {
      headers: ['Aspect', 'Overlay', 'Push'],
      firstCells: [
        'The page behind it',
        'Keyboard focus',
        'Another row',
        'Closing',
        'In a window 390px wide',
      ],
    },
  ])
})

test('the decision page lists its five sources as rows with what to look for, and a Used for block for each entry the variants belong to; its six checks stand once, on the first screen', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions/drawer-over-or-beside')

  // Act
  const sources = await page
    .locator('.entry-source')
    .evaluateAll((rows) =>
      rows.map((row) => [
        row.querySelector('.entry-source-title')?.getAttribute('href'),
        row.querySelector('.entry-look-for')?.textContent.trim(),
      ]),
    )
  const usedForSection = page
    .locator('#used-for')
    .locator('xpath=ancestor::section')
  const usedForBlocks = await usedForSection
    .locator('.entry-variant')
    .evaluateAll((blocks) =>
      blocks.map((block) => [
        block.querySelector('h3')?.textContent.trim(),
        block.querySelector('.entry-used-for')?.textContent,
      ]),
    )
  const checks = page.locator('.first-screen-checks li')

  // Assert
  expect(sources).toEqual([
    [
      'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
      'Look for: when it says to use an inline drawer and when an overlay one',
    ],
    [
      'https://m3.material.io/components/side-sheets/guidelines',
      'Look for: what the body area does when a standard side sheet opens',
    ],
    [
      'https://www.nngroup.com/articles/modal-nonmodal-dialog/',
      'Look for: what a modal dialog costs a reader who needs the content behind it',
    ],
    [
      'https://atlassian.design/components/drawer/usage',
      'Look for: the section "Be aware of covered UI"',
    ],
    [
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
      'Look for: what inert takes away from the content behind a modal surface',
    ],
  ])
  expect(usedForBlocks).toEqual([
    [
      'Drawer',
      'A list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. Because the page remains usable, a drawer fits a quick look better than a decision that must be answered first.',
    ],
  ])
  await expect(page.locator('.decision-checks')).toHaveCount(0)
  await expect(checks).toHaveText([
    'While the drawer is open, a row of the list takes a press if, and only if, the list is not dimmed.',
    'Tab reaches every control that looks usable while the drawer is open, and no control of a dimmed page.',
    'Escape closes the drawer, and focus returns to the row that opened it.',
    'No part of the list lies under the drawer unless the list is dimmed.',
    'In a window 390px wide the drawer and its close button are inside the window.',
    'The drawer has a visible close button with an accessible name.',
  ])
})

test('the Used for block of the decision page names the entry the variants belong to once, and its link opens the entry’s page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/decisions/drawer-over-or-beside')
  const drawerBlock = page
    .locator('#used-for')
    .locator('xpath=ancestor::section')
    .locator('.entry-variant')

  // Act
  await expect(drawerBlock).toHaveCount(1)
  await drawerBlock.getByRole('link', { name: 'Drawer' }).click()

  // Assert
  await expect(page).toHaveURL(/\/atlas\/components\/drawer$/u)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

// The two variants the first decision compares, each operated inside the decision's stage
for (const variant of [
  { title: 'Overlay', id: 'drawer--overlay' },
  { title: 'Push', id: 'drawer--push' },
]) {
  test(`with the keyboard alone on the decision page, ${variant.title}: Tab passes the stage in one stop, Enter enters it, Escape closes the drawer and the next Escape returns to "Operate the specimen"`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto(`/decisions/drawer-over-or-beside?variant=${variant.id}`)
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    const frame = page.frameLocator('iframe.stage-frame')
    await page
      .locator('.stage-bar')
      .getByRole('link', { name: 'All variants' })
      .focus()

    // Act
    await pressTab(page)
    const operate = page.getByRole('button', { name: 'Operate the specimen' })
    await expect(operate).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(frame.getByRole('button', { name: 'Close' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(frame.getByRole('dialog')).toHaveCount(0)
    await expect(
      frame.getByRole('button', { name: 'Release notes' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')

    // Assert
    await expect(operate).toBeFocused()
    await expect(page.locator('iframe.stage-frame')).toHaveAttribute(
      'inert',
      '',
    )
  })

  test(`with the keyboard alone at its own address, ${variant.title}: Enter on a row opens the drawer with focus in it, and Escape closes it and returns focus to the row`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1024, height: 576 })
    await page.goto(`/specimens/${variant.id}?state=closed`)
    const row = page.getByRole('button', { name: 'Budget sheet' })
    await row.focus()

    // Act
    await page.keyboard.press('Enter')
    const drawer = page.getByRole('dialog', { name: 'Budget sheet' })
    await expect(drawer).toBeVisible()
    await expect
      .poll(async () =>
        page.evaluate(
          () => document.activeElement?.closest('[role="dialog"]') !== null,
        ),
      )
      .toBe(true)
    await page.keyboard.press('Escape')

    // Assert
    await expect(drawer).toHaveCount(0)
    await expect(row).toBeFocused()
  })
}

test('the Markdown copy of the decision carries its question, each variant with when to choose it, its address and its JSON file, then the article, the sources, what the entry is used for and the checks, and no component tag', async ({
  request,
}) => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside.md'

  // Act
  const markdown = await (await request.get(address)).text()
  const body = markdown.slice(markdown.indexOf('\n---\n') + 5)
  const lines = body.split('\n')

  // Assert
  expect(
    lines.filter((line) =>
      /^(?:Question|Choose when|Address|Data): |^#{2,3} /u.test(line),
    ),
  ).toEqual([
    'Question: Does the page behind the drawer stay usable while the drawer is open?',
    '## Choose',
    '### Overlay',
    'Choose when: The details are one task to finish or put away, and the reader needs nothing from the list meanwhile.',
    'Address: /atlas/components/drawer?variant=drawer--overlay',
    'Data: /variants/drawer--overlay.json',
    '### Push',
    'Choose when: The reader goes back and forth between the list and the details: compares rows, or edits one row while reading the others.',
    'Address: /atlas/components/drawer?variant=drawer--push',
    'Data: /variants/drawer--push.json',
    '## Over the page',
    '## Beside the page',
    '## Side by side',
    '## What does not differ',
    '## Read',
    '## Used for',
    '## Check',
  ])
  expect(body).toContain(
    '- [Drawer](/atlas/components/drawer): A list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. Because the page remains usable, a drawer fits a quick look better than a decision that must be answered first.',
  )
  expect(body).toContain(
    '- [React Drawer](https://fluent2.microsoft.design/components/web/react/core/drawer/usage) (Microsoft Fluent 2, Guidelines). Look for: when it says to use an inline drawer and when an overlay one.',
  )
  expect(body).toContain(
    '- The drawer has a visible close button with an accessible name.',
  )
  expect(body).not.toMatch(/<\/?DecisionPage/u)
})

// The two decisions added beside the first: each page opens with its title, its question and its variants on the stage
for (const decision of [
  {
    address: '/decisions/skeleton-or-spinner',
    title: 'A skeleton or a spinner?',
    question: 'Does the page know the shape of what it is waiting for?',
    tabs: ['Loading placeholders', 'Loading rings'],
  },
  {
    address: PAGE_DECISION_ADDRESS,
    title: 'A long article: contents beside it, or its sections folded?',
    question: 'Does a reader of the article need most of it, or one part?',
    tabs: ['Scrollspy states', 'Help list with one or several panels open'],
  },
]) {
  test(`the decision page ${decision.address} opens with its title, its question and the two variants it compares on its stage`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })

    // Act
    await page.goto(decision.address)

    // Assert
    await expect(
      page.getByRole('heading', { level: 1, name: decision.title }),
    ).toBeVisible()
    await expect(page.locator('#question')).toHaveText(decision.question)
    await expect(page.getByRole('tab')).toHaveText(decision.tabs)
  })
}

test('the page decision at its own address keeps its contents beside the article, and above the article a switch of two dark pills leads to each layout, the one on screen marked as the current page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto(PAGE_DECISION_ADDRESS)
  const switchLinks = page.locator('#article-layout a')
  const pills = await switchLinks.evaluateAll((links) =>
    links.map((link) => ({
      words: link.textContent.trim(),
      address: link.getAttribute('href'),
      current: link.getAttribute('aria-current'),
      ground: getComputedStyle(link).backgroundColor,
    })),
  )

  // Assert
  await expect(page.locator('#article-layout')).toBeVisible()
  await expect(page.locator('#article-layout')).toContainText(
    'Layout of this article',
  )
  expect(pills).toEqual([
    {
      words: 'Scrollspy',
      address: '/decisions/contents-beside-or-sections-folded#article-layout',
      current: 'page',
      ground: 'rgb(58, 58, 58)',
    },
    {
      words: 'Accordion',
      address:
        '/decisions/contents-beside-or-sections-folded/accordion--help-list#article-layout',
      current: null,
      ground: 'rgb(46, 46, 46)',
    },
  ])
  await expect(page.locator('.decision-contents')).toBeVisible()
  await expect(page.locator('details.decision-fold')).toHaveCount(0)
})

test('the switch’s other pill opens the same article with its sections folded at its own address, on the switch, with no contents beside it, and a press on a heading opens its section', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto(PAGE_DECISION_ADDRESS)

  // Act
  await page.locator('#article-layout').getByText('Accordion').click()
  await expect(page).toHaveURL(`${FOLDED_LAYOUT_ADDRESS}#article-layout`)
  const folds = page.locator('details.decision-fold')
  const closedAtFirst = await folds.evaluateAll((sections) =>
    sections.map((section) => [
      section.querySelector('summary > h2')?.textContent.trim(),
      section.hasAttribute('open'),
    ]),
  )
  await folds.first().locator('summary').click()

  // Assert
  await expect(page.locator('#article-layout')).toBeInViewport()
  await expect(
    page.locator('#article-layout a[aria-current="page"]'),
  ).toHaveText('Accordion')
  expect(closedAtFirst).toEqual([
    ['Contents beside the article', false],
    ['Sections folded', false],
    ['Side by side', false],
    ['What does not differ', false],
  ])
  await expect(folds.first()).toHaveAttribute('open', '')
  await expect(
    folds.first().getByText('stands in a column beside the text', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.locator('.decision-contents')).toHaveCount(0)
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'A long article: contents beside it, or its sections folded?',
    }),
  ).toBeVisible()
})

test('with the keyboard alone the switch’s two pills take the focus in turn with a visible focus mark, and Enter on the other pill opens its layout', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto(FOLDED_LAYOUT_ADDRESS)
  const firstPill = page.locator('#article-layout a').first()
  await firstPill.focus()

  // Act
  const marks: string[] = []
  // Each of the two pills, the second reached by Tab
  for (const pill of [firstPill, page.locator('#article-layout a').nth(1)]) {
    await expect(pill).toBeFocused()
    marks.push(
      await pill.evaluate(
        (link) =>
          `${String(link.matches(':focus-visible'))} ${getComputedStyle(link).outlineStyle} ${getComputedStyle(link).outlineWidth}`,
      ),
    )
    await pressTab(page)
  }
  await pressTab(page, 'back')
  await pressTab(page, 'back')
  await page.keyboard.press('Enter')

  // Assert
  expect(marks).toEqual(['true solid 2px', 'true solid 2px'])
  await expect(page).toHaveURL(`${PAGE_DECISION_ADDRESS}#article-layout`)
})

test('the folded layout asks a search engine not to list it, and no sitemap, search record or line of llms.txt names its address, while the sitemap and the search name the decision’s own', async ({
  page,
  request,
}) => {
  // Arrange
  const ownAddress =
    'https://design-world.example/decisions/contents-beside-or-sections-folded'

  // Act
  await page.goto(FOLDED_LAYOUT_ADDRESS)
  const robots = await page
    .locator('meta[name="robots"]')
    .getAttribute('content')
  const llmsLines = (await (await request.get('/llms.txt')).text()).split('\n')
  // The route of each record of the search's index, as Blume writes it
  const searchRoutes = [
    ...(await (await request.get('/blume-search.json')).text()).matchAll(
      /"route":"([^"]*)"/gu,
    ),
  ].map(([, route]) => route)
  const sitemapAddresses = [
    ...readFileSync(`${HOSTED_OUTPUT}sitemap.xml`, 'utf8').matchAll(
      /<loc>([^<]+)<\/loc>/gu,
    ),
  ].map(([, address]) => address)

  // Assert
  expect(robots).toContain('noindex')
  expect(
    llmsLines.filter((line) => line.includes(FOLDED_LAYOUT_ADDRESS)),
  ).toEqual([])
  expect(
    searchRoutes.filter((route) => route?.startsWith(PAGE_DECISION_ADDRESS)),
  ).toEqual([PAGE_DECISION_ADDRESS])
  expect(
    sitemapAddresses.filter((address) => address?.startsWith(ownAddress)),
  ).toEqual([ownAddress])
})

test('the Markdown copy of the page decision names under each variant the address of the article set in its layout', async ({
  request,
}) => {
  // Arrange
  const address = '/decisions/contents-beside-or-sections-folded.md'

  // Act
  const markdown = await (await request.get(address)).text()

  // Assert
  expect(
    markdown
      .split('\n')
      .filter((line) => line.startsWith('Layout of this article: ')),
  ).toEqual([
    'Layout of this article: /decisions/contents-beside-or-sections-folded',
    'Layout of this article: /decisions/contents-beside-or-sections-folded/accordion--help-list',
  ])
})

// Each new decision page, the page decision's folded layout with a section open among them
for (const address of [
  '/decisions/skeleton-or-spinner',
  PAGE_DECISION_ADDRESS,
  FOLDED_LAYOUT_ADDRESS,
]) {
  test(`the decision page ${address} has no accessibility violations that axe finds, with every folded section open where it has some`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(address)
    // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
    await waitForArrivalToEnd(page)
    // Every folded section stands open, so that axe reads its text too; a page without folds has none to open
    await page.locator('details.decision-fold').evaluateAll((folds) => {
      // Each fold of the page
      for (const fold of folds) {
        fold.setAttribute('open', '')
      }
    })

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
}
