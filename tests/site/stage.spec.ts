import { expect, test } from '@playwright/test'

test('the Drawer page shows the stage running the Overlay drawer, styled, inside its frame', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/atlas/components/drawer')
  const frame = page.frameLocator(
    'iframe[title="Drawer, the Overlay variant, running"]',
  )
  const drawer = frame.getByRole('dialog', { name: 'Release notes' })
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Assert
  await expect(drawer).toBeVisible()
  await expect(drawer).toHaveCSS('background-color', 'oklch(0.205 0 none)')
  await expect(drawer).toHaveCSS('width', '360px')
  await expect(frame.getByRole('button', { name: 'Close' })).toBeVisible()
})

test('switching the stage to Push changes the Prompt, the label of the copy control and what it copies', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.getByRole('tab', { name: 'Push' }).click()
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page
    .getByRole('button', { name: 'Copy prompt for Push + 4 checks' })
    .click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  await expect(
    page
      .locator('.first-screen-prompt')
      .getByText(
        'Open the details in a drawer from the right that pushes the list narrower instead of covering it.',
        { exact: false },
      ),
  ).toBeVisible()
  await expect(
    page
      .locator('.first-screen-prompt')
      .getByText(
        'Open the details in a drawer from the right that covers part of the page',
        {
          exact: false,
        },
      ),
  ).toBeHidden()
  expect(copied).toBe(
    [
      'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Where the window is narrower than 768px, open it under the list instead, no taller than 60% of the window. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
      '',
      'Checks:',
      '- Escape closes the drawer.',
      '- Focus returns to the control that opened the drawer.',
      '- The drawer has a visible close button with an accessible name.',
      '- Everything in the drawer can be reached and left with the keyboard alone.',
    ].join('\n'),
  )
})

test('switching the variant replaces the history entry, so one Back leaves the page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components')
  await page
    .locator('#blume-content article')
    .getByRole('link', { name: 'Drawer' })
    .click()
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.getByRole('tab', { name: 'Push' }).click()
  await expect(page).toHaveURL('/atlas/components/drawer?variant=drawer--push')
  await page.getByRole('tab', { name: 'Inline' }).click()
  await expect(page).toHaveURL(
    '/atlas/components/drawer?variant=drawer--inline',
  )
  await page.goBack()

  // Assert
  await expect(page).toHaveURL('/atlas/components')
})

