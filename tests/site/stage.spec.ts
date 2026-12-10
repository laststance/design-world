import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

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

test('switching the stage to Push selects Push and leaves what the entry is used for and its checks as they were', async ({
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

  // Assert
  await expect(page.locator('.first-screen-side .entry-used-for')).toHaveText(
    'A list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. Because the page remains usable, a drawer fits a quick look better than a decision that must be answered first.',
  )
  await expect(
    page.locator('.first-screen-side .first-screen-checks li'),
  ).toHaveText([
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
    'Everything in the drawer can be reached and left with the keyboard alone.',
  ])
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
  // Three parts of Push: its still, its "Open in a new tab" link and the "Accessibility tree" button that each variant with a recorded tree has
  expect(shownParts).toEqual(['drawer--push', 'drawer--push', 'drawer--push'])
  await expect(
    page.getByRole('img', {
      name: 'Drawer, the Push variant, in its open state',
    }),
  ).toBeVisible()
  const markColours = await page
    .locator('[data-variant-tab]')
    .evaluateAll((tabs) =>
      tabs.map((tab) => getComputedStyle(tab, '::before').backgroundColor),
    )
  // The Drawer has four variants (Overlay, Push, Inline, Edge handle): only Push has its mark drawn
  expect(markColours).toEqual([
    'rgba(0, 0, 0, 0)',
    'rgb(46, 46, 46)',
    'rgba(0, 0, 0, 0)',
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
  // the side column before the specimen can read that word
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.stage-operate')?.click()
    document.querySelector<HTMLElement>('.first-screen-side')?.focus()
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
  expect(focusAfter).toBe('first-screen-side')
})

test('the stage has no caption: why a variant was kept stands once, in its row of Variants', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--push')

  // Assert
  await expect(page.locator('.stage-caption')).toHaveCount(0)
  await expect(page.locator('#drawer--push')).toContainText(
    'The list stays readable and usable while one row is edited.',
  )
})

test('the stage of an entry with one variant is named after that variant', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  // Modal had one variant until #266 gave it three: the Abbreviation entry has the one
  await page.goto('/atlas/typography/abbreviation')
  const stageView = page.getByRole('group', {
    name: 'The short form after the full phrase',
    exact: true,
  })

  // Assert
  await expect(stageView).toBeVisible()
})

test('a press on the last line of the definition reaches the definition, not the hidden skip link above the stage', async ({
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
            animation.effect.target?.checkVisibility() === true &&
            // An animation that a scroll drives (a row of the page tree under its names) never ends on a clock
            !(animation.timeline && 'source' in animation.timeline),
        )
        .map(async (animation) => animation.finished),
    )
  })
  const box = await page
    .locator('#blume-content article > h1 + p')
    .boundingBox()

  // Act
  const pressed = await page.evaluate(
    (point) => document.elementFromPoint(point.x, point.y)?.textContent?.trim(),
    {
      x: (box?.x ?? 0) + 20,
      y: (box?.y ?? 0) + (box?.height ?? 0) - 4,
    },
  )

  // Assert
  expect(pressed).toContain('stays in view')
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
    // Both boxes in one turn of the page, at one scroll position: entering puts the focus inside the frame, and WebKit
    // scrolls the page to the focused control (32px) between two separate reads (issue #237)
    const boxes = await page.evaluate(() => {
      const view = document
        .querySelector('.stage-view')
        ?.getBoundingClientRect()
      const specimen = document
        .querySelector('iframe.stage-frame')
        ?.getBoundingClientRect()
      return view && specimen
        ? {
            specimenOffsetPx: Math.round(specimen.y - view.y),
            // The view is 526.5 px high (0.914 of 576): rounded down, so that a hair of drift cannot tip a half
            viewHeightPx: Math.floor(view.height),
          }
        : null
    })

    // Assert
    // The strip is in the page, hidden, and a role finds no button in it
    await expect(page.locator('.stage-view .stage-leave')).toBeAttached()
    await expect(page.locator('.stage-view .stage-leave')).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Leave the specimen' }),
    ).toHaveCount(0)
    // The specimen starts at the view's top edge and the view is 526px high
    expect(boxes).toEqual({ specimenOffsetPx: 0, viewHeightPx: 526 })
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
  // How far below the view's top the tree starts, and how much of the view's height it leaves to something else; a box
  // 0.3px off rounds to -0, which `toEqual` tells from 0, so `+ 0` makes it 0
  expect(
    view && treeBox
      ? [
          Math.round(treeBox.y - view.y) + 0,
          Math.round(view.height - treeBox.height) + 0,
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

test("the running specimen arrives as one copy: in the scaled window of 1280px it fades in over its own still, and at 768 and 390px, where it lays out at the stage's own width, the still goes at once and the specimen fades in over the stage's ground", async ({
  browser,
}) => {
  // Arrange
  const pages = [
    { path: '/atlas/components/data-grid', width: 1280 },
    { path: '/atlas/components/data-grid', width: 768 },
    { path: '/atlas/components/drawer', width: 768 },
    { path: '/atlas/components/data-grid', width: 390 },
  ]
  const arrivals: {
    readonly layout: string | null
    readonly isStillUnderTheFade: boolean
    readonly doesTheSpecimenFade: boolean
  }[] = []

  // Act
  // Each page and width in turn: the specimen's address waits until the film is ready to catch the arrival
  for (const { path, width } of pages) {
    // A window with a mouse in every project: a touch screen lays the specimen out unscaled at every width
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: false,
      isMobile: false,
    })
    const page = await context.newPage()
    let letTheSpecimenCome = (): void => undefined
    const specimen = new Promise<void>((resolve) => {
      letTheSpecimenCome = resolve
    })
    await page.route('**/specimens/**', async (route) => {
      await specimen
      await route.continue()
    })
    await page.goto(path)
    await expect(page.locator('iframe.stage-frame')).toHaveCount(1)
    const film = await filmOfTransitionsWhile(
      page,
      '.stage-view img.stage-still:not([loading]), .stage-view .stage-frame',
      async () => {
        letTheSpecimenCome()
        await expect(page.locator('.stage-view')).toHaveAttribute(
          'data-phase',
          'ready',
        )
      },
    )
    const layout = await page.locator('.stage-view').getAttribute('data-layout')
    await context.close()
    // A picture holds the still on the stage and then the frame, in the page's order
    const looks = film.map(([still, frame]) => ({
      isStillShown: still?.visibility === 'visible',
      frameOpacity: frame?.opacity ?? 0,
    }))
    arrivals.push({
      layout,
      isStillUnderTheFade: looks.some(
        (look) => look.isStillShown && look.frameOpacity > 0,
      ),
      doesTheSpecimenFade: looks.some(
        (look) => look.frameOpacity > 0 && look.frameOpacity < 1,
      ),
    })
  }

  // Assert
  expect(arrivals).toEqual([
    { layout: 'scaled', isStillUnderTheFade: true, doesTheSpecimenFade: true },
    {
      layout: 'unscaled',
      isStillUnderTheFade: false,
      doesTheSpecimenFade: true,
    },
    {
      layout: 'unscaled',
      isStillUnderTheFade: false,
      doesTheSpecimenFade: true,
    },
    {
      layout: 'unscaled',
      isStillUnderTheFade: false,
      doesTheSpecimenFade: true,
    },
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
  await expect(page.locator('#drawer-first-screen-side')).toBeAttached()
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
    'Part of this page did not load: the stage may not answer. Load the page again.',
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

/**
 * Says whether one element lies wholly inside the horizontal reach of another, as the browser draws them.
 *
 * @param inner - The element that must lie inside.
 * @param outer - The element whose box holds it.
 * @returns `true` when the inner element's left and right edges are within the outer element's.
 */
async function liesInsideTheBoxOf(
  inner: Locator,
  outer: Locator,
): Promise<boolean> {
  const innerBox = await inner.boundingBox()
  const outerBox = await outer.boundingBox()
  // An element that is not drawn lies nowhere
  if (innerBox === null || outerBox === null) {
    return false
  }
  return (
    innerBox.x >= outerBox.x &&
    innerBox.x + innerBox.width <= outerBox.x + outerBox.width
  )
}

test.describe('a page read without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('says from the start that its stage does not answer', async ({
    page,
  }) => {
    // Arrange
    const words = page.getByText(
      'Part of this page did not load: the stage may not answer. Load the page again.',
    )

    // Act
    await page.goto('/atlas/components/drawer')

    // Assert
    await expect(words).toBeVisible()
  })
})

