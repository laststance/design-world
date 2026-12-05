import { expect, test } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { recordedVariants } from './recorded-variants.ts'

test('the home page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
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

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Components index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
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

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Decisions index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Variants index has no accessibility violations that axe finds, plain and with a filter chosen', async ({
  page,
}) => {
  // Arrange
  const violations: unknown[] = []

  // Act
  // The plain page, then the page with a filter chosen, which shows the pressed toggle and the "Clear filters" pill
  for (const address of [
    '/variants',
    '/variants?origin=original&area=layout',
  ]) {
    await page.goto(address)
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
    await page.evaluate(async () => {
      await Promise.allSettled(
        document.getAnimations().map(async (animation) => animation.finished),
      )
    })
    violations.push(...(await axeResultsOf(page)).violations)
  }

  // Assert
  expect(violations).toEqual([])
})

test('the A to Z index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/a-z')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Atlas index with its "Browse all entries" link has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas')
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Galleries page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Data tables pick page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/galleries/picks/data-tables')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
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

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page with the menu open has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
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

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page with the accessibility tree on the stage has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const treeButton = page.getByRole('button', { name: 'Accessibility tree' })
  await treeButton.click()
  await expect(treeButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Accessibility tree of Overlay')).toBeVisible()
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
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

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Principles page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/about')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the For agents page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/agents')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Changelog page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the Changelog page with its filter in use has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/changelog')
  await page.getByRole('button', { name: 'Components', exact: true }).click()
  await page.getByLabel('Name').fill('dra')
  await expect(page.locator('[data-changelog-status]')).toHaveText(
    'Showing 1 name in 1 version.',
  )
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

// The index of the exhibitions and each exhibition, in a laptop window and in a phone's, with every piece running
for (const [name, address] of [
  ['the Exhibitions index', '/exhibitions'],
  ['the Liquid Glass exhibition', '/exhibitions/liquid-glass-layer-by-layer'],
  ['the Easing exhibition', '/exhibitions/easing-twelve-curves'],
  ['the Five ways to wait exhibition', '/exhibitions/five-ways-to-wait'],
] as const) {
  // Each window's width is a test of its own
  for (const width of [1280, 390]) {
    test(`${name} has no accessibility violations that axe finds in a window ${String(width)} px wide`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await page.goto(address)
      // Every piece of an exhibition runs once its island has hydrated and the piece's script has loaded, and axe has to
      // read the running pieces
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
      await expect(
        page.locator('[data-exhibition-piece]:not(:has([data-piece]))'),
      ).toHaveCount(0)
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      await page.evaluate(async () => {
        await Promise.allSettled(
          document.getAnimations().map(async (animation) => animation.finished),
        )
      })

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })
  }
}

test('the systems’ index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/systems')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

// Every system's page, in a laptop window and in a phone's, where the floating navigation scrolls inside itself
for (const slug of [
  'airbnb',
  'apple-hig',
  'astryx',
  'atlassian-design-system',
  'bootstrap',
  'liquid-glass',
  'material-design',
  'primer',
]) {
  // Each of the two windows
  for (const size of [
    { name: 'a laptop window', width: 1280, height: 720 },
    { name: 'a phone window', width: 390, height: 844 },
  ]) {
    test(`the page of the system ${slug} in ${size.name} has no accessibility violations that axe finds`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: size.width, height: size.height })
      await page.goto(`/systems/${slug}`)
      // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
      await page.evaluate(async () => {
        await Promise.allSettled(
          document.getAnimations().map(async (animation) => animation.finished),
        )
      })

      // Act
      const results = await axeResultsOf(page)

      // Assert
      expect(results.violations).toEqual([])
    })
  }
}

// Every variant that has a file
for (const { id: specimenId } of recordedVariants()) {
  test(`the specimen page of ${specimenId} has no accessibility violations that axe finds`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(`/specimens/${specimenId}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
}