test('a link to the Drawer on Push shows Push from the first paint, before any script runs, and no other variant', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.route('**/_astro/*.js', async (route) => route.abort())

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--push')
  const shownParts = await page
    .locator('[data-variant-part]')
    .evaluateAll((parts) =>
      parts
        .filter((part) => part.checkVisibility())
        .map((part) => part.getAttribute('data-variant-part')),
    )

  // Assert
  // Six parts of Push: the five the page had, and the "Accessibility tree" button that each variant with a recorded tree has
  expect(shownParts).toEqual([
    'drawer--push',
    'drawer--push',
    'drawer--push',
    'drawer--push',
    'drawer--push',
    'drawer--push',
  ])
  await expect(
    page.getByRole('img', {
      name: 'Drawer, the Push variant, in its open state',
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Copy prompt for Push + 4 checks' }),
  ).toBeVisible()
  const markColours = await page
    .locator('[data-variant-tab]')
    .evaluateAll((tabs) =>
      tabs.map((tab) => getComputedStyle(tab, '::before').backgroundColor),
    )
  expect(markColours).toEqual([
    'rgba(0, 0, 0, 0)',
    'rgb(46, 46, 46)',
    'rgba(0, 0, 0, 0)',
  ])
})

test('a link to the Drawer on Push keeps Push once the stage runs', async ({
  page,
}) => {
  // Arrange
  const pushAddress = '/atlas/components/drawer?variant=drawer--push'

  // Act
  await page.goto(pushAddress)

  // Assert
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(
    page
      .frameLocator('iframe[title="Drawer, the Push variant, running"]')
      .getByRole('dialog', {
        name: 'Release notes',
      }),
  ).toBeVisible()
})

test('a link to an unknown or unpublished variant shows the first variant without an error', async ({
  page,
}) => {
  // Arrange
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  // Act
  await page.goto('/atlas/components/drawer?variant=modal--confirm')

  // Assert
  await expect(page.getByRole('tab', { name: 'Overlay' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(
    page.getByRole('img', {
      name: 'Drawer, the Overlay variant, in its open state',
    }),
  ).toBeAttached()
  expect(errors).toEqual([])
})

test('copying the Prompt reads "Copied" and says so in a polite live region', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page
    .getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' })
    .click()

  // Assert
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect(
    page.locator('.copy-control[data-tone="primary"] [aria-live="polite"]'),
  ).toHaveText('Copied the Prompt for Overlay and 4 checks.')
})

test('when the browser denies the clipboard, the Prompt and checks appear selected with a line to copy them by hand', async ({
  page,
}) => {
  // Arrange
  // The clipboard refuses, as a browser does when the page may not write to it
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => Promise.reject(new Error('refused')),
      },
    })
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page
    .getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' })
    .click()
  const textToCopy = page.getByRole('textbox', { name: 'Text to copy' })

  // Assert
  await expect(textToCopy).toBeVisible()
  await expect(textToCopy).toBeFocused()
  await expect(
    page.getByText(
      'The browser did not let the page copy. The text is selected: copy it with Ctrl+C, or ⌘C on a Mac.',
    ),
  ).toBeVisible()
  expect(
    await textToCopy.evaluate((field) =>
      field instanceof HTMLTextAreaElement
        ? field.value.slice(field.selectionStart, field.selectionEnd)
        : '',
    ),
  ).toBe(
    [
      'Open the details in a drawer from the right that covers part of the page and dims the rest. Make the page behind it inert while the drawer is open, close it on Escape, on its close button and on a click outside, and return focus to the row that opened it.',
      '',
      'Checks:',
      '- Escape closes the drawer.',
      '- Focus returns to the control that opened the drawer.',
      '- The drawer has a visible close button with an accessible name.',
      '- Everything in the drawer can be reached and left with the keyboard alone.',
    ].join('\n'),
  )
})

test('"Accessibility tree" swaps the picture for the committed tree of the variant on the stage', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.getByRole('button', { name: 'Accessibility tree' }).click()
  const tree = page.getByLabel('Accessibility tree of Overlay')

  // Assert
  await expect(
    page.getByRole('button', { name: 'Accessibility tree' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(tree).toBeVisible()
  await expect(tree).toContainText('- dialog "Release notes":')
  await expect(page.locator('iframe.stage-frame')).toBeHidden()
})

test('"Open in a new tab" links the specimen page of the variant on the stage', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer?variant=drawer--inline')

  // Act
  const link = page
    .locator('.stage-bar')
    .getByRole('link', { name: 'Open in a new tab' })

  // Assert
  await expect(link).toHaveAttribute('href', '/specimens/drawer--inline')
  await expect(link).toHaveAttribute('target', '_blank')
})

test('a press on the stage lets the pointer into the running specimen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')

  // Act
  await page.locator('.stage-view').click()

  // Assert
  await expect(page.locator('iframe.stage-frame')).not.toHaveAttribute(
    'inert',
    /.*/u,
  )
  await expect(
    page.getByRole('button', { name: 'Operate the specimen' }),
  ).toHaveCount(0)
})