// The edges of the stage, where a control that gave way under the press would lose it
for (const edge of ['left', 'right'] as const) {
  test(
    `a press 2px from the ${edge} edge of the stage lets the reader in`,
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
                animation.effect.target?.checkVisibility() === true &&
                // An animation that a scroll drives (a row of the page tree under its names) never ends on a clock
                !(animation.timeline && 'source' in animation.timeline),
            )
            .map(async (animation) => animation.finished),
        )
      })
      const box = await view.boundingBox()
      const { x = 0, y = 0, width = 0, height = 0 } = box ?? {}

      // Act
      await page.mouse.move(
        edge === 'left' ? x + 2 : x + width - 2,
        y + height / 2,
      )
      await page.mouse.down()
      // A press takes a while: the control has answered it by the time it is let go
      await page.waitForTimeout(120)
      await page.mouse.up()

      // Assert
      await expect(view).toHaveAttribute('data-entered', '')
    },
  )
}

/** An entry with nine variants: the tabs of its stage do not fit a track at any of the three widths. */
const NINE_TABS_ENTRY = '/atlas/pages/confirmation-page'

/**
 * Opens an entry and waits until the stage's tab list has run its effects, which mark the side that holds tabs out of
 * sight.
 *
 * @param page - The browser's page.
 * @param address - The entry's address.
 */
