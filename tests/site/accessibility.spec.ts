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