test('a reader who leaves the specimen in the very moment the stage lets them in stays out: the word to come in, still on its way to the specimen, lets nobody in, and the focus stays where the reader put it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  const specimen = page.locator('iframe.stage-frame').contentFrame()

  // Act
  // In one task: "Operate the specimen" lets the reader in and posts its word to the specimen, and the focus moves on to
  // the copy control before the specimen can read that word
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.stage-operate')?.click()
    document
      .querySelector<HTMLElement>(
        '.first-screen-prompt > .copy-control > .copy-button',
      )
      ?.focus()
  })
  // The specimen has read the word by the time it runs a task asked of it later
  await specimen.locator('html').evaluate(
    async () =>
      new Promise((resolve) => {
        setTimeout(resolve, 0)
      }),
  )
  const focusAfter = await page.evaluate(
    () => document.activeElement?.className,
  )

  // Assert
  // The stage says the reader is outside, and the specimen agrees: its page is out of reach, and the focus is not in it
  await expect(view).not.toHaveAttribute('data-entered')
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
  await expect(specimen.locator('html')).toHaveAttribute('inert', '')
  expect(focusAfter).toBe('copy-button pill')
})

test('the stage shows its variant under it: the credit and why it was kept', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--push')

  // Assert
  await expect(
    page.locator('.stage-caption').filter({ visible: true }),
  ).toHaveText(
    'Made for this site, November 2026 · Kept because: The list stays readable and usable while one row is edited.',
  )
})

test('the stage of an entry with one variant is named after that variant', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/atlas/components/modal')
  const stageView = page.getByRole('group', {
    name: 'Confirmation',
    exact: true,
  })

  // Assert
  await expect(stageView).toBeVisible()
})

test('"Copied" goes when the reader switches variant: the clipboard still holds the first Prompt', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page
    .getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' })
    .click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()

  // Act
  await page.getByRole('tab', { name: 'Push' }).click()

  // Assert
  await expect(
    page.getByRole('button', { name: 'Copy prompt for Push + 4 checks' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0)
})

test('a press on the lower edge of "Copy page" reaches that button, not the hidden skip link above the stage', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  // The page has arrived: its blocks rise in over their first second, and a button that still moves would be elsewhere
  // by the time it is pressed
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
        // transition on an element that is not shown, and the test ran out of time
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.target?.checkVisibility() === true,
        )
        .map(async (animation) => animation.finished),
    )
  })
  const copyPage = page.getByRole('button', { name: 'Copy page' })
  const box = await copyPage.boundingBox()

  // Act
  const pressed = await page.evaluate(
    (point) => document.elementFromPoint(point.x, point.y)?.textContent?.trim(),
    {
      x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
      y: (box?.y ?? 0) + (box?.height ?? 0) - 4,
    },
  )

  // Assert
  expect(pressed).toBe('Copy page')
})

test('the text to copy by hand goes with its variant and does not come back, or take focus, when the reader returns', async ({
  page,
}) => {
  // Arrange
  // The clipboard refuses, as a browser does when the page may not write to it
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => Promise.reject(new Error('refused')),
      },
    })
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page
    .getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' })
    .click()
  const textToCopy = page.getByRole('textbox', { name: 'Text to copy' })
  await expect(textToCopy).toBeFocused()
  await page.getByRole('tab', { name: 'Push' }).click()
  await expect(textToCopy).toHaveCount(0)

  // Act
  const overlayTab = page.getByRole('tab', { name: 'Overlay' })
  await overlayTab.click()
  await expect(overlayTab).toHaveAttribute('aria-selected', 'true')

  // Assert
  await expect(
    page.getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' }),
  ).toBeVisible()
  await expect(textToCopy).toHaveCount(0)
  await expect(overlayTab).toBeFocused()
})

test("on a phone the label that lets the reader into the specimen stands at the top of the stage, which comes into view before the specimen's own controls, in a strip above the specimen that leaves all of it in view", async ({
  browser,
}) => {
  // Arrange
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await phone.newPage()
  await page.goto('/atlas/components/drawer')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()

  // Act
  const view = await page.locator('.stage-view').boundingBox()
  const label = await operate.locator('.stage-pill').boundingBox()
  const specimen = await page.locator('iframe.stage-frame').boundingBox()
  const operateBox = await operate.boundingBox()
  await phone.close()

  // Assert
  // Where the label, the running specimen and the button that takes the press stand, from the view's top
  expect(
    view && label && specimen && operateBox
      ? [
          Math.round(label.y - view.y),
          Math.round(label.y + label.height - view.y),
          Math.round(specimen.y - view.y),
          Math.round(specimen.height),
          Math.round(operateBox.y - view.y),
          Math.round(operateBox.height - view.height),
          // A difference a hair under 0 rounds to -0, which toEqual tells from 0: adding 0 makes it 0
        ].map((px) => px + 0)
      : null,
  ).toEqual([8, 52, 60, 576, 0, 0])
})