async function openNineTabs(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.getByRole('tablist')).toHaveAttribute('data-more-after', '')
}

/**
 * Counts the tabs of the list that are not whole in the part of the track that no step covers, as a reader sees them:
 * cut by an edge or past it, or under the step's room (56 px) where a step stands.
 *
 * @param page - The browser's page, with a tab list that holds tabs out of sight.
 * @returns How many tabs lie out of sight before the first clear one and after the last.
 */
async function tabsOutOfSightOnPage(
  page: Page,
): Promise<{ readonly before: number; readonly after: number }> {
  return page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]')
    const boxes = [...(list?.querySelectorAll('[role="tab"]') ?? [])].map(
      (tab) => tab.getBoundingClientRect(),
    )
    const track = list?.getBoundingClientRect()
    const trackLeft = track?.left ?? 0
    const trackRight = track?.right ?? 0
    const isCutBefore = boxes.some((box) => box.left < trackLeft - 1)
    const isCutAfter = boxes.some((box) => box.right > trackRight + 1)
    const clearLeft = trackLeft + (isCutBefore ? 56 : 0)
    const clearRight = trackRight - (isCutAfter ? 56 : 0)
    return {
      before: boxes.filter((box) => box.left < clearLeft - 1).length,
      after: boxes.filter((box) => box.right > clearRight + 1).length,
    }
  })
}

/** A box on the page: where its four edges stand, from the top left of the window. */
interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/**
 * Reads where the stage's bar, the switch in it (its tabs, or the one variant's name) and its tools that show stand.
 *
 * @param page - The browser's page, with a stage.
 * @returns The three, each as the box it takes in the window.
 */
async function readBarBoxes(page: Page): Promise<{
  readonly bar: Box
  readonly switcher: Box
  readonly tools: readonly Box[]
}> {
  return page.evaluate(() => {
    const boxOf = (element: Element | null): Box => {
      const rect = element?.getBoundingClientRect() ?? new DOMRect()
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      }
    }
    return {
      bar: boxOf(document.querySelector('.stage-bar')),
      switcher: boxOf(
        document.querySelector('.stage-tabs-frame, .stage-single'),
      ),
      tools: [...document.querySelectorAll('.stage-tool')]
        .filter((tool) => tool.checkVisibility())
        .map((tool) => boxOf(tool)),
    }
  })
}

