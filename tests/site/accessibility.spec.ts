import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { recordedVariants } from './recorded-variants.ts'

test('the home page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/')
  // The page has arrived: its blocks rise in over their first second, and axe reads colours as they are drawn
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await new AxeBuilder({ page }).analyze()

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
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await new AxeBuilder({ page }).analyze()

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
  const results = await new AxeBuilder({ page }).analyze()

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
    violations.push(...(await new AxeBuilder({ page }).analyze()).violations)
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
  const results = await new AxeBuilder({ page }).analyze()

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
  const results = await new AxeBuilder({ page }).analyze()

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
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await new AxeBuilder({ page }).analyze()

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
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await new AxeBuilder({ page }).analyze()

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
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})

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
  const results = await new AxeBuilder({ page }).analyze()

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
      const results = await new AxeBuilder({ page }).analyze()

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
    const results = await new AxeBuilder({ page }).analyze()

    // Assert
    expect(results.violations).toEqual([])
  })
}