test("on a phone the label's strip says how to leave the specimen once the reader is inside it, the specimen stays where it stood, and a press outside leaves it", async ({
  browser,
}) => {
  // Arrange
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await phone.newPage()
  await page.goto('/atlas/components/drawer')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  const strip = page.locator('.stage-view .stage-leave')

  // Act
  await operate.tap()
  await expect(page.locator('.stage-view')).toHaveAttribute('data-entered', '')
  await expect(
    strip.getByRole('button', { name: 'Leave the specimen' }),
  ).toBeVisible()
  await expect(
    strip.getByText('or press outside it', { exact: true }),
  ).toBeVisible()
  const view = await page.locator('.stage-view').boundingBox()
  const stripBox = await strip.boundingBox()
  const specimen = await page.locator('iframe.stage-frame').boundingBox()
  await page.getByRole('heading', { level: 1, name: 'Drawer' }).tap()
  // The label comes back once the reader has left
  await expect(operate.locator('.stage-pill')).toBeVisible()
  const stripsOnceLeft = await strip.count()
  await phone.close()

  // Assert
  // Where the strip and the running specimen stand, from the view's top: the strip, above the specimen
  expect(
    view && stripBox && specimen
      ? [
          Math.round(stripBox.y - view.y),
          Math.round(stripBox.y + stripBox.height - view.y),
          Math.round(specimen.y - view.y),
          Math.round(specimen.height),
          // A difference a hair under 0 rounds to -0, which toEqual tells from 0: adding 0 makes it 0
        ].map((px) => px + 0)
      : null,
  ).toEqual([0, 60, 60, 576])
  expect(stripsOnceLeft).toBe(0)
})

test(
  'on a desktop nothing lies over the specimen while the reader is inside it: there is no strip to say how to leave, and its "Leave the specimen" is out of the accessibility tree',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )

    // Act
    await page.locator('.stage-view').click()
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-entered',
      '',
    )
    const view = await page.locator('.stage-view').boundingBox()
    const specimen = await page.locator('iframe.stage-frame').boundingBox()

    // Assert
    // The strip is in the page, hidden, and a role finds no button in it
    await expect(page.locator('.stage-view .stage-leave')).toBeAttached()
    await expect(page.locator('.stage-view .stage-leave')).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Leave the specimen' }),
    ).toHaveCount(0)
    expect(
      view && specimen
        ? [Math.round(specimen.y - view.y), Math.round(view.height)]
        : null,
    ).toEqual([0, 346])
  },
)

test('on a phone the accessibility tree fills the stage from its top: the strip of the label, gone with it, leaves no empty band above the tree', async ({
  browser,
}) => {
  // Arrange
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await phone.newPage()
  await page.goto('/atlas/components/drawer')
  await expect(
    page.getByRole('button', { name: 'Operate the specimen' }),
  ).toBeAttached()

  // Act
  await page.getByRole('button', { name: 'Accessibility tree' }).click()
  const tree = page.getByLabel('Accessibility tree of Overlay')
  await expect(tree).toBeVisible()
  const view = await page.locator('.stage-view').boundingBox()
  const treeBox = await tree.boundingBox()
  await phone.close()

  // Assert
  // How far below the view's top the tree starts, and how much of the view's height it leaves to something else
  expect(
    view && treeBox
      ? [
          Math.round(treeBox.y - view.y),
          Math.round(view.height - treeBox.height),
        ]
      : null,
  ).toEqual([0, 0])
})