test.describe(
  'a stage whose tabs do not fit, at a laptop',
  // A mouse's wheel, the keyboard's order and a mouse's 40 px are a desktop's: a phone and a tablet have their own tests
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 800 } })

    test('a wheel over the tabs moves them sideways and not the page, until their end, where the next wheel scrolls the page', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNineTabs(page, NINE_TABS_ENTRY)
      const track = (await page.getByRole('tablist').boundingBox()) ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }
      await page.mouse.move(track.x + 300, track.y + track.height / 2)
      const positions = async (): Promise<{
        readonly sideways: number
        readonly page: number
        readonly isAtTheEnd: boolean
      }> =>
        page.evaluate(() => {
          const list = document.querySelector('[role="tablist"]')
          return {
            sideways: Math.round(list?.scrollLeft ?? 0),
            page: Math.round(scrollY),
            isAtTheEnd:
              (list?.scrollLeft ?? 0) + (list?.clientWidth ?? 0) >=
              (list?.scrollWidth ?? 0) - 1,
          }
        })

      // Act
      await page.mouse.wheel(0, 120)
      await expect.poll(async () => (await positions()).sideways).toBe(120)
      const afterOneNotch = await positions()
      // A long wheel goes as far as the end and no further
      await page.mouse.wheel(0, 5000)
      await expect.poll(async () => (await positions()).isAtTheEnd).toBe(true)
      const atTheEnd = await positions()
      await page.mouse.wheel(0, 300)
      await expect.poll(async () => (await positions()).page).toBeGreaterThan(0)

      // Assert
      expect(afterOneNotch.page).toBe(0)
      expect(atTheEnd.page).toBe(0)
    })

    test('a wheel that goes up over tabs at their start is the page’s: a reader scrolled down the page is not held by the row', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNineTabs(page, NINE_TABS_ENTRY)
      await page.evaluate(() => {
        scrollTo(0, 120)
      })
      await expect.poll(async () => page.evaluate(() => scrollY)).toBe(120)
      const track = (await page.getByRole('tablist').boundingBox()) ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }
      await page.mouse.move(track.x + 300, track.y + track.height / 2)

      // Act
      await page.mouse.wheel(0, -60)

      // Assert
      await expect.poll(async () => page.evaluate(() => scrollY)).toBe(60)
      expect(
        await page.getByRole('tablist').evaluate((list) => list.scrollLeft),
      ).toBe(0)
    })

    test('the later step names and counts the tabs out of sight, and a press takes the tabs a page on with the earlier step now there', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNineTabs(page, NINE_TABS_ENTRY)
      const later = page.locator('[data-tab-step="after"]')
      const earlier = page.locator('[data-tab-step="before"]')
      const outAtTheStart = await tabsOutOfSightOnPage(page)

      // Act
      const nameAtTheStart = await later.getAttribute('aria-label')
      const numberAtTheStart = await later.textContent()
      const isEarlierHiddenAtTheStart = await earlier.isHidden()
      await later.click()
      await expect(earlier).toBeVisible()
      await expect
        .poll(async () =>
          page.getByRole('tablist').evaluate((l) => l.scrollLeft),
        )
        .toBeGreaterThan(100)
      const outAfterAPress = await tabsOutOfSightOnPage(page)

      // Assert
      // The number on each step and in its name is the number of tabs a reader cannot read whole
      expect(outAtTheStart.before).toBe(0)
      expect(nameAtTheStart).toBe(
        `Show ${String(outAtTheStart.after)} later ${outAtTheStart.after === 1 ? 'variant' : 'variants'}`,
      )
      expect(numberAtTheStart).toBe(String(outAtTheStart.after))
      expect(isEarlierHiddenAtTheStart).toBe(true)
      expect(await earlier.getAttribute('aria-label')).toBe(
        `Show ${String(outAfterAPress.before)} earlier ${outAfterAPress.before === 1 ? 'variant' : 'variants'}`,
      )
      // A press looks at the other tabs and never switches the stage
      await expect(page.getByRole('tab', { selected: true })).toHaveText(
        'Order confirmation with share',
      )
    })

    test('the later step follows the tabs in the Tab order, goes through every page of tabs with Enter, and at the end hands its focus to a control that is in sight, the earlier step, as the selected tab is out of sight', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNineTabs(page, NINE_TABS_ENTRY)
      const selectedTab = page.getByRole('tab', { selected: true })
      const later = page.locator('[data-tab-step="after"]')

      // Act
      // The stops of the bar in the order a Tab key goes through them (each engine decides for itself whether a button is
      // reached by Tab at all, so the order is read where the page holds it: the tab index and the document)
      const stops = await page.locator('.stage-bar').evaluate((bar) =>
        [...bar.querySelectorAll('button, a[href]')]
          .filter((stop) => stop.checkVisibility({ visibilityProperty: true }))
          .filter((stop) => stop instanceof HTMLElement && stop.tabIndex >= 0)
          .map((stop) => stop.getAttribute('aria-label') ?? stop.textContent),
      )
      await later.focus()
      // Each Enter takes the row a page on: a bounded number of them reaches its end
      for (let press = 0; press < 12 && (await later.isVisible()); press += 1) {
        await page.keyboard.press('Enter')
        await page.waitForTimeout(50)
      }

      // Assert
      expect(stops).toHaveLength(4)
      expect(stops[0]).toBe('Order confirmation with share')
      expect(stops[1]).toMatch(/^Show \d+ later variants$/u)
      expect(stops.slice(2)).toEqual([
        'Accessibility tree',
        'Open in a new tab',
      ])
      await expect(later).toBeHidden()
      // The step has gone with the end of the row, and the tab on the stage lies out of sight at the row's start: the
      // focus is on the earlier step, which is in sight and takes the reader back, and not on a tab nobody sees
      const earlier = page.locator('[data-tab-step="before"]')
      await expect(earlier).toBeFocused()
      await expect(earlier).toBeInViewport({ ratio: 1 })
      await expect(selectedTab).toHaveText('Order confirmation with share')
      expect(await liesInsideTheBoxOf(earlier, page.getByRole('tablist'))).toBe(
        true,
      )
    })

    test('the steps are 40 px targets with a mouse, a name each and the double focus ring', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNineTabs(page, NINE_TABS_ENTRY)
      const later = page.locator('[data-tab-step="after"]')

      // Act
      // The keyboard is the last thing used (Home on the first tab changes nothing), so the focus mark shows
      await page.getByRole('tab', { selected: true }).focus()
      await page.keyboard.press('Home')
      await later.focus()
      await expect(later).toBeFocused()
      const ring = await later.evaluate((element) => {
        const style = getComputedStyle(element)
        return [style.outlineStyle, style.outlineWidth, style.boxShadow]
      })
      // The scan brings each target to the middle of the screen, which scrolls the row: it is the last thing done
      const areas = await measureHitAreas(later, { minimum: 40 })

      // Assert
      expect(areas.map(({ isEnough }) => isEnough)).toEqual([true])
      expect(ring[0]).toBe('solid')
      expect(ring[1]).toBe('2px')
      expect(ring[2]).toContain('0px 0px 0px 2px')
    })

    test('the edge fades and the steps ease in and out over a hint’s 150 ms where motion is welcome, and are states where it is not', async ({
      browser,
    }) => {
      // Arrange
      const readTransitions = async (
        reducedMotion: 'no-preference' | 'reduce',
      ): Promise<{
        readonly started: string[]
        readonly durations: string[]
      }> => {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          reducedMotion,
        })
        const page = await context.newPage()
        await openNineTabs(page, NINE_TABS_ENTRY)
        const result = await page.evaluate(async () => {
          const list = document.querySelector('[role="tablist"]')
          const frame = list?.parentElement
          const started: string[] = []
          // A transition that starts on the capsule (its two fades) or on a step is told here, at its start
          frame?.addEventListener('transitionrun', (event) => {
            const where = event.target instanceof Element ? event.target : null
            started.push(
              `${where?.className.split(' ')[0] ?? ''}${event.pseudoElement} ${event.propertyName}`,
            )
          })
          const durations = [
            getComputedStyle(frame ?? document.body, '::before')
              .transitionDuration,
            getComputedStyle(frame ?? document.body, '::after')
              .transitionDuration,
            getComputedStyle(
              document.querySelector('[data-tab-step="before"]') ??
                document.body,
            ).transitionDuration.split(', ')[0] ?? '',
          ]
          // The row scrolls to its middle: the earlier step and its fade come in
          list?.scrollTo({ left: 400, behavior: 'instant' })
          await new Promise((resolve) => setTimeout(resolve, 400))
          return { started, durations }
        })
        await context.close()
        return {
          started: result.started.toSorted(),
          durations: result.durations,
        }
      }

      // Act
      const withMotion = await readTransitions('no-preference')
      const withoutMotion = await readTransitions('reduce')

      // Assert
      expect(withMotion.durations).toEqual(['0.15s', '0.15s', '0.15s'])
      expect(withMotion.started).toContain('stage-tabs-frame::before opacity')
      expect(withMotion.started).toContain('stage-tabs-step opacity')
      expect(withoutMotion.durations).toEqual(['0s', '0s', '0s'])
      expect(withoutMotion.started).toEqual([])
    })

    test('at the end of a scrolling tab row the fade beside the step has a straight inner edge and masks the cut tab smoothly', async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openNineTabs(page, '/atlas/components/toast')
      const later = page.locator('[data-tab-step="after"]')
      const earlier = page.locator('[data-tab-step="before"]')

      // Act
      await later.click()
      await expect(earlier).toBeVisible()
      const fade = await page.evaluate(() => {
        const frame = document.querySelector('.stage-tabs-frame')
        const list = document.querySelector('.stage-tabs')
        // Missing tab frame or list fails the fade check loudly instead of masking missing markup
        if (!frame || !list) {
          throw new Error('Expected .stage-tabs-frame and .stage-tabs')
        }
        const before = getComputedStyle(frame, '::before')
        const listStyle = getComputedStyle(list)
        return {
          opacity: before.opacity,
          innerTopRightRadius: before.borderTopRightRadius,
          innerBottomRightRadius: before.borderBottomRightRadius,
          maskImage: listStyle.maskImage,
        }
      })

      // Assert
      expect(fade.opacity).toBe('1')
      expect(fade.innerTopRightRadius).toBe('0px')
      expect(fade.innerBottomRightRadius).toBe('0px')
      expect(fade.maskImage).toContain('linear-gradient')
    })
  },
)

