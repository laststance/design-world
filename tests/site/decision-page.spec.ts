import { expect, test } from '@playwright/test'

import { pressTab } from './tab-key.ts'

test('the decision page reads from the top: its title, the question, each variant with when to choose it, the stage with its switch, then "Copy prompt for Overlay + 6 checks"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/decisions/drawer-over-or-beside')
  const readingOrder = await page
    .locator(
      'h1, #question, .decision-choose tbody tr, [role="tablist"], .copy-control[data-tone="primary"] .copy-button',
    )
    .evaluateAll((parts) =>
      parts
        .filter((part) => part.checkVisibility())
        // The words a reader sees: a hidden label of the copy control is no part of them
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
    'Copy prompt for Overlay + 6 checks',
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

test('the stage of the decision page switches between the two variants it compares, and the Prompt, the copy control, the frame and the address follow the one on the stage', async ({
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
  await expect(
    page.getByRole('button', { name: 'Copy prompt for Push + 6 checks' }),
  ).toBeVisible()
  await expect(page.locator('.first-screen-prompt-text:visible')).toHaveText(
    'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Where the window is narrower than 768px, open it under the list instead, no taller than 60% of the window. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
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
  await expect(
    page.getByRole('button', { name: 'Copy prompt for Push + 6 checks' }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute(
    'data-entry-variant',
    'drawer--push',
  )
})

test('the copy control of the decision page copies the Prompt of the variant on the stage with the decision’s six checks', async ({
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
  await page
    .getByRole('button', { name: 'Copy prompt for Overlay + 6 checks' })
    .click()
  await expect(
    page.locator('.copy-control[data-tone="primary"] .copy-button'),
  ).toContainText('Copied')
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied).toBe(
    [
      'Open the details in a drawer from the right that covers part of the page and dims the rest. Make the page behind it inert while the drawer is open, close it on Escape, on its close button and on a click outside, and return focus to the row that opened it.',
      '',
      'Checks:',
      '- While the drawer is open, a row of the list takes a press if, and only if, the list is not dimmed.',
      '- Tab reaches every control that looks usable while the drawer is open, and no control of a dimmed page.',
      '- Escape closes the drawer, and focus returns to the row that opened it.',
      '- No part of the list lies under the drawer unless the list is dimmed.',
      '- In a window 390px wide the drawer and its close button are inside the window.',
      '- The drawer has a visible close button with an accessible name.',
    ].join('\n'),
  )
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

test('the contents of the decision page list the article’s sections and then Read, Prompt and Check, each link leads to a heading of the page, and from 64rem they stay in view while the page scrolls', async ({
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
    ['Prompt', '#prompt', 'h2'],
    ['Check', '#check', 'h2'],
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

test('the decision page lists its five sources as rows with what to look for, a Prompt block for each variant with a Copy of its own, and a card for each of its six checks', async ({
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
  const promptSection = page
    .locator('#prompt')
    .locator('xpath=ancestor::section')
  const promptBlocks = await promptSection
    .locator('.entry-variant')
    .evaluateAll((blocks) =>
      blocks.map((block) => [
        block.querySelector('h3')?.textContent.trim(),
        block.querySelector('.entry-prompt')?.textContent,
      ]),
    )
  const checkCards = page.locator('.decision-checks li')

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
  expect(promptBlocks).toEqual([
    [
      'Overlay',
      'Open the details in a drawer from the right that covers part of the page and dims the rest. Make the page behind it inert while the drawer is open, close it on Escape, on its close button and on a click outside, and return focus to the row that opened it.',
    ],
    [
      'Push',
      'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Where the window is narrower than 768px, open it under the list instead, no taller than 60% of the window. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
    ],
  ])
  await expect(
    promptSection.getByRole('button', { name: 'Copy the Prompt for Overlay' }),
  ).toBeVisible()
  await expect(
    promptSection.getByRole('button', { name: 'Copy the Prompt for Push' }),
  ).toBeVisible()
  await expect(checkCards).toHaveText([
    'While the drawer is open, a row of the list takes a press if, and only if, the list is not dimmed.',
    'Tab reaches every control that looks usable while the drawer is open, and no control of a dimmed page.',
    'Escape closes the drawer, and focus returns to the row that opened it.',
    'No part of the list lies under the drawer unless the list is dimmed.',
    'In a window 390px wide the drawer and its close button are inside the window.',
    'The drawer has a visible close button with an accessible name.',
  ])
})

test('a Prompt block of the decision page names its variant’s entry, and the link opens the entry’s page on that variant', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/decisions/drawer-over-or-beside')
  const pushBlock = page
    .locator('.entry-variant')
    .filter({ has: page.getByRole('heading', { name: 'Push' }) })

  // Act
  await pushBlock.getByRole('link', { name: 'Drawer' }).click()

  // Assert
  await expect(page).toHaveURL(
    /\/atlas\/components\/drawer\?variant=drawer--push$/u,
  )
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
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
      .getByRole('link', { name: 'Open in a new tab' })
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

test('the Markdown copy of the decision carries its question, each variant with when to choose it, its address, its JSON file and its Prompt, then the article, the sources and the checks, and no component tag', async ({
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
    '## Check',
  ])
  expect(body).toContain(
    '> Open the details in a drawer from the right that pushes the list narrower instead of covering it.',
  )
  expect(body).toContain(
    '- [React Drawer](https://fluent2.microsoft.design/components/web/react/core/drawer/usage) (Microsoft Fluent 2, Guidelines). Look for: when it says to use an inline drawer and when an overlay one.',
  )
  expect(body).toContain(
    '- The drawer has a visible close button with an accessible name.',
  )
  expect(body).not.toMatch(/<\/?DecisionPage/u)
})