test("on a phone the still that stands in for the specimen is the one taken at a phone's stage, also without scripts", async ({
  browser,
}) => {
  // Arrange
  const withScripts = await browser.newContext({
    viewport: { width: 390, height: 844 },
  })
  const withoutScripts = await browser.newContext({
    viewport: { width: 390, height: 844 },
    javaScriptEnabled: false,
  })
  const pages = [await withScripts.newPage(), await withoutScripts.newPage()]
  const shown: (string | null)[] = []

  // Act
  // The specimen never loads, so the still stays
  for (const page of pages) {
    await page.route('**/specimens/**', async (route) => route.abort())
    await page.goto('/atlas/components/drawer')
    const still = page.locator('.stage-still:visible')
    await expect(still).toHaveCount(1)
    shown.push(
      await still.evaluate(
        (image) =>
          image.parentElement
            ?.querySelector('source')
            ?.getAttribute('srcset') ?? null,
      ),
    )
  }
  const pictureOnAPhone = await pages[0]
    ?.locator('.stage-still:visible')
    .evaluate((still) =>
      still instanceof HTMLImageElement
        ? new URL(still.currentSrc).pathname
        : null,
    )
  await withScripts.close()
  await withoutScripts.close()

  // Assert
  expect([pictureOnAPhone, ...shown]).toEqual([
    '/stills/drawer--overlay.narrow.png',
    '/stills/drawer--overlay.narrow.png',
    '/stills/drawer--overlay.narrow.png',
  ])
})

test('when the specimen’s address is blocked the still stays, and after eight seconds on the screen the stage says "Could not load" with "Try again" and "Open in a new tab"; "Try again" brings the specimen once its address answers', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.route('**/specimens/**', async (route) => route.abort())
  await page.goto('/atlas/components/drawer')
  const stageView = page.locator('.stage-view')
  const notice = stageView.locator('.stage-notice')

  // Act
  await expect(notice).toBeVisible({ timeout: 15_000 })
  const whatTheStageShows = {
    words: await notice.locator('p').textContent(),
    isTheStillShown: await stageView.locator('.stage-still:visible').count(),
    tryAgain: await notice.getByRole('button', { name: 'Try again' }).count(),
    openInANewTab: await notice
      .getByRole('link', { name: 'Open in a new tab' })
      .getAttribute('href'),
  }
  await page.unroute('**/specimens/**')
  await notice.getByRole('button', { name: 'Try again' }).click()

  // Assert
  expect(whatTheStageShows).toEqual({
    words: 'Could not load',
    isTheStillShown: 1,
    tryAgain: 1,
    openInANewTab: '/specimens/drawer--overlay',
  })
  await expect(stageView).toHaveAttribute('data-phase', 'ready')
  await expect(notice).toHaveCount(0)
})