// Each screen the steps are read at, a test of its own so that the width that fails names itself
for (const width of [1280, 390]) {
  test(`at ${String(width)} px a stage whose tabs scroll, with a step at each end, has no accessibility violations that axe finds`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openNineTabs(page, NINE_TABS_ENTRY)
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    // A step at each end: the row is in its middle
    await page
      .getByRole('tablist')
      .evaluate((list) => list.scrollTo({ left: 400, behavior: 'instant' }))
    await expect(page.locator('[data-tab-step="before"]')).toBeVisible()
    await expect(page.locator('[data-tab-step="after"]')).toBeVisible()
    // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
    await waitForArrivalToEnd(page)

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
}

/** Entries whose stages have 1, 3, 6 and 9 variants: the number of tabs must change nothing about where the tools stand. */
const ENTRIES_BY_TABS = [
  '/atlas/components/modal',
  '/atlas/components/drawer',
  '/atlas/components/hud-panel',
  NINE_TABS_ENTRY,
]

// Each width a test of its own, so that the one that fails names itself
for (const width of [1280, 768]) {
  test(
    `at ${String(width)} px the two tools stand at the bar's right edge, in the tabs' row, for an entry of one, three, six and nine variants`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 900 })
      const places: { toolsRightGap: number; toolsCentreOffset: number }[] = []

      // Act
      for (const address of ENTRIES_BY_TABS) {
        await page.goto(address)
        await expect(page.locator('.stage-view')).toHaveAttribute(
          'data-phase',
          'ready',
        )
        const { bar, tools } = await readBarBoxes(page)
        const first = tools[0] ?? bar
        const last = tools.at(-1) ?? bar
        places.push({
          toolsRightGap: Math.round(bar.right - last.right),
          // The tools are centred in the bar's row, whatever its height (a pill is 44 px high on a touch screen)
          toolsCentreOffset: Math.round(
            (first.top + first.bottom) / 2 - (bar.top + bar.bottom) / 2,
          ),
        })
      }

      // Assert
      // Each entry: the last tool ends at the bar's right edge and the tools start at the bar's top, whatever the tabs
      expect(places).toEqual([
        { toolsRightGap: 0, toolsCentreOffset: 0 },
        { toolsRightGap: 0, toolsCentreOffset: 0 },
        { toolsRightGap: 0, toolsCentreOffset: 0 },
        { toolsRightGap: 0, toolsCentreOffset: 0 },
      ])
    },
  )
}

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('the two tools stand in one row under the tabs, at the left, for an entry of one, three, six and nine variants', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const places: { toolsLeftOffset: number; isUnderTheTabs: boolean }[] = []

    // Act
    for (const address of ENTRIES_BY_TABS) {
      await page.goto(address)
      await expect(page.locator('.stage-view')).toHaveAttribute(
        'data-phase',
        'ready',
      )
      const { bar, switcher, tools } = await readBarBoxes(page)
      const first = tools[0] ?? bar
      places.push({
        toolsLeftOffset: Math.round(first.left - bar.left),
        isUnderTheTabs: first.top >= switcher.bottom,
      })
    }

    // Assert
    expect(places).toEqual([
      { toolsLeftOffset: 0, isUnderTheTabs: true },
      { toolsLeftOffset: 0, isUnderTheTabs: true },
      { toolsLeftOffset: 0, isUnderTheTabs: true },
      { toolsLeftOffset: 0, isUnderTheTabs: true },
    ])
  })

  test('the later step is a 44 px target with a finger, and says how many tabs are out of sight', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openNineTabs(page, NINE_TABS_ENTRY)
    const later = page.locator('[data-tab-step="after"]')

    // Act
    const box = await later.boundingBox()
    const out = await tabsOutOfSightOnPage(page)
    const name = await later.getAttribute('aria-label')
    // The scan brings each target to the middle of the screen, which scrolls the row: it is the last thing done
    const areas = await measureHitAreas(later)

    // Assert
    expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual(
      [44, 44],
    )
    expect(areas.map(({ isEnough }) => isEnough)).toEqual([true])
    expect(name).toBe(
      `Show ${String(out.after)} later ${out.after === 1 ? 'variant' : 'variants'}`,
    )
  })
})