test("the still shows the whole pattern at every screen: the window's on a desktop and on a tablet, never cropped, and a phone's on a phone", async ({
  browser,
}) => {
  // Arrange
  const screens = [
    {
      viewport: { width: 1280, height: 720 },
      hasTouch: false,
      isMobile: false,
    },
    { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
    { viewport: { width: 1000, height: 800 }, hasTouch: true, isMobile: true },
    { viewport: { width: 600, height: 900 }, hasTouch: true, isMobile: true },
    { viewport: { width: 600, height: 900 }, hasTouch: false, isMobile: false },
    { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true },
    { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true },
  ]
  const pictures: (readonly [string, number] | null)[] = []

  // Act
  // Each screen in turn, with a specimen that never loads: the picture, and how much of its area the stage shows
  for (const screen of screens) {
    const context = await browser.newContext(screen)
    const page = await context.newPage()
    await page.route('**/specimens/**', async (route) => route.abort())
    await page.goto('/atlas/components/drawer')
    pictures.push(
      await page.locator('.stage-still:visible').evaluate((still) => {
        // A stage that shows no picture has nothing to measure, and the expected list holds no null
        if (!(still instanceof HTMLImageElement)) {
          return null
        }
        const box = still.getBoundingClientRect()
        const isCropped = getComputedStyle(still).objectFit === 'cover'
        const scale = isCropped
          ? Math.max(
              box.width / still.naturalWidth,
              box.height / still.naturalHeight,
            )
          : Math.min(
              box.width / still.naturalWidth,
              box.height / still.naturalHeight,
            )
        const shownShare =
          Math.min(1, box.width / (still.naturalWidth * scale)) *
          Math.min(1, box.height / (still.naturalHeight * scale))
        return [
          new URL(still.currentSrc).pathname,
          Math.round(shownShare * 100),
        ] as const
      }),
    )
    await context.close()
  }

  // Assert
  expect(pictures).toEqual([
    ['/stills/drawer--overlay.png', 100],
    ['/stills/drawer--overlay.png', 100],
    ['/stills/drawer--overlay.png', 100],
    ['/stills/drawer--overlay.narrow.png', 100],
    ['/stills/drawer--overlay.narrow.png', 100],
    ['/stills/drawer--overlay.narrow.png', 100],
    ['/stills/drawer--overlay.narrow.png', 100],
  ])
})

test("a link to a variant selects that variant's tab for assistive technology too, while the stage's own script has not come", async ({
  page,
}) => {
  // Arrange
  // None of the stage's code ever arrives
  await page.route('**/_astro/**.js', async (route) => route.abort())

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--push', {
    waitUntil: 'domcontentloaded',
  })

  // Assert
  await expect(
    page.getByRole('tab', { name: 'Push', selected: true }),
  ).toBeVisible()
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1)
  await expect(page.getByRole('tabpanel', { name: 'Push' })).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Drawer, the Push variant' }),
  ).toBeVisible()
})

test('a link to a variant selects its tab for assistive technology as soon as the stage is in the page, while every script of the page is still on its way', async ({
  page,
}) => {
  // Arrange
  let letTheScriptsCome = (): void => undefined
  const scripts = new Promise<void>((resolve) => {
    letTheScriptsCome = resolve
  })
  await page.route('**/_astro/*.js*', async (route) => {
    await scripts
    await route.continue().catch(() => undefined)
  })

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--push', {
    waitUntil: 'commit',
  })
  await expect(page.locator('#drawer-first-screen-prompt')).toBeAttached()
  const isPageStillLoading = await page.evaluate(
    () => document.readyState !== 'complete',
  )

  // Assert
  expect(isPageStillLoading).toBe(true)
  await expect(
    page.getByRole('tab', { name: 'Push', selected: true }),
  ).toBeAttached()
  await expect(page.getByRole('tabpanel', { name: 'Push' })).toBeAttached()
  letTheScriptsCome()
})

test('a page whose stage does not arrive says so, and one whose stage does says nothing', async ({
  page,
}) => {
  // Arrange
  const words = page.getByText(
    'Part of this page did not load: the stage and the copy controls may not answer. Load the page again, or select the Prompt and its checks to copy them.',
  )
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const isSaidOfTheWholePage = await words.isVisible()
  // The second try that Astro makes by itself is refused as well
  await page.route('**/_astro/EntryStage*', async (route) => route.abort())

  // Act
  await page.reload()

  // Assert
  expect(isSaidOfTheWholePage).toBe(false)
  await expect(words).toBeVisible()
})

test.describe('a page read without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('says from the start that its stage and copy controls do not answer, and how to copy the Prompt instead', async ({
    page,
  }) => {
    // Arrange
    const words = page.getByText(
      'Part of this page did not load: the stage and the copy controls may not answer. Load the page again, or select the Prompt and its checks to copy them.',
    )

    // Act
    await page.goto('/atlas/components/drawer')

    // Assert
    await expect(words).toBeVisible()
  })
})