test('an address naming an unknown variant replaces the URL with the shown first variant while keeping clean entry URLs unchanged', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  await page.goto('/atlas/components/drawer?variant=drawer--nope')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await expect(page).toHaveURL(
    '/atlas/components/drawer?variant=drawer--overlay',
  )
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Assert
  await expect(page).toHaveURL('/atlas/components/drawer')
  await expect(page.getByRole('tab', { name: 'Overlay' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
})

test('requests only the visible variant still on initial load and defers hidden variant stills until selected', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  const requestedStills: string[] = []
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname
    // Record only variant still requests
    if (pathname.startsWith('/stills/')) {
      requestedStills.push(pathname)
    }
  })

  // Act
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const initialStills = [...requestedStills]
  await page.getByRole('tab', { name: 'Push' }).click()
  await expect(page.getByRole('tab', { name: 'Push' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.locator('.stage-frame')).toHaveAttribute(
    'src',
    /\/specimens\/drawer--push\?/u,
  )
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Assert
  expect(initialStills).toEqual(['/stills/drawer--overlay.png'])
  await expect.poll(() => requestedStills).toContain('/stills/drawer--push.png')
})

/** What Firefox prints when a page lays a document out before its style sheets have loaded. */
const FORCED_LAYOUT = 'Layout was forced before the page was fully loaded'

// protects=the stage lets its frame's specimen page load its style sheet before anything lays that page out (#542:
// Firefox printed "Layout was forced before the page was fully loaded" for the frame on every entry page, since every
// turn of the stage's size observers laid the loading page out); fails_when=a size observer of the entry page runs while
// the frame loads, on arrival or after a switch of variant; no_claim=the other engines, which print no such warning, and
// a specimen's own layout once its page has loaded
test(
  'in Firefox the entry page loads its specimen’s frame with no layout forced before the frame’s style sheet has loaded, on arrival and after a switch of variant',
  { tag: '@firefox' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    const warnings: string[] = []
    page.on('console', (message) => {
      // Only Firefox's warning of a layout forced too early is this test's
      if (message.text().includes(FORCED_LAYOUT)) {
        warnings.push(message.text())
      }
    })

    // Act
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect(page.locator('.stage-frame')).toHaveAttribute(
      'src',
      /\/specimens\/drawer--push\?/u,
    )
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )

    // Assert
    expect(warnings).toEqual([])
  },
)