// The edges of the stage and of the copy control, where a control that gave way under the press would lose it
for (const edge of ['left', 'right'] as const) {
  test(
    `a press 2px from the ${edge} edge of the stage lets the reader in, and one 2px from the ${edge} edge of the copy control copies`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.goto('/atlas/components/drawer')
      const view = page.locator('.stage-view')
      await expect(view).toHaveAttribute('data-phase', 'ready')
      // The page has arrived: its blocks rise in over their first second
      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
            // transition on an element that is not shown, and the test ran out of time
            .filter(
              (animation) =>
                animation.effect instanceof KeyframeEffect &&
                animation.effect.target?.checkVisibility() === true,
            )
            .map(async (animation) => animation.finished),
        )
      })
      const copyButton = page.locator(
        '.first-screen-prompt > .copy-control > .copy-button',
      )
      const pressNearEdge = async (
        box: { x: number; y: number; width: number; height: number } | null,
      ): Promise<void> => {
        const { x = 0, y = 0, width = 0, height = 0 } = box ?? {}
        await page.mouse.move(
          edge === 'left' ? x + 2 : x + width - 2,
          y + height / 2,
        )
        await page.mouse.down()
        // A press takes a while: the control has answered it by the time it is let go
        await page.waitForTimeout(120)
        await page.mouse.up()
      }

      // Act
      await pressNearEdge(await copyButton.boundingBox())
      // The browser answers a copy when it has the time, and "Copied" stays for two seconds
      await expect(
        page.locator('.first-screen-prompt > .copy-control'),
      ).toHaveAttribute('data-outcome', 'copied')
      await pressNearEdge(await view.boundingBox())

      // Assert
      await expect(view).toHaveAttribute('data-entered', '')
    },
  )
}

// A page zoomed to 400% (twice), and a phone on its side; opened directly, and reached by a link of the site, which
// leaves the page in another state than its own opening does
for (const { width, height, way } of [
  { width: 320, height: 180, way: 'opened directly' },
  { width: 320, height: 256, way: 'opened directly' },
  { width: 667, height: 375, way: 'opened directly' },
  { width: 320, height: 180, way: 'reached by a link' },
  { width: 667, height: 375, way: 'reached by a link' },
]) {
  test(`in a window of ${width} by ${height} the line, the text and the button of the text to copy by hand can all be reached, on a page ${way}`, async ({
    page,
  }) => {
    // Arrange
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (): Promise<never> => {
            throw new DOMException('refused', 'NotAllowedError')
          },
        },
      })
    })
    await page.setViewportSize({ width, height })
    // Opened directly the page is a full load; reached by a link of the site it is the router's swap
    if (way === 'opened directly') {
      await page.goto('/atlas/components/drawer')
    } else {
      await page.goto('/atlas/components')
      await page
        .getByRole('main')
        .getByRole('link', { name: 'Drawer', exact: true })
        .click()
      await expect(page).toHaveURL('/atlas/components/drawer')
    }
    await expect(page.locator('.stage-view')).not.toHaveAttribute(
      'data-phase',
      'idle',
    )
    // The page has arrived: until then its blocks, the control's among them, are layers of their own under the top bar
    await page.evaluate(async () => {
      await Promise.allSettled(
        document
          .getAnimations()
          // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
          // transition on an element that is not shown, and the test ran out of time
          .filter(
            (animation) =>
              animation.effect instanceof KeyframeEffect &&
              animation.effect.target?.checkVisibility() === true,
          )
          .map(async (animation) => animation.finished),
      )
    })
    const control = page.locator('.first-screen-prompt > .copy-control')
    await control.locator('> .copy-button').click()
    const parts = [
      control.locator('.copy-by-hand-line'),
      control.locator('.copy-by-hand-text'),
      control.locator('.copy-by-hand-close'),
      control.locator('> .copy-button'),
    ]

    // Act
    const hits: boolean[] = []
    // Each part in turn, scrolled to: what lies at its upper edge, where a line too high for its window would be cut
    for (const part of parts) {
      await part.scrollIntoViewIfNeeded()
      hits.push(
        await part.evaluate((element) => {
          element.scrollIntoView({ block: 'start' })
          const box = element.getBoundingClientRect()
          const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + Math.min(8, box.height / 2),
          )
          return element.contains(hit)
        }),
      )
    }

    // Assert
    expect(hits).toEqual([true, true, true, true])
  })
}
